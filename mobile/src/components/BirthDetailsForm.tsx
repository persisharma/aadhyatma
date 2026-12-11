import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import CalendarDatePicker from './CalendarDatePicker';
import BirthTimeDialog from './BirthTimeDialog';
import TextField from './TextField';
import type { Lang } from '@/data/gita/language';
import type { GunaMilanPersonInput } from '@/panchang/gunaMilan';
import type { PersonInputErrors } from '@/panchang/gunaMilanState';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { birthFormErrorText } from '@/utils/birthFormErrorText';
import { contentByLang, meaningByLang } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function formatBirthDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(`${value}T00:00:00.000Z`));
}

type Props = {
  role: 'groom' | 'bride' | 'child';
  lang: Lang;
  value: GunaMilanPersonInput;
  onChange: (value: GunaMilanPersonInput) => void;
  errors?: PersonInputErrors;
  savedAvailable?: boolean;
  onUseSaved?: () => void;
  disabled?: boolean;
};

export default function BirthDetailsForm({
  role,
  lang,
  value,
  onChange,
  errors = {},
  savedAvailable,
  onUseSaved,
  disabled,
}: Props) {
  const { colors, typography, radii, elevation } = useTheme();
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const roleEn = role === 'groom' ? 'Groom' : role === 'bride' ? 'Bride' : 'Child';
  const roleHi = role === 'groom' ? 'वर' : role === 'bride' ? 'वधू' : 'शिशु';
  const update = (patch: Partial<GunaMilanPersonInput>) => onChange({ ...value, ...patch });
  const timeKnownValid = value.time !== null && TIME_PATTERN.test(value.time);
  return (
    <View
      accessibilityLabel={contentByLang(lang, `${roleHi} जन्म विवरण, समय IST में`, `${roleEn} birth details, time in IST`, `${roleHi} जन्म तपशील, वेळ IST मध्ये`)}
      style={[styles.card, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.card]}
    >
      <View style={styles.headingRow}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 20 }}>
            {contentByLang(lang, roleHi, roleEn, role === 'child' ? 'शिशू' : undefined)}
          </Text>
          {lang !== 'en' ? (
            <Text style={[styles.role, { color: colors.inkMuted }]}>{roleEn.toUpperCase()}</Text>
          ) : null}
        </View>
        {savedAvailable && onUseSaved ? (
          <Pressable
            onPress={onUseSaved}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={contentByLang(lang, `${roleHi} के लिए मेरे सहेजे गए कुंडली विवरण का उपयोग करें`, `Use my saved Kundali details for ${roleEn}`, `${roleHi}साठी माझे जतन केलेले कुंडली तपशील वापरा`)}
            style={[styles.saved, { borderColor: colors.saffronDeep, borderRadius: radii.pill }]}
          >
            <Text style={[styles.savedText, { color: colors.saffronDeep }]}>
              {contentByLang(lang, 'मेरे विवरण यहाँ', 'Use my details', 'माझे तपशील वापरा')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {role !== 'child' ? (
        <>
          <Text style={[styles.label, { color: colors.inkMuted }]}>{contentByLang(lang, 'नाम · वैकल्पिक', 'Name · optional', 'नाव · ऐच्छिक')}</Text>
          <TextField
            variant="form"
            value={value.name ?? ''}
            onChangeText={(name) => update({ name })}
            editable={!disabled}
            placeholder={contentByLang(lang, 'नाम', 'Name', 'नाव')}
            accessibilityLabel={contentByLang(lang, `${roleHi} का नाम, वैकल्पिक`, `${roleEn} name, optional`, `${roleHi}चे नाव, ऐच्छिक`)}
          />
        </>
      ) : null}
      <Text style={[styles.label, { color: colors.inkMuted }]}>{contentByLang(lang, 'जन्म तिथि', 'Birth date', 'जन्मतारीख')}</Text>
      <Pressable
        onPress={() => setDatePickerVisible(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={contentByLang(lang, `${roleHi} की जन्म तिथि`, `${roleEn} birth date`, `${roleHi}ची जन्मतारीख`)}
        style={[
          styles.field,
          { backgroundColor: colors.parchmentSoft, borderColor: errors.date ? colors.avoid : colors.divider, borderRadius: radii.md },
        ]}
      >
        <Text style={{ color: value.date ? colors.ink : colors.inkMuted, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 15 }}>
          {value.date ? formatBirthDate(value.date) : contentByLang(lang, 'तिथि चुनें', 'Select date', 'तारीख निवडा')}
        </Text>
        <Text style={{ color: colors.saffronDeep, fontSize: 16 }}>▾</Text>
      </Pressable>
      {errors.date ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.avoidDeep, fontFamily: scriptBodyFont(lang, fontFamilies.inter) }]}>{birthFormErrorText(lang, errors.date)}</Text> : null}
      <CalendarDatePicker
        visible={datePickerVisible}
        value={value.date}
        lang={lang}
        onSelect={(date) => update({ date })}
        onClose={() => setDatePickerVisible(false)}
      />
      {/* The picker's `label` distinguishes the two roles for tests/a11y. */}
      <View style={styles.timeHeading}>
        <Text style={[styles.label, styles.timeLabel, { color: colors.inkMuted }]}>{contentByLang(lang, 'जन्म समय · IST', 'Birth time · IST', 'जन्मवेळ · IST')}</Text>
        <Pressable
          onPress={() => update({ time: value.time === null ? '' : null })}
          disabled={disabled}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: value.time === null }}
          accessibilityLabel={contentByLang(lang, `${roleHi} का जन्म समय ज्ञात नहीं`, `${roleEn} birth time unknown`, `${roleHi}ची जन्मवेळ माहीत नाही`)}
          style={styles.unknown}
        >
          <Text style={[styles.check, { color: colors.saffronDeep }]}>{value.time === null ? '☑' : '☐'}</Text>
          <Text style={[styles.unknownText, { color: colors.ink }]}>{contentByLang(lang, 'ज्ञात नहीं', 'Unknown', 'माहीत नाही')}</Text>
        </Pressable>
      </View>
      {value.time === null ? (
        <Text style={{ color: colors.inkMuted, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18 }}>
          {meaningByLang(lang, 'पूरे IST दिन की सभी सम्भावनाएँ जाँची जाएँगी; दोपहर का समय नहीं माना जाएगा।', 'Every possibility across the IST civil day will be checked; noon is never assumed.', { mr: 'संपूर्ण IST दिवसातील सर्व शक्यता तपासल्या जातील; दुपारची वेळ गृहीत धरली जाणार नाही.' })}
        </Text>
      ) : (
        <Pressable
          onPress={() => setTimeOpen(true)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={contentByLang(lang, `${roleHi} का जन्म समय चुनें`, `Set ${roleEn} birth time`, `${roleHi}ची जन्मवेळ निवडा`)}
          style={[
            styles.field,
            { backgroundColor: colors.parchmentSoft, borderColor: errors.time ? colors.avoid : colors.divider, borderRadius: radii.md },
          ]}
        >
          <Text style={{ color: colors.inkMuted, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 15 }}>
            {timeKnownValid ? value.time : contentByLang(lang, 'समय चुनें', 'Select time', 'वेळ निवडा')}
          </Text>
          <Text style={{ color: colors.saffronDeep, fontSize: 16 }}>▾</Text>
        </Pressable>
      )}
      {timeOpen && value.time !== null && (
        <BirthTimeDialog value={value.time} lang={lang} label={contentByLang(lang, `${roleHi} का जन्म समय`, `${roleEn} birth time`, `${roleHi}ची जन्मवेळ`)}
          onClose={() => setTimeOpen(false)}
          onConfirm={(time) => { update({ time }); setTimeOpen(false); }}
        />
      )}
      {errors.time ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.avoidDeep, fontFamily: scriptBodyFont(lang, fontFamilies.inter) }]}>{birthFormErrorText(lang, errors.time)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 16, gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  role: { fontFamily: fontFamilies.interSemiBold, fontSize: 10, letterSpacing: 1.2, marginTop: 2 },
  saved: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  savedText: { fontFamily: fontFamilies.interSemiBold, fontSize: 11 },
  label: { fontFamily: fontFamilies.interSemiBold, fontSize: 11, marginTop: 4 },
  field: { minHeight: 48, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  error: { fontFamily: fontFamilies.inter, fontSize: 11, lineHeight: 18 },
  timeHeading: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  timeLabel: { flex: 1, marginTop: 0 },
  unknown: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 },
  check: { fontSize: 18 },
  unknownText: { fontFamily: fontFamilies.interSemiBold, fontSize: 12 },
});
