import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setItemWithRetry } from '@/utils/persistWithRetry';
import * as Location from 'expo-location';
import {
  DEFAULT_LOCATION,
  getCityById,
  toPanchangLocation,
} from '@/panchang/locations';
import {
  lookupPincode,
  snapToNearestLocationInRange,
  toPincodeLocation,
} from '@/panchang/pincodes';
import {
  hydrateObservanceCache,
  warmObservanceCache,
} from '@/panchang/observanceCache';
import { UJJAIN_CITY_ID } from '@/panchang/engine';
import {
  getCalendarSystemSnapshot,
  LOCATION_STORAGE_KEY,
  loadPanchangPrefsOnce,
  peekPanchangPrefs,
} from '@/panchang/panchangPrefs';
import type { CalendarSystem, PanchangLocation } from '@/panchang/types';
import { runWhenIdle } from '@/utils/runWhenIdle';

// Location the whole panchang computes for. Any future location-sensitive feature
// (e.g. Brahma-Muhurta reminders) must read this context, not its own geolocation.
//
// The stored city is read through `panchangPrefs`, which pairs it with the
// calendar system in ONE `multiGet` kicked off at process start. Two consequences
// worth knowing: this provider issues no storage read of its own (it awaits the
// shared one), and when that read has already landed by the time React renders —
// the normal case, because it races the splash gate rather than following it —
// the provider starts on the user's real city with `isLoading` already false.
// That is what lets Home's Today strip compose from cache on its FIRST render
// instead of after two more round trips.

// `outside`: the phone is too far from any place the app knows — i.e. abroad.
export type GpsStatus = 'idle' | 'locating' | 'denied' | 'error' | 'outside';

type GpsResult = 'granted' | 'denied' | 'error' | 'outside' | 'cancelled';

type PanchangLocationContextValue = {
  location: PanchangLocation;
  isLoading: boolean;
  gpsStatus: GpsStatus;
  selectCity: (cityId: string) => void;
  /**
   * Resolve a 6-digit pincode to its own coordinates. Returns false if unknown.
   * `place` is the post-office name the user picked it by, kept in the English label.
   */
  selectPincode: (pincode: string, place?: string) => boolean;
  requestDeviceLocation: () => Promise<GpsResult>;
  cancelDeviceLocation: () => void;
  resolveDeviceLocation: () => Promise<PanchangLocation | null>;
  commitLocation: (next: PanchangLocation) => void;
};

const PanchangLocationContext = createContext<PanchangLocationContextValue>({
  location: DEFAULT_LOCATION,
  isLoading: true,
  gpsStatus: 'idle',
  selectCity: () => undefined,
  selectPincode: () => false,
  requestDeviceLocation: async () => 'error',
  cancelDeviceLocation: () => undefined,
  resolveDeviceLocation: async () => null,
  commitLocation: () => undefined,
});

/**
 * The system to warm a city's observance year against. Awaits the shared read so
 * a launch-time call cannot warm against the placeholder, then takes the store's
 * CURRENT value rather than the stored one — a user who switched to amanta and
 * then changed city must get amanta dates, and `setCalendarSystemGlobal` updates
 * the store before its own write reaches disk.
 */
async function activeCalendarSystem(): Promise<CalendarSystem> {
  await loadPanchangPrefsOnce();
  return getCalendarSystemSnapshot();
}

function warmInBackground(location: PanchangLocation, current: () => boolean) {
  if (location.cityId === UJJAIN_CITY_ID) return;
  // Defer off the interaction path so the picker can dismiss and the new location's
  // sunrise/tithi can repaint first — the (now frame-budgeted, but still heavy)
  // observance scan must never compete with the city-switch transition.
  runWhenIdle(() => {
    activeCalendarSystem()
      .then((system) => current() ? warmObservanceCache(location, system) : undefined)
      .catch(() => undefined);
  });
}

/** How old a cached OS fix may be before a fresh one is requested instead. */
export const LAST_KNOWN_MAX_AGE_MS = 60 * 60 * 1000;

async function getDevicePosition(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  // Only a RECENT last-known fix is trusted. With no age limit the OS could hand
  // back a fix from days ago in another city, and the Panchang would be computed
  // for a place the reader has left.
  const lastKnown = await Location.getLastKnownPositionAsync({
    maxAge: LAST_KNOWN_MAX_AGE_MS,
  }).catch(() => null);
  if (lastKnown) return lastKnown.coords;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 10000);
      }),
    ]);
    return current ? current.coords : null;
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function PanchangLocationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Lazy initializers, so a launch read that already landed costs zero renders
  // on the Ujjain placeholder — and, with it, zero cold panchang chains spent on
  // a scope the user is about to be moved off.
  const [location, setLocation] = useState<PanchangLocation>(
    () => peekPanchangPrefs()?.location ?? DEFAULT_LOCATION,
  );
  const [isLoading, setIsLoading] = useState(() => peekPanchangPrefs() == null);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('idle');
  const gpsRequest = useRef(0);
  const cancelDeviceLocation = useCallback(() => {
    gpsRequest.current++;
    setGpsStatus((status) => status === 'locating' ? 'idle' : status);
  }, []);
  const activeCity = useRef(location.cityId);
  const loadedRef = useRef(false);

  // Adopt the persisted location, then verify/warm its observance cache off the
  // startup path (covers both fresh installs and the December year rollover).
  // The read itself is the shared one — awaiting it here rather than issuing a
  // second `getItem` keeps the launch to a single panchang-preferences round trip.
  useEffect(() => {
    let cancelled = false;
    let warmTimer: ReturnType<typeof setTimeout> | undefined;
    loadPanchangPrefsOnce()
      .then(({ location: stored }) => {
        if (cancelled) return;
        loadedRef.current = true;
        // `DEFAULT_LOCATION` is already the initial value, so only a real choice
        // needs applying — and only a real choice needs its observance year warmed.
        if (stored.cityId === UJJAIN_CITY_ID) return;
        activeCity.current = stored.cityId;
        setLocation(stored);
        runWhenIdle(() => {
          if (cancelled) return;
          warmTimer = setTimeout(() => {
            if (cancelled) return;
            const currentYear = new Date().getFullYear();
            activeCalendarSystem()
              .then((system) =>
                hydrateObservanceCache(
                  stored.cityId,
                  [system],
                  [currentYear, currentYear + 1],
                ).then(() => !cancelled && activeCity.current === stored.cityId && system === getCalendarSystemSnapshot()
                  ? warmObservanceCache(stored, system) : undefined),
              )
              .catch(() => undefined);
          }, 3000);
        });
      })
      .catch(() => {
        loadedRef.current = true;
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
      gpsRequest.current++;
      if (warmTimer !== undefined) clearTimeout(warmTimer);
    };
  }, []);

  const applyLocation = useCallback((next: PanchangLocation) => {
    activeCity.current = next.cityId;
    setLocation(next);
    // One retry, then a visible notice: a swallowed failure showed the new place
    // and silently went back to the old one on the next launch.
    void setItemWithRetry(LOCATION_STORAGE_KEY, JSON.stringify(next));
    warmInBackground(next, () => activeCity.current === next.cityId);
  }, []);

  const selectCity = useCallback(
    (cityId: string) => {
      const city = getCityById(cityId);
      if (!city) return;
      gpsRequest.current++;
      setGpsStatus('idle');
      applyLocation(
        toPanchangLocation(
          city,
          city.id === UJJAIN_CITY_ID ? 'default' : 'city',
        ),
      );
    },
    [applyLocation],
  );

  const selectPincode = useCallback(
    (pincode: string, place?: string): boolean => {
      const entry = lookupPincode(pincode);
      if (!entry) return false;
      gpsRequest.current++;
      setGpsStatus('idle');
      applyLocation(toPincodeLocation(entry, 'pincode', place));
      return true;
    },
    [applyLocation],
  );

  const resolveDeviceLocation = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const coords = await getDevicePosition();
    return coords
      ? snapToNearestLocationInRange(coords.latitude, coords.longitude)
      : null;
  }, []);

  const requestDeviceLocation = useCallback(async (): Promise<GpsResult> => {
    const request = ++gpsRequest.current;
    setGpsStatus('locating');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (request !== gpsRequest.current) return 'cancelled';
      if (status !== 'granted') {
        setGpsStatus('denied');
        return 'denied';
      }
      const coords = await getDevicePosition();
      if (request !== gpsRequest.current) return 'cancelled';
      if (!coords) {
        setGpsStatus('error');
        return 'error';
      }
      // Snaps to the nearest PINCODE centroid (usually a few km), falling back to the
      // bundled city list only if the table fails to load. Before the pincode tier this
      // was `nearestCity`, which outside Rajasthan could be 100 km+ away — a Kolhapur fix
      // landed on Panaji, 135 km off, and computed Goa's sunrise.
      // …and only when that place is near the fix. A phone abroad used to be
      // stored as the nearest Indian pincode, hundreds or thousands of km away,
      // with no notice; now the chosen place is kept and the sheet says why.
      const snapped = snapToNearestLocationInRange(coords.latitude, coords.longitude);
      if (!snapped) {
        setGpsStatus('outside');
        return 'outside';
      }
      applyLocation(snapped);
      setGpsStatus('idle');
      return 'granted';
    } catch {
      if (request !== gpsRequest.current) return 'cancelled';
      setGpsStatus('error');
      return 'error';
    }
  }, [applyLocation]);

  return (
    <PanchangLocationContext.Provider
      value={{
        location,
        isLoading,
        gpsStatus,
        selectCity,
        selectPincode,
        requestDeviceLocation,
        cancelDeviceLocation,
        resolveDeviceLocation,
        commitLocation: applyLocation,
      }}
    >
      {children}
    </PanchangLocationContext.Provider>
  );
}

export function usePanchangLocation(): PanchangLocationContextValue {
  return useContext(PanchangLocationContext);
}
