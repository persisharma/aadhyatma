import RoutineStorageBoundary from '@/components/RoutineStorageBoundary';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import KeyboardAwareScrollView from '@/components/KeyboardAwareScrollView';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { fontFamilies } from '@/theme/typography';
import { pick, type LocalizedStrings } from '@/utils/localize';
import { pillTextStyle, scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { useRoutines } from '@/contexts/RoutineContext';
import { suggestRoutineName, type RoutineScheduleMode } from '@/data/routine/types';
import type { HomeStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'RoutineCreate'>;

export default function CreateRoutineScreen({ navigation }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { createRoutine, routines } = useRoutines();
  // A name is optional: left blank, the routine takes this suggestion (W16).
  const suggested = suggestRoutineName(routines);

  const [step, setStep] = useState<'choose' | 'name' | 'mode'>('choose');
  const [nameHi, setNameHi] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [mode, setMode] = useState<RoutineScheduleMode | null>(null);

  const typed = nameHi.trim().length > 0 || nameEn.trim().length > 0;

  const create = () => {
    if (!mode) return;
    const id = typed
      ? createRoutine(nameHi.trim() || nameEn, nameEn.trim() || nameHi, mode)
      : createRoutine(suggested.hi, suggested.en, mode);
    if (!id) return;
    navigation.replace('RoutineAddItems', { routineId: id });
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={[styles.topBar, { paddingHorizontal: spacing.xxl }]}>
          <Pressable
            onPress={() =>
              step === 'mode'
                ? setStep('name')
                : step === 'name'
                  ? setStep('choose')
                  : navigation.goBack()
            }
            accessibilityRole="button"
            accessibilityLabel={pick(lang, { hi: 'वापस', en: 'Back', gu: 'પાછા', kn: 'ಹಿಂದೆ', mr: 'मागे', te: 'వెనుకకు' })}
            hitSlop={16}
            style={[styles.backBtn, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider }]}
          >
            <Text style={{ color: colors.inkSoft, fontSize: 18 }}>‹</Text>
          </Pressable>
          <Text style={{ fontFamily: typography.readerTitle.fontFamily, fontSize: 16, color: colors.ink }}>
            {pick(lang, { hi: 'नई साधना', en: 'New routine', gu: 'નવી સાધના', kn: 'ಹೊಸ ಸಾಧನೆ', mr: 'नवी साधना', te: 'కొత్త సాధన' })}
          </Text>
        </View>

      <RoutineStorageBoundary>
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]}
          showsVerticalScrollIndicator={false}
        >
          {step === 'choose' ? (
            <>
              <Heading
                msg={{ hi: 'कैसे आरम्भ करें?', en: 'How would you like to begin?', gu: 'કેવી રીતે શરૂ કરવું?', kn: 'ಹೇಗೆ ಆರಂಭಿಸಬೇಕು?', mr: 'सुरुवात कशी करायची?', te: 'ఎలా ప్రారంభించాలి?' }}
                lang={lang}
                colors={colors}
                typography={typography}
              />
              <ModeCard
                selected={false}
                onPress={() => setStep('name')}
                title={{ hi: 'अपनी साधना बनाएँ', en: 'Build your own', gu: 'તમારી સાધના બનાવો', kn: 'ನಿಮ್ಮ ಸಾಧನೆ ರಚಿಸಿ', mr: 'तुमची साधना बनवा', te: 'మీ సాధనను రూపొందించండి' }}
                desc={{ hi: 'नाम दें, पाठ चुनें, अपनी दिनचर्या बनाएँ।', en: 'Name it, add texts, compose your daily practice.', gu: 'નામ આપો, પાઠ પસંદ કરો, તમારી દિનચર્યા બનાવો.', kn: 'ಹೆಸರಿಡಿ, ಪಠ್ಯ ಆರಿಸಿ, ನಿಮ್ಮ ದಿನಚರಿ ರಚಿಸಿ.', mr: 'नाव द्या, पाठ निवडा, तुमची दिनचर्या बनवा.', te: 'పేరు పెట్టండి, పాఠాలు ఎంచుకోండి, మీ దినచర్యను రూపొందించండి.' }}
                lang={lang}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
              <ModeCard
                selected={false}
                onPress={() => navigation.navigate('SadhanaPrograms')}
                title={{ hi: 'तैयार संकल्प चुनें', en: 'Choose a prebuilt sankalp', gu: 'તૈયાર સંકલ્પ પસંદ કરો', kn: 'ಸಿದ್ಧ ಸಂಕಲ್ಪ ಆರಿಸಿ', mr: 'तयार संकल्प निवडा', te: 'సిద్ధ సంకల్పం ఎంచుకోండి' }}
                desc={{ hi: 'जैसे ४१-दिन हनुमान चालीसा या १८ दिनों में गीता।', en: 'Like a 41-day Hanuman Chalisa or the Gītā in 18 days.', gu: 'જેમ કે ૪૧-દિવસ હનુમાન ચાલીસા અથવા ૧૮ દિવસમાં ગીતા.', kn: 'ಉದಾ. ೪೧-ದಿನ ಹನುಮಾನ್ ಚಾಲೀಸಾ ಅಥವಾ ೧೮ ದಿನಗಳಲ್ಲಿ ಗೀತಾ.', mr: 'उदा. ४१ दिवसांची हनुमान चालीसा किंवा १८ दिवसांत गीता.', te: 'ఉదా. 41 రోజుల హనుమాన్ చాలీసా లేదా 18 రోజుల్లో గీత.' }}
                lang={lang}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
            </>
          ) : step === 'name' ? (
            <>
              <Heading
                msg={{ hi: 'साधना का नाम', en: 'Name your routine', gu: 'સાધનાનું નામ', kn: 'ನಿಮ್ಮ ಸಾಧನೆಗೆ ಹೆಸರಿಡಿ', mr: 'साधनेचे नाव', te: 'సాధన పేరు' }}
                lang={lang}
                colors={colors}
                typography={typography}
              />
              <Field
                label={pick(lang, { hi: 'हिंदी नाम', en: 'Hindi name', gu: 'હિન્દી નામ', kn: 'ಹಿಂದಿ ಹೆಸರು', mr: 'हिंदी नाव', te: 'హిందీ పేరు' })}
                placeholder={suggested.hi}
                value={nameHi}
                onChangeText={setNameHi}
                lang={lang}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
              <Field
                label={pick(lang, { hi: 'अंग्रेज़ी नाम', en: 'English name', gu: 'અંગ્રેજી નામ', kn: 'ಇಂಗ್ಲಿಷ್ ಹೆಸರು', mr: 'इंग्रजी नाव', te: 'ఇంగ్లీష్ పేరు' })}
                placeholder={suggested.en}
                value={nameEn}
                onChangeText={setNameEn}
                lang={lang}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
              <Text
                testID="routine-name-hint"
                style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, lineHeight: 20, color: colors.inkMuted, marginBottom: spacing.md }}
              >
                {pick(lang, {
                  hi: `नाम लिखना ज़रूरी नहीं — खाली छोड़ने पर “${suggested.hi}” रहेगा। बाद में बदल सकते हैं।`,
                  en: `A name is optional — left blank, it will be “${suggested.en}”. You can rename it later.`,
                  gu: `નામ લખવું જરૂરી નથી — ખાલી રાખશો તો “${suggested.hi}” રહેશે. પછી બદલી શકાશે.`,
                  kn: `ಹೆಸರು ಕಡ್ಡಾಯವಲ್ಲ — ಖಾಲಿ ಬಿಟ್ಟರೆ “${suggested.hi}” ಎಂದಿರುತ್ತದೆ. ನಂತರ ಬದಲಾಯಿಸಬಹುದು.`,
                  mr: `नाव लिहिणे आवश्यक नाही — रिकामे ठेवल्यास “${suggested.hi}” राहील. नंतर बदलता येईल.`,
                  te: `పేరు తప్పనిసరి కాదు — ఖాళీగా వదిలితే “${suggested.hi}” ఉంటుంది. తర్వాత మార్చుకోవచ్చు.`,
                })}
              </Text>
              <PrimaryButton
                label={pick(lang, { hi: 'आगे', en: 'Next', gu: 'આગળ', kn: 'ಮುಂದೆ', mr: 'पुढे', te: 'తదుపరి' })}
                lang={lang}
                onPress={() => setStep('mode')}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
            </>
          ) : (
            <>
              <Heading
                msg={{ hi: 'यह कब चले?', en: 'Same every day, or by weekday?', gu: 'આ ક્યારે ચાલે?', kn: 'ಇದು ಯಾವಾಗ ನಡೆಯಬೇಕು?', mr: 'ही साधना कधी चालावी?', te: 'ఇది ఎప్పుడు జరగాలి?' }}
                lang={lang}
                colors={colors}
                typography={typography}
              />
              <ModeCard
                selected={mode === 'daily'}
                onPress={() => setMode('daily')}
                title={{ hi: 'दैनिक — हर दिन एक जैसा', en: 'Daily — same every day', gu: 'દૈનિક — દરરોજ એકસરખું', kn: 'ದೈನಿಕ — ಪ್ರತಿದಿನ ಒಂದೇ', mr: 'दैनिक — दररोज सारखेच', te: 'రోజువారీ — ప్రతిరోజూ ఒకేలా' }}
                desc={{ hi: 'हर वस्तु प्रतिदिन दिखती है।', en: 'Every item shows every day.', gu: 'દરેક વસ્તુ રોજ દેખાય છે.', kn: 'ಪ್ರತಿ ವಸ್ತುವೂ ಪ್ರತಿದಿನ ಕಾಣಿಸುತ್ತದೆ.', mr: 'प्रत्येक बाब दररोज दिसते.', te: 'ప్రతి అంశం ప్రతిరోజూ కనిపిస్తుంది.' }}
                lang={lang}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
              <ModeCard
                selected={mode === 'weekday'}
                onPress={() => setMode('weekday')}
                title={{ hi: 'वार अनुसार — दिन के हिसाब से', en: 'By weekday — changes per day', gu: 'વાર પ્રમાણે — દિવસ મુજબ', kn: 'ವಾರದ ಪ್ರಕಾರ — ದಿನಕ್ಕೆ ತಕ್ಕಂತೆ', mr: 'वारानुसार — दिवसाप्रमाणे', te: 'వారం ప్రకారం — రోజును బట్టి' }}
                desc={{ hi: 'हर दिन का अपना देव व पाठ।', en: 'Each day has its own deity and texts.', gu: 'દરેક દિવસનો પોતાનો દેવ અને પાઠ.', kn: 'ಪ್ರತಿ ದಿನಕ್ಕೂ ತನ್ನದೇ ದೇವ ಮತ್ತು ಪಠ್ಯ.', mr: 'प्रत्येक दिवसाचे स्वतःचे देव व पाठ.', te: 'ప్రతి రోజుకూ తనదైన దేవుడు, పాఠాలు.' }}
                lang={lang}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
              <PrimaryButton
                label={pick(lang, { hi: 'साधना बनाएँ', en: 'Create routine', gu: 'સાધના બનાવો', kn: 'ಸಾಧನೆ ರಚಿಸಿ', mr: 'साधना बनवा', te: 'సాధనను రూపొందించండి' })}
                lang={lang}
                disabled={!mode}
                onPress={create}
                colors={colors}
                typography={typography}
                radii={radii}
                spacing={spacing}
              />
            </>
          )}
        </KeyboardAwareScrollView>
      </RoutineStorageBoundary>
      </SafeAreaView>
    </View>
  );
}

type ThemeBits = {
  colors: ReturnType<typeof useTheme>['colors'];
  typography: ReturnType<typeof useTheme>['typography'];
  radii?: ReturnType<typeof useTheme>['radii'];
  spacing?: ReturnType<typeof useTheme>['spacing'];
};

function Heading({ msg, lang, colors, typography }: { msg: LocalizedStrings; lang: Lang } & ThemeBits) {
  // Primary line in the reading language; secondary stays English (Hindi when reading English),
  // matching the listing-card bilingual pattern.
  const secondary = lang === 'en' ? msg.hi : msg.en;
  return (
    <View style={{ alignItems: 'center', marginBottom: 18 }}>
      <Text style={{ fontFamily: typography.screenTitle.fontFamily, fontSize: 22, color: colors.ink }}>
        {pick(lang, msg)}
      </Text>
      <Text
        style={{
          // The secondary line is Hindi when reading English — cardLatin
          // (Cormorant) has no Devanagari, so it takes the meaning face.
          fontFamily: lang === 'en' ? typography.meaning.fontFamily : typography.cardLatin.fontFamily,
          fontSize: 14,
          color: colors.inkMuted,
          marginTop: 4,
        }}
      >
        {secondary}
      </Text>
    </View>
  );
}

function Field({
  label,
  placeholder,
  value,
  onChangeText,
  lang,
  colors,
  typography,
  radii,
  spacing,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  lang: Lang;
} & Required<ThemeBits>) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text
        style={{
          // sectionLabel carries Latin tracking/uppercase — pillTextStyle zeroes
          // both for Indic labels (tracking splits the shirorekha).
          ...pillTextStyle(lang, typography.sectionLabel),
          color: colors.inkMuted,
          marginBottom: 6,
        }}
      >
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        style={{
          borderWidth: 1,
          borderColor: colors.divider,
          borderRadius: radii.md,
          backgroundColor: colors.parchmentHighlight,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          fontFamily: typography.meaning.fontFamily,
          fontSize: 15,
          color: colors.ink,
        }}
      />
    </View>
  );
}

function ModeCard({
  selected,
  onPress,
  title,
  desc,
  lang,
  colors,
  typography,
  radii,
  spacing,
}: {
  selected: boolean;
  onPress: () => void;
  title: LocalizedStrings;
  desc: LocalizedStrings;
  lang: Lang;
} & Required<ThemeBits>) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        modeCardStyles.card,
        {
          borderWidth: selected ? 1.5 : 1,
          borderColor: selected ? colors.saffron : colors.cardActiveBorder,
          borderRadius: radii.lg,
          padding: spacing.lg,
          marginBottom: spacing.md,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      {/* Warm active-card fill (design.md §8) under the content. */}
      <LinearGradient
        colors={[colors.cardActiveFrom, colors.cardActiveTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[modeCardStyles.bg, { borderRadius: radii.lg }]}
      />
      <Text
        style={{
          fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily),
          fontSize: typography.cardHindi.fontSize,
          color: colors.ink,
        }}
      >
        {pick(lang, title)}
      </Text>
      <Text
        style={{
          fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
          fontSize: 13,
          lineHeight: 20,
          color: colors.inkMuted,
          marginTop: 6,
        }}
      >
        {pick(lang, desc)}
      </Text>
    </Pressable>
  );
}

const modeCardStyles = StyleSheet.create({
  card: { position: 'relative', overflow: 'hidden' },
  bg: { ...StyleSheet.absoluteFillObject },
});

function PrimaryButton({
  label,
  lang,
  disabled,
  onPress,
  colors,
  typography,
  radii,
  spacing,
}: {
  label: string;
  lang: Lang;
  disabled?: boolean;
  onPress: () => void;
} & Required<ThemeBits>) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={{
        backgroundColor: colors.saffron,
        borderRadius: radii.md,
        paddingVertical: spacing.md,
        alignItems: 'center',
        marginTop: spacing.lg,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text
        style={{
          fontFamily:
            lang === 'en'
              ? fontFamilies.latinSemiBold
              : scriptTitleFont(lang, typography.cardHindi.fontFamily),
          fontSize: 16,
          // ≥1.5× — RN clips Devanagari top matras (ें ैं) below ~1.45×.
          lineHeight: 24,
          color: colors.onPrimary,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  backBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingTop: 8, paddingBottom: 40 },
});
