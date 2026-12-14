/**
 * Durable, reinstall-surviving sources for the install id.
 *
 * The install id normally lives in AsyncStorage (see `installId.ts`), which
 * survives app *updates* but is wiped by a full uninstall/reinstall — so a
 * reinstalled device would otherwise mint a brand-new id and double-count as a
 * new user. These providers give the resolver a durable fallback:
 *
 * - **iOS** keeps our own UUID in the Keychain (SecureStore). Keychain entries
 *   outlive an uninstall, so a reinstalled app reads back the same id.
 * - **Android** reads `ANDROID_ID` (SSAID), a per-device/per-signing-key value
 *   that is stable across reinstall and update (it resets only on factory
 *   reset). The raw value never leaves the device — it is only a seed the
 *   resolver hashes into a `vd-d-…` id.
 *
 * Every call is wrapped and never throws: a missing module or a storage error
 * only costs a redundant mint on the next open, exactly like the rest of this
 * folder. The providers are injected into `getInstallId` so the suite can drive
 * each branch without native modules (the "pass it as a parameter" rule the
 * folder follows for `now`).
 *
 * Privacy: ANDROID_ID and the persisted Keychain id are device identifiers and
 * must stay covered by the app's privacy / data-safety disclosure alongside the
 * already-captured device/push token. No contact PII is read here.
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Application from 'expo-application';
import { DURABLE_INSTALL_ID_KEY } from './pushTokenPure';

/** The durable OS sources `getInstallId` consults on a cold/reinstalled start. */
export type DurableInstallIdIO = {
  /** iOS Keychain read; `null` on Android or on any failure. */
  readKeychain: () => Promise<string | null>;
  /** iOS Keychain write; a no-op on Android or on any failure. */
  writeKeychain: (id: string) => Promise<void>;
  /** Android `ANDROID_ID` seed; `null` on iOS or when unavailable. */
  readAndroidSeed: () => string | null;
};

const KEYCHAIN_OPTS: SecureStore.SecureStoreOptions = {
  // Readable while the device is locked after the first unlock, so the headless
  // heartbeat/registrar can resolve the id in the background on an early open.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

export const defaultDurableInstallIdIO: DurableInstallIdIO = {
  async readKeychain() {
    if (Platform.OS !== 'ios') return null;
    try {
      return await SecureStore.getItemAsync(DURABLE_INSTALL_ID_KEY, KEYCHAIN_OPTS);
    } catch {
      return null;
    }
  },
  async writeKeychain(id: string) {
    if (Platform.OS !== 'ios') return;
    try {
      await SecureStore.setItemAsync(DURABLE_INSTALL_ID_KEY, id, KEYCHAIN_OPTS);
    } catch {
      // Non-fatal: a later open backfills it.
    }
  },
  readAndroidSeed() {
    if (Platform.OS !== 'android') return null;
    try {
      const value = Application.getAndroidId();
      return typeof value === 'string' && value.length > 0 ? value : null;
    } catch {
      return null;
    }
  },
};
