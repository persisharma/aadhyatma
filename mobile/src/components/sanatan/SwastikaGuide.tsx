import React from 'react';
import { AppState, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { ListingSectionHeader } from '@/components/ListingCard';
import { useReducedMotion } from '@/utils/useReducedMotion';
import { Action, Copy, Panel, useSanatanText } from './Primitives';
import type { Pair } from '@/data/sanatan-parichay';

// All four turns are clockwise when followed outwards from the centre.
// Keep the schematic exact; it must never depend on a font's swastika glyph.
export const SWASTIKA_CROSS = 'M60 17v86M17 60h86';
export const SWASTIKA_BENDS = 'M60 17h43M103 60v43M60 103H17M17 60V17';
const goals: readonly Pair[] = [
  ['धर्म · उचित आचरण', 'Dharma · Right conduct'],
  ['अर्थ · जीवन के संसाधन', 'Artha · Livelihood and resources'],
  ['काम · प्रेम और आनन्द', 'Kama · Love and enjoyment'],
  ['मोक्ष · आध्यात्मिक मुक्ति', 'Moksha · Spiritual liberation'],
];
const steps: readonly { title: Pair; caption: Pair; stage: 0 | 1 | 2 }[] = [
  { title: ['रेखाएँ मिलाएँ', 'Join the lines'], stage: 0,
    caption: ['केन्द्र में खड़ी और आड़ी रेखा मिलाएँ। यह शुरुआती ढाँचा है।', 'Meet a vertical and horizontal line at the centre. This is the starting framework.'] },
  { title: ['चारों सिरे मोड़ें', 'Bend all four tips'], stage: 1,
    caption: ['ऊपर से दाएँ; दाएँ से नीचे; नीचे से बाएँ; बाएँ से ऊपर। चारों मोड़ समकोण पर हों।', 'Top to right; right down; bottom to left; left up. Make all four bends at right angles.'] },
  { title: ['बिन्दु, यदि परम्परा हो', 'Dots, if customary'], stage: 2,
    caption: ['चार खाली भागों में एक-एक बिन्दु लगा सकते हैं। बिना बिन्दुओं का रूप भी मिलता है।', 'You may add one dot in each space. Forms without dots are also used.'] },
];
function Figure({ stage, count = 4 }: { stage: 0 | 1 | 2; count?: number }) {
  const visible = (path: string) => path.split('M').slice(1, count + 1).map(part => 'M' + part).join('');
  const { colors } = useTheme();
  return <Svg width="100%" height={160} viewBox="0 0 120 120" accessible={false}>
    {(stage > 0 || count > 0) && <Path d={stage === 0 ? visible(SWASTIKA_CROSS) : SWASTIKA_CROSS} stroke={colors.saffronDeep} strokeWidth={7} strokeLinecap="round" fill="none" />}
    {stage > 0 && (stage === 2 || count > 0) && <Path d={stage === 1 ? visible(SWASTIKA_BENDS) : SWASTIKA_BENDS} stroke={colors.saffronDeep} strokeWidth={7} strokeLinecap="round" fill="none" />}
    {stage === 2 && [39, 81].flatMap(x => [39, 81].map(y => <Circle key={`${x}-${y}`} cx={x} cy={y} r={3} fill={colors.saffronDeep} />)).slice(0, count)}
  </Svg>;
}

/** One illustrated step at a time; captions also describe the geometry to screen readers. */
export default function SwastikaGuide({ mode, onFinish, onInteract, active = true }: { mode: 'meaning' | 'drawing'; onFinish?: () => void; onInteract?: () => void; active?: boolean }) {
  const t = useSanatanText();
  if (mode === 'meaning') return <View testID="swastika-meaning">
    <Figure stage={2} />
    <ListingSectionHeader>{t(['चार पुरुषार्थ', 'Four aims of life'])}</ListingSectionHeader>
    {goals.map(goal => <Copy key={goal[1]}>{t(goal)}</Copy>)}
    <Copy>{t(['यह एक प्रतीकात्मक व्याख्या है; हर लक्ष्य के लिए किसी एक भुजा का स्थान निश्चित नहीं है।', 'This is a symbolic interpretation; each aim need not occupy one fixed arm.'])}</Copy>
  </View>;
  return <Drawing active={active} onFinish={onFinish} onInteract={onInteract} />;
}

function Drawing({ active, onFinish, onInteract }: { active: boolean; onFinish?: () => void; onInteract?: () => void }) {
  const t = useSanatanText();
  const [index, setIndex] = React.useState(0);
  const [count, setCount] = React.useState(4);
  const reduced = useReducedMotion();
  const step = steps[index];
  const last = index === steps.length - 1;
  // Only an explicit replay schedules work. At most four discrete strokes.
  React.useEffect(() => {
    if (!active || reduced) { setCount(4); return; }
    if (count >= (index === 0 ? 2 : 4)) return;
    const timer = setTimeout(() => setCount(n => n + 1), 440);
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') setCount(4); });
    return () => { clearTimeout(timer); sub.remove(); };
  }, [active, index, count, reduced]);
  const move = (next: number) => { onInteract?.(); setCount(4); setIndex(next); };
  return <View testID="swastika-drawing" style={{ gap: 12 }}>
    <ListingSectionHeader>{t(['चित्रों से अभ्यास करें', 'Practise with the diagrams'])}</ListingSectionHeader>
    <Copy>{t(['यह सीखने का क्रम है; विशेष पूजा में अपनी परम्परा की विधि मानें।', 'This is a learning sequence. Follow your tradition for a specific ritual.'])}</Copy>
    <View testID={`swastika-stage-${index}`} accessibilityLiveRegion="polite">
      <Panel>
        <ListingSectionHeader>{t(['चरण','Step']) + ' ' + (index + 1) + '/' + steps.length + ' · ' + t(step.title)}</ListingSectionHeader>
        <Figure stage={step.stage} count={count} />
        <Copy>{t(step.caption)}</Copy>
      </Panel>
    </View>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Action testID="guide-back" style={{ flex: 1 }} label={t(['पिछला चरण','Previous step'])} disabled={index === 0} onPress={() => move(index - 1)} />
      <Action testID="guide-next" style={{ flex: 1 }} selected
        label={t(last ? ['परिचय पूरा करें','Finish lesson'] : ['अगला चरण','Next step'])}
        disabled={last && !onFinish} onPress={() => last ? onFinish?.() : move(index + 1)} />
    </View>
    {!reduced && <Action testID="guide-replay" style={{ alignSelf: 'center' }} label={t(['फिर देखें','Replay step'])}
      onPress={() => { onInteract?.(); setCount(0); }} />}
  </View>;
}
