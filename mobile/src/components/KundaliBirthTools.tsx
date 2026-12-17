import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { indiaDateKey, type Graha, type KundaliChart } from '@/panchang/kundali';
import { birthTimeSensitivity, rashiBoundaryReview } from '@/panchang/kundaliViews';
import { nameSounds, matchNameSound } from '@/panchang/kundaliTools';
import {
  NAKSHATRA_NAMES_EN,
  NAKSHATRA_NAMES_HI,
  RASHI_NAMES_EN,
  RASHI_NAMES_HI,
} from '@/panchang/names';
import { pick } from '@/utils/localize';
import { formatIndiaDate } from './gocharFormat';
import KundaliArtwork from './KundaliArtwork';
import { useReadingUI } from './KundaliLearning';

type BirthToolProps = { chart: KundaliChart; open: (view: 'time' | 'naam') => void };

export function BirthTools({ chart, open }: BirthToolProps) {
  const ui = useReadingUI();
  const near = rashiBoundaryReview(chart);
  return (
    <View style={[ui.card, styles.group]}>
      <Pressable
        testID="kundali-time"
        accessibilityRole="button"
        style={styles.cell}
        onPress={() => open('time')}
      >
        <View style={styles.fill}>
          <Text style={ui.label}>
            {near.length
              ? pick(ui.lang, {
                  en: 'Near a sign change',
                  hi: 'राशि की सीमा के पास',
                  gu: 'રાશિની સીમા પાસે',
                  kn: 'ರಾಶಿಯ ಗಡಿಯ ಬಳಿ',
                  mr: 'राशीच्या सीमेजवळ',
                  te: 'రాశి సరిహద్దు దగ్గర',
                })
              : ui.c('जन्म समय', 'Birth time')}
          </Text>
          {near.map((r) => (
            <Text key={r.body} style={ui.body}>
              {r.body === 'lagna' ? ui.c('लग्न', 'Lagna') : ui.name(r.body)} · {ui.sign(r.rashiIndex)}
            </Text>
          ))}
          <Text style={ui.body}>
            {pick(ui.lang, {
              en: 'Check a time difference',
              hi: 'समय का अंतर जाँचें',
              gu: 'સમયનો તફાવત તપાસો',
              kn: 'ಸಮಯದ ವ್ಯತ್ಯಾಸ ಪರಿಶೀಲಿಸಿ',
              mr: 'वेळेतील फरक तपासा',
              te: 'సమయ తేడాను చూడండి',
            })}
          </Text>
        </View>
        <Text style={ui.label}>›</Text>
      </Pressable>
      <Pressable
        testID="kundali-naam"
        accessibilityRole="button"
        style={[styles.cell, { borderTopWidth: 1, borderColor: ui.colors.divider }]}
        onPress={() => open('naam')}
      >
        <View style={styles.fill}>
          <Text style={ui.label}>{ui.c('नाम राशि', 'Naam Rashi')}</Text>
          <Text style={ui.body}>
            {pick(ui.lang, {
              en: 'Look up a starting sound',
              hi: 'पहली ध्वनि से खोजें',
              gu: 'પહેલા ધ્વનિથી શોધો',
              kn: 'ಮೊದಲ ಧ್ವನಿಯಿಂದ ಹುಡುಕಿ',
              mr: 'पहिल्या ध्वनीवरून शोधा',
              te: 'మొదటి ధ్వనితో వెతకండి',
            })}
          </Text>
        </View>
        <Text style={ui.label}>›</Text>
      </Pressable>
    </View>
  );
}

export function NaamRashi() {
  const ui = useReadingUI();
  const [input, setInput] = useState('');
  const query = input.trim().normalize().toLowerCase();
  const exact = matchNameSound(query);
  const candidates = exact.length
    ? exact
    : nameSounds.filter(
        (s) => s.hi.normalize().startsWith(query) || s.latin.toLowerCase().startsWith(query)
      );
  const unique = [...new Map(candidates.map((s) => [s.hi, s])).values()];
  return (
    <>
      <Text style={ui.title}>
        {pick(ui.lang, {
          en: 'How does the name begin?',
          hi: 'नाम किस ध्वनि से शुरू होता है?',
          gu: 'નામ કયા ધ્વનિથી શરૂ થાય છે?',
          kn: 'ಹೆಸರು ಯಾವ ಧ್ವನಿಯಿಂದ ಆರಂಭವಾಗುತ್ತದೆ?',
          mr: 'नाव कोणत्या ध्वनीने सुरू होते?',
          te: 'పేరు ఏ ధ్వనితో మొదలవుతుంది?',
        })}
      </Text>
      <Text style={[ui.body, styles.group]}>
        {pick(ui.lang, {
          en: 'Use only the first spoken sound. Naam Rashi follows the sound. Your Janma Rashi comes from the Moon at birth and stays the same.',
          hi: 'केवल पहली ध्वनि चुनें। नाम राशि ध्वनि से मिलती है। जन्म के समय चन्द्र से मिली जन्म राशि नहीं बदलेगी।',
          gu: 'ફક્ત પહેલો ધ્વનિ પસંદ કરો. નામ રાશિ ધ્વનિ પરથી મળે છે. જન્મ સમયે ચંદ્ર પરથી મળેલી જન્મ રાશિ બદલાશે નહીં.',
          kn: 'ಮೊದಲ ಧ್ವನಿಯನ್ನು ಮಾತ್ರ ಆರಿಸಿ. ನಾಮ ರಾಶಿ ಧ್ವನಿಯನ್ನು ಆಧರಿಸಿದೆ. ಜನನದ ಚಂದ್ರನಿಂದ ಬಂದ ಜನ್ಮ ರಾಶಿ ಬದಲಾಗುವುದಿಲ್ಲ.',
          mr: 'फक्त पहिला ध्वनी निवडा. नावाची रास ध्वनीवरून मिळते. जन्मवेळच्या चंद्रावरून ठरलेली जन्मरास बदलणार नाही.',
          te: 'మొదటి ధ్వనిని మాత్రమే ఎంచుకోండి. నామ రాశి ధ్వనిపై ఆధారపడుతుంది. జనన సమయంలో చంద్రుని బట్టి వచ్చే జన్మ రాశి మారదు.',
        })}
      </Text>
      <View style={styles.row}>
        <TextInput
          testID="naam-sound"
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          maxLength={12}
          value={input}
          onChangeText={setInput}
          placeholder="Ta, ता, टा"
          placeholderTextColor={ui.colors.inkMuted}
          accessibilityLabel={ui.c('पहली ध्वनि', 'First sound')}
          style={[styles.fill, ui.card, ui.body, { padding: 12, minHeight: 48 }]}
        />
        <Pressable style={styles.chip} accessibilityRole="button" onPress={() => setInput('')}>
          <Text style={ui.label}>{ui.c('हटाएँ', 'Clear')}</Text>
        </Pressable>
      </View>
      {exact.length > 0 && (
        <View style={[ui.card, styles.group]}>
          {exact.map((x) => (
            <View
              key={x.charanaIndex + x.hi}
              style={styles.cell}
              testID={'naam-result-' + x.charanaIndex}
            >
              <Text style={ui.title}>{x.hi}</Text>
              <View style={styles.fill}>
                <Text style={ui.label}>{ui.sign(x.sign)}</Text>
                <Text style={ui.body}>
                  {ui.c(NAKSHATRA_NAMES_HI[x.nakshatraIndex], NAKSHATRA_NAMES_EN[x.nakshatraIndex])} ·{' '}
                  {ui.c('पद', 'Pada')} {x.pada}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
      <Text style={[ui.label, styles.group]}>
        {!unique.length
          ? pick(ui.lang, {
              en: 'No matching sound. Try a different spelling.',
              hi: 'ध्वनि नहीं मिली। दूसरे तरीके से लिखें।',
              gu: 'ધ્વનિ મળ્યો નથી. બીજી જોડણી અજમાવો.',
              kn: 'ಧ್ವನಿ ಸಿಗಲಿಲ್ಲ. ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಬರೆಯಿರಿ.',
              mr: 'ध्वनी सापडला नाही. वेगळे लिहून पाहा.',
              te: 'ధ్వని దొరకలేదు. వేరే విధంగా రాయండి.',
            })
          : pick(ui.lang, {
              en: 'Choose the sound you pronounce',
              hi: 'बोली जाने वाली ध्वनि चुनें',
              gu: 'તમે બોલો તે ધ્વનિ પસંદ કરો',
              kn: 'ನೀವು ಉಚ್ಚರಿಸುವ ಧ್ವನಿ ಆರಿಸಿ',
              mr: 'उच्चारला जाणारा ध्वनी निवडा',
              te: 'మీరు పలికే ధ్వనిని ఎంచుకోండి',
            })}
      </Text>
      <View style={styles.wrap}>
        {unique.map((x) => (
          <Pressable
            key={x.hi}
            accessibilityRole="button"
            style={[ui.card, styles.chip]}
            onPress={() => setInput(x.hi)}
          >
            <Text style={ui.body}>
              {x.hi} · {x.latin}
            </Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export function BirthTimeComparison({ chart }: { chart: KundaliChart }) {
  const ui = useReadingUI();
  const [minutes, setMinutes] = useState(1);
  const near = useMemo(() => rashiBoundaryReview(chart), [chart]);
  const pair = useMemo(() => birthTimeSensitivity(chart, minutes), [chart, minutes]);
  const times = [pair[0].date, chart.input.date, pair[1].date];
  const showDates = indiaDateKey(times[0]) !== indiaDateKey(times[2]);
  const labels = times.map(date => showDates
    ? formatIndiaDate(date, ui.lang) + '\n' + clock.format(date)
    : clock.format(date));
  const bodies: { graha: Graha | 'lagna'; rashiIndex: number; house: number }[] = [
    { graha: 'lagna', rashiIndex: chart.lagnaRashiIndex, house: 1 },
    ...chart.grahas,
  ];
  const name = (g: Graha | 'lagna') => (g === 'lagna' ? ui.c('लग्न', 'Lagna') : ui.name(g));
  return (
    <>
      <Text style={ui.title}>
        {pick(ui.lang, {
          en: 'What if the birth time changes?',
          hi: 'जन्म समय बदले तो क्या बदलेगा?',
          gu: 'જન્મ સમય બદલાય તો શું બદલાય?',
          kn: 'ಜನನ ಸಮಯ ಬದಲಾದರೆ ಏನು ಬದಲಾಗುತ್ತದೆ?',
          mr: 'जन्मवेळ बदलली तर काय बदलेल?',
          te: 'జనన సమయం మారితే ఏమి మారుతుంది?',
        })}
      </Text>
      <Text style={[ui.body, styles.group]}>
        {pick(ui.lang, {
          en: 'Compare two nearby times. Your saved birth time stays at',
          hi: 'दोनों समय की तुलना करें। सहेजा गया जन्म समय वही रहेगा',
          gu: 'બે સમય સરખાવો. સાચવેલો જન્મ સમય યથાવત્ રહેશે',
          kn: 'ಎರಡು ಸಮಯ ಹೋಲಿಸಿ. ಉಳಿಸಿದ ಜನನ ಸಮಯ ಬದಲಾಗುವುದಿಲ್ಲ',
          mr: 'दोन वेळांची तुलना करा. जतन केलेली जन्मवेळ तीच राहील',
          te: 'రెండు సమయాలు పోల్చండి. భద్రపరచిన జనన సమయం మారదు',
        })}{' '}
        · {clock.format(chart.input.date)} IST
      </Text>
      {near.map((r) => (
        <View
          key={r.body}
          style={[ui.card, styles.group, { padding: 14, backgroundColor: ui.colors.saffronTint }]}
        >
          <Text style={ui.label}>
            {name(r.body)} · {ui.sign(r.rashiIndex)} · {ui.c('भाव', 'House')}{' '}
            {bodies.find((b) => b.graha === r.body)?.house}
          </Text>
          <Text style={ui.body}>
            {pick(ui.lang, {
              en: 'Methods may differ at a boundary. Nearby sign',
              hi: 'सीमा पर विधि के अनुसार अंतर सम्भव है। पास की राशि',
              gu: 'સીમા પર પદ્ધતિ પ્રમાણે ફરક હોઈ શકે. નજીકની રાશિ',
              kn: 'ಗಡಿಯಲ್ಲಿ ವಿಧಾನದಿಂದ ವ್ಯತ್ಯಾಸವಾಗಬಹುದು. ಪಕ್ಕದ ರಾಶಿ',
              mr: 'सीमेवर पद्धतीनुसार फरक पडू शकतो. जवळची रास',
              te: 'సరిహద్దులో పద్ధతిని బట్టి తేడా ఉండవచ్చు. పక్క రాశి',
            })}{' '}
            · {ui.sign(r.adjacentRashiIndex)}
          </Text>
        </View>
      ))}
      <View style={styles.row}>
        {[1, 5, 15].map((m) => (
          <Pressable
            key={m}
            testID={'time-delta-' + m}
            accessibilityRole="button"
            accessibilityState={{ selected: minutes === m }}
            onPress={() => setMinutes(m)}
            style={[
              styles.fill,
              styles.chip,
              ui.card,
              minutes === m && { backgroundColor: ui.colors.saffronTint },
            ]}
          >
            <Text style={ui.label}>
              ±{m} {ui.c('मिनट', 'min')}
            </Text>
          </Pressable>
        ))}
      </View>
      {bodies.map(({ graha, rashiIndex }) => {
        const [before, after] = pair.map(
          (p) => p.changes.find((c) => c.grid === 'rashi' && c.body === graha)?.shifted ?? rashiIndex
        );
        const changed = before !== rashiIndex || after !== rashiIndex;
        return (
          <View key={graha} style={[ui.card, { marginTop: 12, padding: 12 }]}>
            <View style={styles.row}>
              <KundaliArtwork name={graha} size={40} />
              <Text style={[ui.body, styles.fill]}>{name(graha)}</Text>
              <Text style={[ui.label, { flexShrink: 1 }]}>
                {changed ? ui.c('बदलाव', 'Changes') : ui.c('वही राशि', 'Same sign')}
              </Text>
            </View>
            <View style={styles.wrap}>
              {[before, rashiIndex, after].map((s, i) => (
                <View
                  key={i}
                  style={[
                    styles.slot,
                    { minWidth: 78 * ui.factor },
                    i === 1 && { backgroundColor: ui.colors.saffronTint },
                  ]}
                >
                  <Text style={ui.label}>
                    {labels[i]}
                  </Text>
                  <Text style={ui.body}>{ui.c(RASHI_NAMES_HI[s], RASHI_NAMES_EN[s])}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </>
  );
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { marginVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexDirection: 'row', gap: 14, alignItems: 'center', padding: 14 },
  chip: { minHeight: 44, padding: 9, justifyContent: 'center', alignItems: 'center' },
  slot: { flexGrow: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
});
