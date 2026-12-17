import { kundaliViewKey } from '@/panchang/kundaliTools';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PanchangStackParamList } from '@/navigation/types';
import { buildEntryStartTarget, navigateToHomeStackTarget } from '@/navigation/entryRoutes';
import { library } from '@/data/texts';
import { birthCity, useKundali } from '@/panchang/useKundali';
import { useJyotishNow } from '@/panchang/useJyotishNow';
import { ageBandAt } from '@/panchang/kundaliBasis';
import { grahaReadingsApproved } from '@/panchang/grahaReadingContent';
import type { Graha } from '@/panchang/kundali';
import { useReadingUI } from '@/components/KundaliLearning';
import { GrahaDetail, ReadingReasons, PracticeChoices } from '@/components/KundaliReadings';
import { BirthTimeComparison, NaamRashi } from '@/components/KundaliBirthTools';
import { backLabel } from '@/utils/a11yLabels';
import { pick } from '@/utils/localize';

type Props = NativeStackScreenProps<PanchangStackParamList, 'KundaliDetail'>;

export default function KundaliDetailScreen({ route, navigation }: Props) {
  const ui = useReadingUI();
  const { colors, lang } = ui;
  const { activeId, chart, profile, hydrated, loadState } = useKundali();
  const at = useJyotishNow(chart);
  const rootNav = useNavigation<any>();
  const params = route.params;
  const { view, personId } = params;
  const city = profile && birthCity(profile);
  const title = {
    why: pick(lang, {
      en: 'Why this reading?',
      hi: 'इसका आधार क्या है?',
      gu: 'આનો આધાર શું છે?',
      kn: 'ಇದರ ಆಧಾರವೇನು?',
      mr: 'याचा आधार काय आहे?',
      te: 'దీనికి ఆధారం ఏమిటి?',
    }),
    graha: pick(lang, {
      en: 'Your graha',
      hi: 'आपका ग्रह',
      gu: 'તમારો ગ્રહ',
      kn: 'ನಿಮ್ಮ ಗ್ರಹ',
      mr: 'तुमचा ग्रह',
      te: 'మీ గ్రహం',
    }),
    practice: pick(lang, {
      en: 'Optional practice',
      hi: 'इच्छानुसार अभ्यास',
      gu: 'વૈકલ્પિક અભ્યાસ',
      kn: 'ಐಚ್ಛಿಕ ಅಭ್ಯಾಸ',
      mr: 'ऐच्छिक साधना',
      te: 'ఐచ్ఛిక సాధన',
    }),
    time: ui.c('जन्म समय', 'Birth time'),
    naam: ui.c('नाम राशि', 'Naam Rashi'),
  }[view];
  const open = (next: 'why' | 'graha' | 'practice', graha: Graha) =>
    navigation.push('KundaliDetail', { personId, view: next, graha });
  const back = () => navigation.goBack();
  const onEntry = (id: string) => {
    const entry = library.find((x) => x.id === id);
    const target = entry && buildEntryStartTarget(entry);
    if (target) navigateToHomeStackTarget(rootNav, target);
  };
  function content() {
    if (!hydrated) return null;
    if (
      !chart ||
      activeId !== personId ||
      loadState !== 'saved' ||
      ('graha' in params && (ageBandAt(chart, at) !== 'adult' || !grahaReadingsApproved()))
    ) {
      return (
        <Text style={ui.body}>
          {pick(lang, {
            en: 'Return to your Kundali to check the selected person.',
            hi: 'चुने हुए व्यक्ति को जाँचने के लिए कुंडली पर लौटें।',
            gu: 'પસંદ કરેલી વ્યક્તિ તપાસવા કુંડળી પર પાછા જાઓ.',
            kn: 'ಆಯ್ಕೆ ಮಾಡಿದ ವ್ಯಕ್ತಿಯನ್ನು ನೋಡಲು ಕುಂಡಲಿಗೆ ಹಿಂತಿರುಗಿ.',
            mr: 'निवडलेली व्यक्ती तपासण्यासाठी कुंडलीवर परत जा.',
            te: 'ఎంచుకున్న వ్యక్తిని చూడటానికి జాతకానికి తిరిగి వెళ్ళండి.',
          })}
        </Text>
      );
    }
    switch (params.view) {
      case 'naam':
        return <NaamRashi />;
      case 'time':
        return <BirthTimeComparison chart={chart} />;
      case 'practice':
        return (
          <PracticeChoices
            chart={chart}
            at={at}
            graha={params.graha}
            onEntry={onEntry}
            onDaan={() => navigateToHomeStackTarget(rootNav, { screen: 'DaanPunya' })}
          />
        );
      case 'why':
        return (
          <ReadingReasons
            chart={chart}
            at={at}
            graha={params.graha}
            onGraha={(graha) => {
              const previous = navigation.getState().routes.at(-2);
              if (
                previous?.name === 'KundaliDetail' &&
                previous.params &&
                'view' in previous.params &&
                previous.params.view === 'graha' &&
                previous.params.graha === graha
              )
                back();
              else open('graha', graha);
            }}
          />
        );
      case 'graha':
        return (
          <GrahaDetail
            chart={chart}
            at={at}
            graha={params.graha}
            onBack={() => navigation.popTo('Kundali', { showGrahas: true })}
            onReference={(focusGraha) => navigation.navigate('GrahaReference', { focusGraha })}
            onPractice={(g) => open('practice', g)}
            onWhy={(g) => open('why', g)}
          />
        );
    }
  }
  return (
    <LinearGradient
      colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
        <View
          style={{
            paddingHorizontal: 18,
            paddingVertical: 7,
            minHeight: 60,
            flexDirection: 'row',
            gap: 10,
            alignItems: 'center',
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel(lang)}
            onPress={back}
            style={[
              ui.card,
              {
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
              },
            ]}
          >
            <Text style={{ color: colors.saffronDeep, fontSize: 24 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[ui.title, { fontSize: 19 * ui.factor }]}>
              {title}
            </Text>
            {city && profile && personId === activeId && view !== 'naam' && (
              <Text style={[ui.label, { color: colors.inkMuted, fontSize: 12 * ui.factor }]}>
                {profile.name ||
                  new Intl.DateTimeFormat('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    timeZone: 'UTC',
                  }).format(new Date(profile.date))}{' '}
                · {profile.time} · {ui.c(city.nameHi, city.nameEn)}
              </Text>
            )}
          </View>
        </View>
        <ScrollView
          key={chart && kundaliViewKey(activeId, chart, at)}
          testID={'kundali-detail-' + view}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36, paddingTop: 6 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {content()}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
