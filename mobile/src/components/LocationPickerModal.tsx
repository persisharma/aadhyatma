import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import type { City } from '@/panchang/locations';
import {
  pincodeCityId,
  toDevanagariDigits,
  warmPincodeTable,
  warmPlaceIndex,
  type PincodeEntry,
  type PlaceMatch,
} from '@/panchang/pincodes';
import {
  buildLocationSearchRows,
  labelIsPlace,
  locationSearchRowKey,
  placesSummary,
  type LocationSearchRow,
} from '@/panchang/locationSearch';
import { captionFont } from '@/utils/scriptFont';
import { contentByLang, meaningByLang } from '@/utils/localize';
import { scriptTitleFont, scriptBodyFont } from '@/utils/langType';
import { runWhenIdle } from '@/utils/runWhenIdle';

const DEVANAGARI = /[\u0900-\u097F]/;

/** Marathi for the group headers (`locationSearch.ts` rows carry hi/en only), keyed by row id. */
const HEADER_MR: Record<string, string | undefined> = { 'h-cities': 'प्रमुख शहरे', 'h-places': 'नगरे व गावे' };

/**
 * City/village/pincode/GPS picker for the panchang reference location.
 *
 * FOUR WAYS IN:
 *   - GPS, which snaps to the nearest pincode centroid (see `pincodes.ts`);
 *   - a 6-digit pincode typed into the search box, resolved exactly;
 *   - a town or village name (3+ Latin letters), matched against India Post's ~165k
 *     post offices and listed under the city tiers as "Towns & villages";
 *   - the browsable `CITIES` list.
 *
 * `CITIES` is two tiers — nationwide cities, then Rajasthan tehsils — and the tehsils
 * outnumber the cities several times over, so the list is split under two group
 * headers rather than rendered as one flat 390-row scroll. A tehsil is identified by
 * carrying a `districtEn`.
 *
 * The 19.6k pincodes and their offices are deliberately NOT browsable rows: they have no
 * Devanagari place names (see `pincodes.ts`), and nobody scrolls 165k rows. They surface
 * only when the query is a pincode or a place name, which is also what keeps their 2.5 MB
 * off the launch path — they load when this sheet opens, not when the app starts.
 *
 * The rows come from `buildLocationSearchRows` (`panchang/locationSearch.ts`), shared with
 * the Kundali birth-place sheet so both pickers always find the same places.
 */
export default function LocationPickerModal({ visible, onClose }: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { location, gpsStatus, selectCity, selectPincode, requestDeviceLocation, cancelDeviceLocation } = usePanchangLocation();
  const [query, setQuery] = useState('');

  // Parse both tables once the sheet is actually open, so the first pincode or place
  // name typed resolves instantly instead of paying for the load mid-keystroke.
  useEffect(() => {
    if (!visible) return;
    const handle = runWhenIdle(() => {
      warmPincodeTable();
      warmPlaceIndex();
    });
    return () => handle.cancel();
  }, [visible]);

  const rows = useMemo<LocationSearchRow[]>(() => buildLocationSearchRows(query), [query]);

  const pickerSession = useRef(0);
  useLayoutEffect(() => {
    if (!visible) return;
    return () => {
      pickerSession.current++;
      cancelDeviceLocation();
    };
  }, [visible, cancelDeviceLocation]);

  const closePicker = () => {
    pickerSession.current++;
    cancelDeviceLocation();
    onClose();
  };

  const onUseMyLocation = async () => {
    const session = pickerSession.current;
    const result = await requestDeviceLocation();
    if (result === 'granted' && session === pickerSession.current) closePicker();
  };

  const onPickCity = (city: City) => {
    selectCity(city.id);
    closePicker();
  };

  const onPickPincode = (entry: PincodeEntry) => {
    if (selectPincode(entry.pincode)) closePicker();
  };

  const onPickPlace = (place: PlaceMatch) => {
    if (selectPincode(place.entry.pincode, place.name)) closePicker();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={closePicker}>
      <View style={[styles.root, { backgroundColor: colors.parchment }]}>
        <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
          <View style={[styles.header, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.title, { color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily) }]}>
              {contentByLang(lang, 'स्थान चुनें', 'Choose location', 'स्थान निवडा')}
            </Text>
            <Pressable
              onPress={closePicker}
              accessibilityRole="button"
              accessibilityLabel={contentByLang(lang, 'बंद करें', 'Close', 'बंद करा')}
              hitSlop={16}
              style={({ pressed }) => [styles.close, pressed && { opacity: 0.7 }]}
            >
              <Text style={[styles.closeGlyph, { color: colors.saffron }]}>✕</Text>
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: spacing.xxl, paddingTop: spacing.lg, gap: 10 }}>
            <Pressable
              onPress={onUseMyLocation}
              disabled={gpsStatus === 'locating'}
              accessibilityRole="button"
              accessibilityLabel={contentByLang(lang, 'मेरा स्थान उपयोग करें', 'Use my location', 'माझे स्थान वापरा')}
              style={({ pressed }) => [
                styles.gpsRow,
                { borderColor: colors.divider, backgroundColor: colors.parchmentSoft, borderRadius: radii.md },
                pressed && { opacity: 0.7 },
              ]}
            >
              {gpsStatus === 'locating'
                ? <ActivityIndicator size="small" color={colors.saffron} />
                : <Text style={{ fontSize: 14 }}>📍</Text>}
              <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.saffronDeep }}>
                {contentByLang(lang, 'मेरा स्थान उपयोग करें', 'Use my location', 'माझे स्थान वापरा')}
              </Text>
            </Pressable>
            {gpsStatus === 'denied' && (
              <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}>
                {meaningByLang(
                  lang,
                  'स्थान की अनुमति नहीं मिली — नीचे अपना शहर या गाँव खोजें।',
                  'Location permission was denied — search for your town or village below.',
                  { mr: 'स्थानाची परवानगी मिळाली नाही — खाली तुमचे शहर किंवा गाव शोधा.' }
                )}
              </Text>
            )}
            {gpsStatus === 'denied' && (
              <Pressable
                onPress={() => { void Linking.openSettings().catch(() => undefined); }}
                accessibilityRole="button"
                accessibilityLabel={contentByLang(lang, 'सेटिंग्स खोलें', 'Open Settings', 'सेटिंग्ज उघडा')}
                hitSlop={10}
                testID="location-open-settings"
                style={({ pressed }) => [styles.settingsLink, pressed && { opacity: 0.7 }]}
              >
                <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 13, lineHeight: 20, color: colors.saffronDeep }}>
                  {contentByLang(lang, 'सेटिंग्स खोलें', 'Open Settings', 'सेटिंग्ज उघडा')}
                </Text>
              </Pressable>
            )}
            {gpsStatus === 'outside' && (
              <Text testID="location-outside-india" style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}>
                {meaningByLang(
                  lang,
                  'आपका स्थान भारत के बाहर है। पंचांग भारत के किसी स्थान के लिए बनता है — नीचे अपना शहर या गाँव खोजें।',
                  'Your location is outside India. The Panchang is calculated for a place in India — search for your town or village below.',
                  { mr: 'तुमचे स्थान भारताबाहेर आहे. पंचांग भारतातील स्थानासाठी तयार होते — खाली तुमचे शहर किंवा गाव शोधा.' }
                )}
              </Text>
            )}
            {gpsStatus === 'error' && (
              <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}>
                {meaningByLang(
                  lang,
                  'स्थान प्राप्त नहीं हो सका — नीचे अपना शहर या गाँव खोजें।',
                  'Could not get your location — search for your town or village below.',
                  { mr: 'स्थान मिळू शकले नाही — खाली तुमचे शहर किंवा गाव शोधा.' }
                )}
              </Text>
            )}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={contentByLang(lang, 'शहर, गाँव या पिनकोड खोजें…', 'Search city, village or pincode…', 'शहर, गाव किंवा पिनकोड शोधा…')}
              placeholderTextColor={colors.inkMuted}
              accessibilityLabel={contentByLang(lang, 'शहर, गाँव या पिनकोड खोजें', 'Search city, village or pincode', 'शहर, गाव किंवा पिनकोड शोधा')}
              style={[
                styles.search,
                {
                  borderColor: colors.divider,
                  backgroundColor: colors.parchmentSoft,
                  borderRadius: radii.md,
                  color: colors.ink,
                  fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                },
              ]}
            />
            <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 11, color: colors.inkMuted }}>
              {meaningByLang(
                lang,
                'कोई भी शहर, कस्बा, गाँव (अंग्रेज़ी अक्षरों में) या पिनकोड लिखें — सूर्योदय व तिथि की गणना इसी स्थान के लिए होगी।',
                'Type any town, village or Indian pincode — sunrise and tithi are computed for this place.',
                { mr: 'कोणतेही शहर, गाव (इंग्रजी अक्षरांत) किंवा पिनकोड लिहा — सूर्योदय व तिथीची गणना याच स्थानासाठी होईल.' }
              )}
            </Text>
          </View>

          <FlatList
            data={rows}
            keyExtractor={locationSearchRowKey}
            contentContainerStyle={{ paddingHorizontal: spacing.xxl, paddingVertical: spacing.lg }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item: row }) => {
              if (row.kind === 'pincode-missing') {
                return (
                  <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}>
                    {meaningByLang(
                      lang,
                      `पिनकोड ${toDevanagariDigits(row.query)} नहीं मिला — कृपया जाँचें, या सूची से निकटतम शहर चुनें।`,
                      `Pincode ${row.query} was not found — check the digits, or pick the nearest city from the list.`,
                      { mr: `पिनकोड ${toDevanagariDigits(row.query)} सापडला नाही — कृपया तपासा, किंवा यादीतून जवळचे शहर निवडा.` }
                    )}
                  </Text>
                );
              }
              if (row.kind === 'no-match') {
                // The directory is Latin-only, so a Devanagari query that found no city
                // is told exactly that rather than left looking at an empty sheet.
                const devanagari = DEVANAGARI.test(row.query);
                return (
                  <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}>
                    {devanagari
                      ? meaningByLang(
                          lang,
                          'कस्बों व गाँवों के नाम अंग्रेज़ी अक्षरों में खोजें (जैसे “Shahupuri”), या पिनकोड लिखें।',
                          'Search towns and villages in English letters (e.g. “Shahupuri”), or type the pincode.',
                          { mr: 'शहरांची व गावांची नावे इंग्रजी अक्षरांत शोधा (उदा. “Shahupuri”), किंवा पिनकोड लिहा.' }
                        )
                      : meaningByLang(
                          lang,
                          'यह स्थान नहीं मिला — वर्तनी जाँचें, निकट का कस्बा खोजें, या पिनकोड लिखें।',
                          'No place found — check the spelling, try a nearby town, or type the pincode.',
                          { mr: 'हे स्थान सापडले नाही — स्पेलिंग तपासा, जवळचे शहर शोधा, किंवा पिनकोड लिहा.' }
                        )}
                  </Text>
                );
              }
              if (row.kind === 'place') {
                const { place } = row;
                const { entry } = place;
                const selected =
                  location.cityId === pincodeCityId(entry.pincode) && labelIsPlace(location.labelEn, place.name);
                // Title line is Latin in every language (the directory has no Devanagari
                // names); the caption carries the Hindi — pincode digits and state.
                const title = `${place.name} · ${entry.districtEn}`;
                return (
                  <Pressable
                    onPress={() => onPickPlace(place)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${place.name}, ${entry.districtEn}, ${entry.stateEn}, pincode ${entry.pincode}${selected ? ', selected' : ''}`}
                    style={({ pressed }) => [
                      styles.cityRow,
                      { borderBottomColor: colors.divider },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontFamily: typography.readerTitle.fontFamily, fontSize: 15, color: colors.ink }}
                      >
                        {title}
                      </Text>
                      <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 11, lineHeight: 16, color: colors.inkMuted }}>
                        {contentByLang(lang, `${toDevanagariDigits(entry.pincode)} · ${entry.stateHi}`, `${entry.pincode} · ${entry.stateEn}`)}
                      </Text>
                    </View>
                    {selected && <Text style={{ fontSize: 15, color: colors.saffronDeep }}>✓</Text>}
                  </Pressable>
                );
              }
              if (row.kind === 'pincode') {
                const { entry } = row;
                const selected = location.cityId === pincodeCityId(entry.pincode);
                // District, then the offices the code serves — "Kamrup Metro · Guwahati GPO,
                // Fancy Bazar, Uzanbazar" — because the district alone is often not the name
                // a user knows. Latin in every language: neither source dataset has
                // Devanagari place names, and guessing the spelling would be worse.
                const served = placesSummary(entry.pincode);
                const place = served ? `${entry.districtEn} · ${served}` : entry.districtEn;
                return (
                  <Pressable
                    onPress={() => onPickPincode(entry)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Pincode ${entry.pincode}, ${place}, ${entry.stateEn}${selected ? ', selected' : ''}`}
                    style={({ pressed }) => [
                      styles.cityRow,
                      { borderBottomColor: colors.divider },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.ink }}>
                        {contentByLang(lang, `${toDevanagariDigits(entry.pincode)} · ${entry.stateHi}`, `${entry.pincode} · ${entry.stateEn}`)}
                      </Text>
                      <Text style={{ ...captionFont(place), fontSize: 11, color: colors.inkMuted }}>
                        {place}
                      </Text>
                    </View>
                    {selected && <Text style={{ fontSize: 15, color: colors.saffronDeep }}>✓</Text>}
                  </Pressable>
                );
              }
              if (row.kind === 'header') {
                return (
                  <Text
                    style={[
                      styles.groupHeader,
                      {
                        color: colors.inkMuted,
                        fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
                      },
                    ]}
                  >
                    {contentByLang(lang, row.hi, row.en, HEADER_MR[row.id])}
                  </Text>
                );
              }
              const { city } = row;
              const selected = city.id === location.cityId;
              // Both halves of the title are in the same language, so one script font
              // covers them; the caption line stays single-script for the same reason.
              const district = contentByLang(lang, city.districtHi ?? '', city.districtEn ?? '');
              return (
                <Pressable
                  onPress={() => onPickCity(city)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${city.nameEn}${city.districtEn ? `, ${city.districtEn} district` : ''}${selected ? ', selected' : ''}`}
                  style={({ pressed }) => [
                    styles.cityRow,
                    { borderBottomColor: colors.divider },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleLine}>
                      <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.ink }}>
                        {contentByLang(lang, city.nameHi, city.nameEn)}
                      </Text>
                      {district !== '' && (
                        <Text
                          numberOfLines={1}
                          style={{ flexShrink: 1, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}
                        >
                          {`· ${district}`}
                        </Text>
                      )}
                    </View>
                    <Text style={{ ...captionFont(lang === 'en' ? city.nameHi : city.nameEn), fontSize: 11, color: colors.inkMuted }}>
                      {lang === 'en' ? city.nameHi : city.nameEn}
                    </Text>
                  </View>
                  {selected && (
                    <Text style={{ fontSize: 15, color: colors.saffronDeep }}>✓</Text>
                  )}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  settingsLink: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    includeFontPadding: false,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 20,
    fontWeight: '600',
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  search: {
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 44,
    fontSize: 14,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  groupHeader: {
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.4,
    paddingTop: 14,
    paddingBottom: 4,
    includeFontPadding: false,
  },
});
