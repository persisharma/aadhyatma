import StoryIcon from '@/components/StoryIcon';
/**
 * वास्तु दिशा (PRD-24, design.md §66) — the disha chakra + room-by-room
 * classical guidance + घर-का-मंदिर upkeep. Honest-accuracy contract:
 * the sensor never gates the content — `unavailable` opens manual mode,
 * `unreliable` shows the calibration hint while the dial keeps moving, and a
 * chip tap always wins over the sensor (tap the active chip to go live again).
 * Registered on the More AND Panchang stacks (the PRD-19 multi-stack door
 * pattern) so the griha-pravesh door pushes in place.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DishaChakra from '@/components/DishaChakra';
import ListCard, { CARD_TITLE_SIZES, CardThumb, CardTitles } from '@/components/ListCard';
import { orderTitlesByLanguage } from '@/utils/titleByLanguage';
import ReaderHeader from '@/components/ReaderHeader';
import { useGitaLanguage } from '@/data/gita/language';
import { getMandirGuidance } from '@/data/vastu/mandirGuidance';
import { getVastuRoomEntries } from '@/data/vastu/roomGuidance';
import type { MandirGuidanceEntry, VastuRoomEntry } from '@/data/vastu/types';
import { DISHA_LABELS, DISHA_ORDER, type DishaDirection } from '@/panchang/eventMuhurat';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang, meaningByLang, pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { dikForHeading } from '@/vastu/compass';
import { useCompassHeading } from '@/vastu/useCompassHeading';
import { useDikFeedback } from '@/vastu/useDikFeedback';
import { useHomeRoster } from '@/vastu/homeRecordStore';

type Navigation = {
  goBack: () => void;
  navigate: (route: string, params?: object) => void;
};

export default function VastuDishaScreen({ navigation }: { navigation: Navigation }) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);
  const homesTitle = orderTitlesByLanguage(lang, 'मेरे घर', 'My homes', CARD_TITLE_SIZES);

  // A chosen chip pauses the sensor (subscription removed); tapping the active
  // chip returns to live — unless the device has no magnetometer to return to.
  const [manualDik, setManualDik] = useState<DishaDirection | null>(null);
  // Hold (§A4/US-03): freezes the reading by REMOVING the subscription — the
  // hook keeps its last state, so the dial shows exactly what was held.
  const [held, setHeld] = useState(false);
  const live = manualDik == null && !held;
  const sensor = useCompassHeading(manualDik == null && !held);
  const { roster } = useHomeRoster();
  const { width: windowWidth } = useWindowDimensions();

  const liveDik = sensor.heading != null ? dikForHeading(sensor.heading) : null;
  const facingDik = manualDik ?? liveDik;
  const heading = manualDik == null ? sensor.heading : null;

  // Felt & announced sector change (§A4/US-04) — silent in manual mode / Hold.
  useDikFeedback(facingDik, live && sensor.status !== 'unavailable', lang);

  const holdDisabled = manualDik != null || sensor.status === 'unavailable';

  const roomEntries = getVastuRoomEntries();
  const mandirEntries = getMandirGuidance();
  const facedEntries = facingDik
    ? roomEntries.filter((entry) => entry.directions.includes(facingDik))
    : [];

  const statusLine = (() => {
    if (manualDik != null) {
      return sensor.status === 'unavailable'
        ? pick(lang, {
            hi: 'इस डिवाइस में दिक्सूचक नहीं है — दिशा स्वयं चुनी गई है।',
            en: 'This device has no compass sensor — direction chosen by hand.',
            gu: 'આ ડિવાઇસમાં દિક્સૂચક નથી — દિશા જાતે પસંદ કરી છે.',
            kn: 'ಈ ಸಾಧನದಲ್ಲಿ ದಿಕ್ಸೂಚಕವಿಲ್ಲ — ದಿಕ್ಕನ್ನು ಕೈಯಾರೆ ಆರಿಸಲಾಗಿದೆ.',
            mr: 'या डिव्हाइसमध्ये दिक्सूचक नाही — दिशा स्वतः निवडली आहे.',
            te: 'ఈ పరికరంలో దిక్సూచి లేదు — దిశను చేతితో ఎంచుకున్నారు.',
          })
        : pick(lang, {
            hi: 'चुनी हुई दिशा — लाइव दिक्सूचक के लिए इसी दिशा को फिर दबाएँ।',
            en: 'Direction chosen by hand — tap it again for the live compass.',
            gu: 'જાતે પસંદ કરેલી દિશા — લાઇવ દિક્સૂચક માટે તે જ દિશા ફરી દબાવો.',
            kn: 'ಕೈಯಾರೆ ಆರಿಸಿದ ದಿಕ್ಕು — ಲೈವ್ ದಿಕ್ಸೂಚಕಕ್ಕೆ ಅದೇ ದಿಕ್ಕನ್ನು ಮತ್ತೆ ಒತ್ತಿರಿ.',
            mr: 'स्वतः निवडलेली दिशा — लाइव्ह दिक्सूचकासाठी तीच दिशा पुन्हा दाबा.',
            te: 'చేతితో ఎంచుకున్న దిశ — లైవ్ దిక్సూచి కోసం అదే దిశను మళ్లీ నొక్కండి.',
          });
    }
    switch (sensor.status) {
      case 'unavailable':
        return pick(lang, {
          hi: 'इस डिवाइस में दिक्सूचक उपलब्ध नहीं — नीचे से दिशा चुनें।',
          en: 'No compass sensor on this device — choose a direction below.',
          gu: 'આ ડિવાઇસમાં દિક્સૂચક ઉપલબ્ધ નથી — નીચેથી દિશા પસંદ કરો.',
          kn: 'ಈ ಸಾಧನದಲ್ಲಿ ದಿಕ್ಸೂಚಕ ಲಭ್ಯವಿಲ್ಲ — ಕೆಳಗಿನಿಂದ ದಿಕ್ಕನ್ನು ಆರಿಸಿ.',
          mr: 'या डिव्हाइसमध्ये दिक्सूचक उपलब्ध नाही — खालून दिशा निवडा.',
          te: 'ఈ పరికరంలో దిక్సూచి అందుబాటులో లేదు — కింద దిశను ఎంచుకోండి.',
        });
      case 'unreliable':
        return pick(lang, {
          hi: 'रीडिंग अस्थिर है — फ़ोन समतल रखें, धातु-उपकरणों से दूर, और ∞ आकार में घुमाएँ।',
          en: 'Reading is unsteady — hold the phone flat, away from metal, and sweep it in a figure-8.',
          gu: 'રીડિંગ અસ્થિર છે — ફોન સપાટ રાખો, ધાતુથી દૂર, અને ∞ આકારમાં ફેરવો.',
          kn: 'ಓದು ಅಸ್ಥಿರವಾಗಿದೆ — ಫೋನನ್ನು ಸಮತಟ್ಟಾಗಿ, ಲೋಹದಿಂದ ದೂರ ಹಿಡಿದು ∞ ಆಕಾರದಲ್ಲಿ ತಿರುಗಿಸಿ.',
          mr: 'रीडिंग अस्थिर आहे — फोन सपाट ठेवा, धातूपासून दूर, आणि ∞ आकारात फिरवा.',
          te: 'రీడింగ్ అస్థిరంగా ఉంది — ఫోన్‌ను సమతలంగా, లోహానికి దూరంగా పట్టుకొని ∞ ఆకారంలో తిప్పండి.',
        });
      case 'tilted':
        // §A2/US-02: the flat-pose assumption has left the building; the dial
        // keeps moving, the line says why it may be wrong.
        return pick(lang, {
          hi: 'फ़ोन समतल रखें — झुका हुआ फ़ोन दिशा बदल देता है।',
          en: 'Hold the phone flat — a tilted phone shifts the direction.',
          gu: 'ફોન સપાટ રાખો — નમેલો ફોન દિશા બદલી નાખે છે.',
          kn: 'ಫೋನನ್ನು ಸಮತಟ್ಟಾಗಿ ಹಿಡಿಯಿರಿ — ವಾಲಿದ ಫೋನ್ ದಿಕ್ಕನ್ನು ಬದಲಿಸುತ್ತದೆ.',
          mr: 'फोन सपाट ठेवा — झुकलेला फोन दिशा बदलतो.',
          te: 'ఫోన్‌ను సమతలంగా పట్టుకోండి — వంగిన ఫోన్ దిశను మారుస్తుంది.',
        });
      case 'starting':
        return pick(lang, {
          hi: 'दिक्सूचक प्रारंभ हो रहा है…',
          en: 'Starting the compass…',
          gu: 'દિક્સૂચક શરૂ થઈ રહ્યું છે…',
          kn: 'ದಿಕ್ಸೂಚಕ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ…',
          mr: 'दिक्सूचक सुरू होत आहे…',
          te: 'దిక్సూచి ప్రారంభమవుతోంది…',
        });
      default:
        // §A1/US-01: name the source — trust comes from saying which compass this is.
        return sensor.source === 'fused'
          ? pick(lang, {
              hi: 'फ़ोन का अपना दिक्सूचक — सबसे सटीक पाठ।',
              en: "The phone's own compass — the most accurate reading.",
              gu: 'ફોનનું પોતાનું દિક્સૂચક — સૌથી સચોટ પાઠ.',
              kn: 'ಫೋನಿನ ಸ್ವಂತ ದಿಕ್ಸೂಚಕ — ಅತ್ಯಂತ ನಿಖರ ಓದು.',
              mr: 'फोनचा स्वतःचा दिक्सूचक — सर्वात अचूक रीडिंग.',
              te: 'ఫోన్ సొంత దిక్సూచి — అత్యంత ఖచ్చితమైన రీడింగ్.',
            })
          : pick(lang, {
              hi: 'फ़ोन को समतल रखें — ऊपरी किनारा जिस ओर है, वही दिशा।',
              en: 'Hold the phone flat — the top edge points the direction you face.',
              gu: 'ફોન સપાટ રાખો — ઉપરની ધાર જે તરફ છે, તે જ દિશા.',
              kn: 'ಫೋನನ್ನು ಸಮತಟ್ಟಾಗಿ ಹಿಡಿಯಿರಿ — ಮೇಲ್ತುದಿ ತೋರುವ ದಿಕ್ಕೇ ನಿಮ್ಮ ದಿಕ್ಕು.',
              mr: 'फोन सपाट ठेवा — वरची कड ज्या दिशेला, तीच तुमची दिशा.',
              te: 'ఫోన్‌ను సమతలంగా పట్టుకోండి — పై అంచు చూపే దిశే మీ దిశ.',
            });
    }
  })();

  const sectionLabelStyle = {
    fontFamily: typography.sectionLabel.fontFamily,
    fontSize: typography.sectionLabel.fontSize,
    letterSpacing: lang === 'en' ? typography.sectionLabel.letterSpacing : 0,
    color: colors.inkMuted,
    textTransform: 'uppercase' as const,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  };

  const onChip = (dik: DishaDirection) => {
    // A chip tap supersedes Hold either way — manual IS a freeze, and "go
    // live" must actually go live rather than un-freeze into a held dial.
    setHeld(false);
    setManualDik((current) => {
      if (current !== dik) return dik;
      // Tapping the active chip goes live — unless there is no sensor to go to.
      return sensor.status === 'unavailable' ? current : null;
    });
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']} testID="vastu-disha-screen">
      <ReaderHeader
        title={contentByLang(lang, 'वास्तु दिशा', 'Vastu Disha')}
        variant="index"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingBottom: spacing.xxl }}>
        <View style={{ marginTop: spacing.md, alignItems: 'center' }}>
          <DishaChakra
            heading={heading}
            facingDik={facingDik}
            size={Math.min(300, windowWidth - 2 * spacing.readingGutter)}
          />
        </View>
        <Text
          testID="vastu-compass-status"
          style={{
            fontFamily: bodyFont,
            fontSize: 12.5,
            lineHeight: 19,
            color:
              (sensor.status === 'unreliable' || sensor.status === 'tilted') && manualDik == null
                ? colors.saffronDeep
                : colors.inkMuted,
            textAlign: 'center',
            marginTop: spacing.sm,
          }}
        >
          {statusLine}
        </Text>
        {/* §A1: on the magnetometer rung the OS's better compass exists but is
            unreachable without the Panchang location permission — copy only,
            never a prompt. */}
        {manualDik == null && sensor.source === 'magnetometer' ? (
          <Text
            testID="vastu-fused-hint"
            style={{ fontFamily: bodyFont, fontSize: 11, lineHeight: 16, color: colors.inkMuted, textAlign: 'center', marginTop: 2 }}
          >
            {pick(lang, {
              hi: 'सटीक उत्तर के लिए पंचांग स्थान चालू करें।',
              en: 'For a truer north, enable the Panchang location.',
              gu: 'સચોટ ઉત્તર માટે પંચાંગ સ્થાન ચાલુ કરો.',
              kn: 'ನಿಖರ ಉತ್ತರಕ್ಕಾಗಿ ಪಂಚಾಂಗ ಸ್ಥಳವನ್ನು ಚಾಲನೆಗೊಳಿಸಿ.',
              mr: 'अचूक उत्तरेसाठी पंचांग स्थान सुरू करा.',
              te: 'ఖచ్చితమైన ఉత్తరం కోసం పంచాంగం స్థానాన్ని ఆన్ చేయండి.',
            })}
          </Text>
        ) : null}
        {/* Hold (§A4/US-03): freeze the reading to note it down; disabled when
            manual (already frozen) or sensorless (nothing to hold). */}
        <Pressable
          testID="vastu-hold"
          accessibilityRole="button"
          accessibilityState={{ selected: held, disabled: holdDisabled }}
          accessibilityLabel={held ? 'Resume the live compass' : 'Hold the direction'}
          disabled={holdDisabled}
          onPress={() => setHeld((current) => !current)}
          style={[
            styles.holdPill,
            {
              alignSelf: 'center',
              borderColor: held ? colors.cardActiveBorder : colors.border,
              backgroundColor: held ? colors.goldChipBg : colors.surface,
              borderRadius: radii.pill,
              opacity: holdDisabled ? 0.4 : 1,
            },
          ]}
        >
          <Text style={{ fontFamily: titleFont, fontSize: 12, lineHeight: 19, color: held ? colors.saffronDeep : colors.inkSoft }}>
            {held
              ? pick(lang, { hi: 'दिशा चालू करें', en: 'Resume', gu: 'દિશા ચાલુ કરો', kn: 'ದಿಕ್ಕು ಮುಂದುವರಿಸಿ', mr: 'दिशा सुरू करा', te: 'దిశ కొనసాగించండి' })
              : pick(lang, { hi: 'दिशा रोकें', en: 'Hold', gu: 'દિશા રોકો', kn: 'ದಿಕ್ಕು ಹಿಡಿದಿಡಿ', mr: 'दिशा थांबवा', te: 'దిశ ఆపండి' })}
          </Text>
        </Pressable>

        {/* The 8-dik chip row — the muhurat finder's दिशा chip idiom. Always
            rendered: the manual override is part of the feature, not a fallback. */}
        <View style={styles.dishaRow}>
          {DISHA_ORDER.map((dik) => {
            const active = manualDik === dik || (manualDik == null && liveDik === dik);
            return (
              <Pressable
                key={dik}
                testID={`vastu-disha-${dik}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Direction ${DISHA_LABELS[dik].en}`}
                onPress={() => onChip(dik)}
                style={[
                  styles.dishaChip,
                  {
                    borderColor: active ? colors.cardActiveBorder : colors.border,
                    backgroundColor: active ? colors.goldChipBg : colors.surface,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <Text style={{ fontFamily: titleFont, fontSize: 12, color: active ? colors.saffronDeep : colors.inkSoft, lineHeight: 19 }}>
                  {contentByLang(lang, DISHA_LABELS[dik].hi, DISHA_LABELS[dik].en)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* मेरा घर door (PRD-24 Phase 2 §C4): NEW until the roster holds a home;
            then the card states what it holds. Routes: empty → setup, one home →
            that home's reading, several → the roster. */}
        <View style={{ marginTop: spacing.lg }}>
          <ListCard
            testID="vastu-mere-ghar-door"
            leading={
              <CardThumb>
                <StoryIcon name="ghar" size={44} />
              </CardThumb>
            }
            overlay={
              roster.homes.length === 0 ? (
                <View style={[styles.doorNew, { backgroundColor: colors.newBadgeBg, borderRadius: radii.pill }]} pointerEvents="none">
                  <Text style={[styles.doorNewText, { color: colors.newBadgeText }]}>NEW</Text>
                </View>
              ) : null
            }
            onPress={() => {
              // Empty → setup; otherwise ALWAYS the roster (PRD §C4 offers
              // "roster or straight to the one home" — straight-to-home would
              // strand a one-home user with no way to add a second, since the
              // roster owns the + नया घर button).
              if (roster.homes.length === 0) navigation.navigate('GharVastuSetup');
              else navigation.navigate('GharVastuRoster');
            }}
            accessibilityLabel="My homes — place the rooms on the mandala and read the convention"
          >
            <CardTitles
              primary={{ ...homesTitle.primary, text: pick(lang, { hi: 'मेरे घर', en: 'My homes', gu: 'મારાં ઘર', kn: 'ನನ್ನ ಮನೆಗಳು', mr: 'माझी घरे', te: 'నా ఇళ్లు' }) }}
              secondary={homesTitle.secondary}
              meta={
                roster.homes.length === 0
                  ? pick(lang, {
                      hi: 'कक्षों को मंडल पर रखें — विधान का पाठ पढ़ें',
                      en: 'Place the rooms on the mandala — read the convention',
                      gu: 'ઓરડાઓને મંડલ પર મૂકો — વિધાનનો પાઠ વાંચો',
                      kn: 'ಕೋಣೆಗಳನ್ನು ಮಂಡಲದ ಮೇಲೆ ಇರಿಸಿ — ವಿಧಾನದ ಪಾಠ ಓದಿ',
                      mr: 'खोल्या मंडलावर ठेवा — विधानाचा पाठ वाचा',
                      te: 'గదులను మండలంపై ఉంచండి — విధానం పాఠం చదవండి',
                    })
                  : roster.homes.length === 1
                    ? roster.homes[0]!.label
                    : `${roster.homes.length} ${pick(lang, { hi: 'घर सहेजे गए', en: 'homes saved', gu: 'ઘર સાચવ્યાં', kn: 'ಮನೆಗಳು ಉಳಿಸಲಾಗಿದೆ', mr: 'घरे जतन केली', te: 'ఇళ్లు సేవ్ చేయబడ్డాయి' })}`
              }
            />
          </ListCard>
        </View>

        {facedEntries.length > 0 && (
          <>
            <Text style={sectionLabelStyle}>{contentByLang(lang, 'इस दिशा में', 'In this direction', 'या दिशेत')}</Text>
            {facedEntries.map((entry) => (
              <RoomCard key={entry.id} entry={entry} emphasised />
            ))}
          </>
        )}

        <Text style={sectionLabelStyle}>{contentByLang(lang, 'कक्ष-दर-कक्ष', 'Room by room', 'खोलीनुसार')}</Text>
        {roomEntries
          .filter((entry) => !facedEntries.includes(entry))
          .map((entry) => (
            <RoomCard key={entry.id} entry={entry} />
          ))}

        <Text style={sectionLabelStyle}>{contentByLang(lang, 'घर का मंदिर', 'The home mandir', 'घरातील देवघर')}</Text>
        {mandirEntries.map((entry) => (
          <MandirCard key={entry.id} entry={entry} />
        ))}

        <Text style={{ fontFamily: bodyFont, fontSize: 11.5, lineHeight: 18, color: colors.inkMuted, marginTop: spacing.lg }}>
          {meaningByLang(
            lang,
            'जो बदला नहीं जा सकता, उसके लिए परंपरा में ही व्यावहारिक रूप बताए गए हैं।',
            'Where something cannot change, tradition itself states the practical form.', { mr: 'जे बदलता येत नाही, त्यासाठी परंपरेनेच व्यावहारिक रूप सांगितले आहे.' }
          )}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function RoomCard({ entry, emphasised = false }: { entry: VastuRoomEntry; emphasised?: boolean }) {
  const { colors, typography, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);

  const dikLine = entry.isCenter
    ? contentByLang(lang, 'केंद्र', 'Centre')
    : entry.directions.map((d) => contentByLang(lang, DISHA_LABELS[d].hi, DISHA_LABELS[d].en)).join(' · ');

  return (
    <View
      testID={`vastu-room-${entry.id}`}
      style={[
        styles.card,
        { backgroundColor: colors.parchmentSoft, borderColor: emphasised ? colors.cardActiveBorder : colors.divider, borderRadius: radii.lg },
        elevation.card,
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={{ flex: 1, color: colors.ink, fontFamily: titleFont, fontSize: 15, lineHeight: 22 }}>
          {contentByLang(lang, entry.titleHi, entry.titleEn)}
        </Text>
        <Text style={{ color: colors.saffronDeep, fontFamily: titleFont, fontSize: 11.5, lineHeight: 22 }}>{dikLine}</Text>
      </View>
      <Text style={{ color: colors.inkSoft, fontFamily: bodyFont, fontSize: 13, lineHeight: 20, marginTop: 6 }}>
        {meaningByLang(lang, entry.conventionHi, entry.conventionEn)}
      </Text>
      <Text style={{ color: colors.inkMuted, fontFamily: bodyFont, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
        {contentByLang(lang, 'कारण · ', 'Why · ')}
        {meaningByLang(lang, entry.reasonHi, entry.reasonEn)}
      </Text>
      {entry.accommodationHi && entry.accommodationEn ? (
        <Text style={{ color: colors.inkMuted, fontFamily: bodyFont, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
          {contentByLang(lang, 'जहाँ संभव न हो · ', 'Where that is not possible · ', 'जेथे शक्य नसेल · ')}
          {meaningByLang(lang, entry.accommodationHi, entry.accommodationEn)}
        </Text>
      ) : null}
    </View>
  );
}

function MandirCard({ entry }: { entry: MandirGuidanceEntry }) {
  const { colors, typography, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);

  const Bullet = ({ text, warning = false }: { text: string; warning?: boolean }) => (
    <View style={styles.bulletRow}>
      <Text style={{ color: warning ? colors.saffronDeep : colors.inkSoft, fontSize: 13, lineHeight: 20 }}>•</Text>
      <Text style={{ flex: 1, color: colors.inkSoft, fontFamily: bodyFont, fontSize: 13, lineHeight: 20 }}>{text}</Text>
    </View>
  );

  return (
    <View
      testID={`vastu-mandir-${entry.id}`}
      style={[styles.card, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.card]}
    >
      <Text style={{ color: colors.ink, fontFamily: titleFont, fontSize: 15, lineHeight: 22 }}>
        {contentByLang(lang, entry.titleHi, entry.titleEn)}
      </Text>
      <View style={{ marginTop: 6, gap: 3 }}>
        {entry.rows.map((row) => (
          <Bullet key={row.id} text={meaningByLang(lang, row.textHi, row.textEn)} />
        ))}
      </View>
      {entry.avoidRows && entry.avoidRows.length > 0 ? (
        <View style={[styles.avoidBlock, { borderTopColor: colors.divider }]}>
          <Text style={{ color: colors.saffronDeep, fontFamily: titleFont, fontSize: 11, letterSpacing: 0.35, marginBottom: 5 }}>
            {contentByLang(lang, 'टालें', 'Avoid', 'टाळा')}
          </Text>
          <View style={{ gap: 3 }}>
            {entry.avoidRows.map((row) => (
              <Bullet key={row.id} warning text={meaningByLang(lang, row.textHi, row.textEn)} />
            ))}
          </View>
        </View>
      ) : null}
      {entry.noteHi && entry.noteEn ? (
        <Text style={[styles.note, { color: colors.inkMuted, fontFamily: bodyFont, borderTopColor: colors.divider }]}>
          {meaningByLang(lang, entry.noteHi, entry.noteEn)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  doorNew: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 3 },
  doorNewText: { fontSize: 10, fontWeight: '600', letterSpacing: 1.6, textTransform: 'uppercase' },
  root: { flex: 1 },
  dishaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'center', marginTop: 12 },
  dishaChip: { borderWidth: 1, paddingHorizontal: 11, paddingVertical: 5 },
  holdPill: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6, marginTop: 8 },
  card: { borderWidth: 1, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 12, marginBottom: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  avoidBlock: { borderTopWidth: 1, marginTop: 10, paddingTop: 10 },
  note: { borderTopWidth: 1, marginTop: 10, paddingTop: 9, fontSize: 12, lineHeight: 18 },
});
