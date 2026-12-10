import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { scriptTitleFont, scriptBodyFont } from '@/utils/langType';
import { fontFamilies } from '@/theme/typography';
import { formatClock, formatEndInstant, formatRange, formatRangeEndAware } from '@/panchang/muhuratFormat';
import { panchangDateLabel as fmtDate, panchangElementLine as elementLine } from '@/panchang/panchangShareText';
import { computeShubhYogas } from '@/panchang/shubhYoga';
import type { PanchangData } from '@/panchang/types';
import type { ChoghadiyaPeriod, KaalWindow, MuhuratDay } from '@/panchang/muhurat';
import type { PanchangTermId } from '@/panchang/panchangTermIds';
import PanchangTermExplainer from './PanchangTermExplainer';

/**
 * The reverent, gold-॥-framed "आज का पंचांग" card body (design.md §5). Shared by
 * the Muhurat detail screen (`variant="full"`) and a compact `variant="share"`
 * (the screen now shares the पूर्ण पंचांग card instead, design.md §33a). Dark `ink` text throughout; the auspicious tint
 * signals quality behind the text, never graying it (design.md §12).
 */
/**
 * One key/value row. W23: on the interactive card a term with shipped copy
 * opens its explainer; the share variant is captured as an image and stays
 * plain text.
 *
 * Declared at module level on purpose. A component created inside the card's
 * render is a new type on every render, so React remounts the row — and the
 * explainer inside it lost its open sheet on the next minute tick.
 */
function KV({ k, v, term, variant }: { k: string; v: string; term?: PanchangTermId; variant?: 'full' | 'share' }) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const titleFont = scriptTitleFont(lang, typography.cardHindi.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);
  return (
    <View style={styles.kv}>
      {term && variant === 'full' ? (
        <PanchangTermExplainer term={term} label={k} variant="inline">
          <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.inkSoft }}>{k}</Text>
        </PanchangTermExplainer>
      ) : (
        <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.inkSoft }}>{k}</Text>
      )}
      <Text style={{ fontFamily: titleFont, fontSize: 14, color: colors.ink }}>{v}</Text>
    </View>
  );
}

export default function MuhuratCardBody({
  p,
  md,
  variant,
  nowStartMs,
  cityLabel,
  isToday = true,
}: {
  p: PanchangData;
  md: MuhuratDay;
  variant: 'full' | 'share';
  /** Epoch-ms start of the choghadiya running now, to flag the exact period
   * (never the repeated key). Null/undefined when not today. */
  nowStartMs?: number | null;
  cityLabel: string;
  /** Titles the card "आज का पंचांग" when true (the daily surface); a specific
   * future/past day (reached via the Muhurat Finder, design.md §60) reads
   * "इस दिन का पंचांग" so it can't claim to be today. Defaults true. */
  isToday?: boolean;
}) {
  const { colors, typography, radii } = useTheme();
  const { lang } = useGitaLanguage();

  const titleFont = scriptTitleFont(lang, typography.cardHindi.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);

  const GroupLabel = ({ hi, en }: { hi: string; en: string }) => (
    <Text style={[styles.grplab, { color: colors.saffronDeep, fontFamily: typography.cardLatin.fontFamily }]}>
      {contentByLang(lang, hi, en)}
    </Text>
  );
  const Rule = () => <View style={[styles.rule, { backgroundColor: colors.divider }]} />;

  const Muh = ({ name, time, quality, now }: { name: string; time: string; quality: 'auspicious' | 'avoid'; now?: boolean }) => {
    const bg = quality === 'avoid' ? colors.avoidTint : colors.goldTint;
    // Dark ink for the name AND time on BOTH qualities — the tint + the `· avoid`
    // text tag carry the quality, never graying the text (this component's rule,
    // design.md §12). Terracotta text on the terracotta `avoidTint` wash was
    // muddy/low-contrast (~4.8:1); dark ink reads cleanly on either tint.
    const tone = colors.ink;
    // §12 — quality carries a text cue, never colour alone.
    const qualityLabel = quality === 'avoid' ? contentByLang(lang, 'त्याज्य', 'avoid') : contentByLang(lang, 'शुभ', 'auspicious');
    return (
      <View style={[styles.muh, { backgroundColor: bg, borderRadius: radii.md }, now && { borderWidth: 1.5, borderColor: colors.saffron }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: titleFont, fontSize: 14, color: tone }}>{name}</Text>
          {/* Quality tag, now-badge, and time use the non-italic semibold face —
              never the thin italic cardLatin, which washes out on the tint
              (design.md §3/§12; same fix as MuhuratGlanceCard). */}
          <Text style={{ fontFamily: fontFamilies.latinSemiBold, fontSize: 10, color: quality === 'avoid' ? colors.avoid : colors.saffronDeep }}>
            · {qualityLabel}
          </Text>
          {/* The now-badge carries no fontWeight: latinSemiBold is a static 600
              file, so asking for 700 on top cannot be satisfied — on Android
              that can drop the custom face entirely and fall back to Roboto.
              The face carries its own weight (see utils/langType.ts). */}
          {now && (
            <Text style={{ fontFamily: fontFamilies.latinSemiBold, fontSize: 10, color: colors.onPrimary, backgroundColor: colors.saffron, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: 'hidden' }}>
              अभी
            </Text>
          )}
        </View>
        <Text style={{ fontFamily: fontFamilies.latinSemiBold, fontSize: 12, color: colors.inkSoft }}>
          {time}
        </Text>
      </View>
    );
  };

  // Pure arithmetic over data this card already holds — derived per render
  // like MuhuratDay itself, never cached or persisted (RULEBOOK §17.6).
  const shubhYogas = React.useMemo(() => computeShubhYogas(p, md.nextSunrise), [p, md]);

  const chogName = (c: ChoghadiyaPeriod) => contentByLang(lang, c.nameHi, c.nameEn);
  const kaalName = (k: KaalWindow) => contentByLang(lang, k.nameHi, k.nameEn);
  const auspicious = md.dayChoghadiya.filter((c) => c.quality === 'auspicious');

  return (
    <View>
      <Text style={[styles.om, { color: colors.saffron, fontFamily: typography.readerTitle.fontFamily }]}>ॐ</Text>
      <Text style={[styles.title, { color: colors.ink, fontFamily: titleFont }]}>
        {isToday
          ? contentByLang(lang, 'आज का पंचांग', "Today's Panchang")
          : contentByLang(lang, 'इस दिन का पंचांग', "This Day's Panchang")}
      </Text>
      <Text style={[styles.dateline, { color: colors.inkMuted, fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : bodyFont }]}>
        {contentByLang(lang, p.vara.nameHi, p.vara.nameEn)}, {fmtDate(p.date, lang)} · {contentByLang(lang, `संवत ${p.vikramSamvat}`, `Samvat ${p.vikramSamvat}`)}
      </Text>

      <View style={[styles.frame, { borderColor: colors.gold, borderRadius: radii.lg, backgroundColor: colors.parchmentSoft }]}>
        <Text style={[styles.ornL, { color: colors.saffron, fontFamily: typography.readerTitle.fontFamily }]}>॥</Text>
        <Text style={[styles.ornR, { color: colors.saffron, fontFamily: typography.readerTitle.fontFamily }]}>॥</Text>

        <GroupLabel hi="पंचांग" en="Panchang" />
        <KV variant={variant} term="tithi" k={contentByLang(lang, 'तिथि', 'Tithi')} v={elementLine(p.tithi, p.date, lang)} />
        {p.kshayaTithi && <KV k={contentByLang(lang, 'क्षय तिथि', 'Kshaya Tithi')} v={elementLine(p.kshayaTithi, p.date, lang)} />}
        <KV variant={variant} term="nakshatra" k={contentByLang(lang, 'नक्षत्र', 'Nakshatra')} v={elementLine(p.nakshatra, p.date, lang)} />
        {p.kshayaNakshatra && <KV k={contentByLang(lang, 'क्षय नक्षत्र', 'Kshaya Nakshatra')} v={elementLine(p.kshayaNakshatra, p.date, lang)} />}
        {/* नित्य योग, never bare योग — it must stay distinguishable from the
            PRD-27 शुभ योग rows below (RULEBOOK §24 naming rule). */}
        {variant === 'full' && <KV variant={variant} term="yoga" k={contentByLang(lang, 'नित्य योग', 'Nitya Yoga')} v={elementLine(p.yoga, p.date, lang)} />}
        {variant === 'full' && <KV variant={variant} term="karana" k={contentByLang(lang, 'करण', 'Karana')} v={elementLine(p.karana, p.date, lang)} />}
        {/* PRD-27: the day's शुभ योग windows — annotation, present-or-absent.
            End instants go through formatEndInstant (short date past midnight);
            a sunrise-start window keeps the anga rows' end-only convention, a
            mid-day onset always shows its start. Full variant only, like the
            नित्य योग/करण rows above. */}
        {variant === 'full' &&
          shubhYogas.map((w) => (
            <KV
              key={`${w.key}-${w.start.getTime()}`}
              k={contentByLang(lang, 'शुभ योग', 'Shubh Yoga')}
              v={`${contentByLang(lang, w.nameHi, w.nameEn)} · ${
                w.fromSunrise
                  ? formatEndInstant(w.end, p.date, lang)
                  : formatRangeEndAware(w.start, w.end, p.date, lang)
              }`}
            />
          ))}
        <Rule />

        <GroupLabel hi="सूर्य" en="Sun" />
        <KV k={contentByLang(lang, 'सूर्योदय', 'Sunrise')} v={formatClock(md.sunrise)} />
        <KV k={contentByLang(lang, 'सूर्यास्त', 'Sunset')} v={formatClock(md.sunset)} />
        <Rule />

        <GroupLabel hi="शुभ मुहूर्त · चौघड़िया" en="Auspicious · Choghadiya" />
        {(variant === 'share' ? auspicious : md.dayChoghadiya).map((c, i) => (
          <Muh key={`d${i}`} name={chogName(c)} time={formatRange(c.start, c.end)} quality={c.quality} now={c.start.getTime() === nowStartMs} />
        ))}

        {variant === 'full' && (
          <>
            <Rule />
            <GroupLabel hi="रात्रि चौघड़िया" en="Night Choghadiya" />
            {md.nightChoghadiya.map((c, i) => (
              <Muh key={`n${i}`} name={chogName(c)} time={formatRange(c.start, c.end)} quality={c.quality} now={c.start.getTime() === nowStartMs} />
            ))}
          </>
        )}

        <Rule />
        <GroupLabel hi="विशेष" en="Special" />
        {md.abhijit && <Muh name={contentByLang(lang, 'अभिजीत मुहूर्त', 'Abhijit Muhurat')} time={formatRange(md.abhijit.start, md.abhijit.end)} quality="auspicious" />}
        <Muh name={kaalName(md.rahu)} time={formatRange(md.rahu.start, md.rahu.end)} quality="avoid" />
        {variant === 'full' && <Muh name={kaalName(md.gulika)} time={formatRange(md.gulika.start, md.gulika.end)} quality="avoid" />}
        {variant === 'full' && <Muh name={kaalName(md.yamaganda)} time={formatRange(md.yamaganda.start, md.yamaganda.end)} quality="avoid" />}

        <Text style={[styles.footnote, { color: colors.inkMuted, fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : bodyFont }]}>
          {contentByLang(lang, `सभी समय ${cityLabel} के अनुसार`, `All times for ${cityLabel}`)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  om: { textAlign: 'center', fontSize: 22 },
  title: { textAlign: 'center', fontSize: 20, marginTop: 2 },
  dateline: { textAlign: 'center', fontSize: 12.5, marginTop: 3, marginBottom: 12 },
  frame: { borderWidth: 1, padding: 16, position: 'relative' },
  ornL: { position: 'absolute', top: 8, left: 12, fontSize: 14, opacity: 0.55 },
  ornR: { position: 'absolute', top: 8, right: 12, fontSize: 14, opacity: 0.55 },
  grplab: { fontSize: 10, letterSpacing: 0.6, textTransform: 'uppercase', textAlign: 'center', marginTop: 6, marginBottom: 8 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 2 },
  rule: { height: 1, marginVertical: 10 },
  muh: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 11, marginBottom: 5 },
  footnote: { fontSize: 11, textAlign: 'center', marginTop: 10, fontStyle: 'italic' },
});
