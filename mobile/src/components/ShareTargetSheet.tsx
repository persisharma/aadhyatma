import type { VerseCardStyle } from '@/utils/shareVerse';
import AppIcon, { type AppIconName } from './AppIcon';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { LANGUAGES, type Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { cardFontByLang, eyebrowTextStyle, indicSafeTag } from '@/utils/langType';
import { MAX_SHARE_PAGES, cardMetricsFor, type ShareCardLayout } from '@/utils/shareCardPages';
import SharePagesStrip, { type ShareScopeOption } from './SharePagesStrip';
import SharePagePreview from './SharePagePreview';

/**
 * Share-target picker for the verse share flow (design.md §39).
 *
 * The share button used to go straight to the OS sheet. It now opens this sheet
 * first, because the two destinations want different payloads: WhatsApp and
 * Messages take the image + a short caption, while Instagram wants the same image
 * with a hashtag block derived from the verse. Instagram gives no API for
 * pre-filling a caption, so the Instagram row copies the caption to the clipboard
 * and says so — the reader long-presses the caption field and pastes.
 *
 * The hashtags are previewed here on purpose: they change with every verse, and a
 * reader about to post wants to see what is going out with their name on it (and
 * can trim tags after pasting).
 *
 * Instagram is two rows, not one, because the destination decides the aspect: a
 * feed post shows the 4:5 card whole, while a Story or Reel is 9:16 and crops a
 * 4:5 image top and bottom — taking the card's header and branding footer with it.
 * The story row exports a real 1080×1920 frame instead (design.md §39.3).
 *
 * **Series (PRD-45, §39.5–§39.6).** When the content paginates to more than one card
 * the sheet grows a pages strip, two all-pages rows (share every selected page at
 * once; Instagram carousel) and relabels the three rows above as "this page". With a
 * single page none of that renders — a verse share is exactly the sheet it always was.
 *
 * **Card language and text (§39.8).** `lang` is the sheet's own chrome; `cardLang` is
 * what the card, caption and hashtags are written in — the reader's language by default,
 * switchable per share so a Hindi reader can send English (or Gujarati) to a relative.
 * "Send as text" hands the same reading over as one plain message, no image.
 */

export type ShareSeriesView = 'targets' | 'preview' | 'progress' | 'carouselReady';

export type ShareSeriesProps = {
  pageCount: number;
  selected: readonly boolean[];
  highlighted: number;
  renderPage: (index: number) => React.ReactNode;
  onHighlight: (index: number) => void;
  onToggle: (index: number) => void;
  scopes: readonly ShareScopeOption[];
  scopeIndex: number;
  onScope: (index: number) => void;
  /** False on a binary that predates the multi-image module — rows show, disabled. */
  multiShareAvailable: boolean;
  onShareAll: () => void;
  onInstagramCarousel: () => void;
  view: ShareSeriesView;
  onView: (view: ShareSeriesView) => void;
  onPreviewStep: (delta: -1 | 1) => void;
  progress?: { done: number; total: number };
  /** Carousel pages are rendered; opens the OS sheet. */
  onContinueCarousel: () => void;
};

type Props = {
  singleCardPreview?: React.ReactNode;
  /** Offered for scripture only. */
  cardStyle?: VerseCardStyle;
  renderStylePreview?: (style: VerseCardStyle, width: number) => React.ReactNode;
  onCardStyle?: (style: VerseCardStyle) => void;
  visible: boolean;
  lang: Lang;
  /** Sheet title; defaults to "Share this verse". */
  title?: string;
  /** The hashtag line exactly as it will be pasted (`#A #B …`). */
  hashtagPreview: string;
  onShareSystem: () => void;
  /** 4:5 — the tallest a feed post shows whole. */
  onShareInstagramPost: () => void;
  /** 9:16 — the card inside the Story/Reel safe area, so nothing is cropped. */
  onShareInstagramStory: () => void;
  onClose: () => void;
  /** True while a capture/share is running — every row disables. */
  busy?: boolean;
  /** Present for multi-page content. Ignored when `pageCount` is 1. */
  series?: ShareSeriesProps;
  /**
   * The card the pages are laid out for. The picture card (kids stories, §76) is 9:16
   * whatever the target, so the 4:5 Instagram-post row is not offered for it.
   */
  cardLayout?: ShareCardLayout;
  /** Verse images grow vertically to preserve the complete reading. */
  fullVerseImage?: boolean;
  /** A self-drawn card (Panchang, Jyotish, Suvichar — §39.10): the same tall-image rows, card wording. */
  wholeCard?: boolean;
  /** One muted line under the preview (a privacy statement), already localized. */
  note?: string;
  /** Card settings under the preview (Panchang co-branding); single cards only. */
  controls?: React.ReactNode;
  /** Text-row overrides, already localized (a caller-owned hand-off such as the Kundali report text). */
  textTitle?: string;
  textSub?: string;
  textA11y?: string;
  /** Language the card + caption are written in; with `onCardLang`, shows the chips. */
  cardLang?: Lang;
  onCardLang?: (lang: Lang) => void;
  /** The reading as one plain message (verse, or every selected page). Absent → no row. */
  onShareText?: () => void;
  /** Copy the same plain text to the clipboard. The sheet stays open and confirms in place. */
  onCopyText?: () => void;
};

type RowProps = {
  icon: AppIconName;
  title: string;
  sub: string;
  chips?: string[];
  hotChip?: boolean;
  lang: Lang;
  onPress: () => void;
  disabled?: boolean;
  divider?: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
  testID?: string;
};

function TargetRow(p: RowProps) {
  const { colors } = useTheme();
  const titleFont = cardFontByLang(p.lang);
  return (
    <Pressable
      onPress={p.onPress}
      disabled={p.disabled}
      accessibilityRole="button"
      accessibilityLabel={p.accessibilityLabel}
      accessibilityHint={p.accessibilityHint}
      testID={p.testID}
      style={({ pressed }) => [
        styles.row,
        p.divider !== false && { borderBottomWidth: 1, borderBottomColor: colors.divider },
        { opacity: p.disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <AppIcon name={p.icon} size={22} color={colors.saffron} />
      <View style={styles.rowText}>
        <Text style={{ fontFamily: titleFont, fontSize: 17, color: colors.ink }}>{p.title}</Text>
        <Text style={[eyebrowTextStyle(p.lang, 12), { color: colors.inkMuted }]}>{p.sub}</Text>
      </View>
      {(p.chips ?? []).map((chip) => (
        <Text
          key={chip}
          style={[
            styles.ratio,
            p.hotChip
              ? { color: colors.saffronDeep, borderColor: colors.cardActiveBorder, backgroundColor: colors.saffronTint }
              : { color: colors.inkMuted, borderColor: colors.divider },
          ]}
        >
          {chip}
        </Text>
      ))}
    </Pressable>
  );
}

export default function ShareTargetSheet({
  visible,
  lang,
  title,
  hashtagPreview,
  onShareSystem,
  onShareInstagramPost,
  onShareInstagramStory,
  onClose,
  busy,
  series,
  cardLayout,
  fullVerseImage,
  cardLang,
  onCardLang,
  onShareText,
  onCopyText,
  singleCardPreview,
  cardStyle,
  renderStylePreview,
  onCardStyle,
  wholeCard,
  note,
  controls,
  textTitle,
  textSub,
  textA11y,
}: Props) {
  const { colors, spacing, radii } = useTheme();
  const [stylePicked, setStylePicked] = useState(false);
  // Copy confirmation (§39.8): shown on the row for 2 s; the timer is released on
  // unmount, and a card-language change clears it because the copied text is now stale.
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);
  useEffect(() => { clearTimeout(copiedTimer.current); setCopied(false); }, [cardLang]);
  const copyText = useCallback(() => {
    if (!onCopyText) return;
    onCopyText();
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(
      pick(lang, { hi: 'कॉपी हो गया', en: 'Copied', gu: 'કૉપિ થયું', kn: 'ನಕಲಿಸಲಾಗಿದೆ', mr: 'कॉपी झाले', te: 'కాపీ అయింది' }),
    );
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2000);
  }, [onCopyText, lang]);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const choosingStyle = !!cardStyle && !!onCardStyle && !stylePicked;
  const stackedChoices = fontScale > 1.3;
  const thumbWidth = Math.max(90, Math.min(170, (windowWidth - spacing.xxl * 2 - 12) / (stackedChoices ? 1 : 2) - 18));
  const backToStyles = () => { if (!busy) setStylePicked(false); };
  const cardSize = cardMetricsFor(cardLayout);
  const wholeImage = fullVerseImage || wholeCard;
  const subLabel = eyebrowTextStyle(lang, 12);
  const titleFont = cardFontByLang(lang);
  const multi = series && series.pageCount > 1 ? series : null;
  const selectedCount = multi ? multi.selected.filter(Boolean).length : 0;
  const allDisabled = !!busy || !multi?.multiShareAvailable || selectedCount > MAX_SHARE_PAGES;
  const pageChip = multi
    ? [pick(lang, { hi: `पृष्ठ ${multi.highlighted + 1}`, en: `page ${multi.highlighted + 1}`, gu: `પૃષ્ઠ ${multi.highlighted + 1}`, kn: `ಪುಟ ${multi.highlighted + 1}`, mr: `पृष्ठ ${multi.highlighted + 1}`, te: `పేజీ ${multi.highlighted + 1}` })]
    : [];
  const eyebrow = [indicSafeTag(lang, 1.6), { fontSize: 10, color: colors.inkMuted, marginTop: spacing.md }];

  const heading = (
    <Text
      accessibilityRole="header"
      style={{ fontFamily: titleFont, fontSize: 18, color: colors.ink, textAlign: 'center', marginBottom: multi ? 2 : spacing.md }}
    >
      {choosingStyle ? pick(lang, { hi: 'कैसा कार्ड साझा करें?', en: 'Which card would you like to share?', gu: 'કયું કાર્ડ શેર કરવું છે?', kn: 'ಯಾವ ಕಾರ್ಡ್ ಹಂಚಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಿ?', mr: 'कोणते कार्ड शेअर करायचे?', te: 'ఏ కార్డ్ షేర్ చేయాలనుకుంటున్నారు?' }) : title ??
        pick(lang, { hi: 'श्लोक साझा करें', en: 'Share this verse', gu: 'શ્લોક શેર કરો', kn: 'ಶ್ಲೋಕ ಹಂಚಿಕೊಳ್ಳಿ', mr: 'श्लोक शेअर करा', te: 'శ్లోకం షేర్ చేయండి' })}
    </Text>
  );

  const textRow = onShareText ? (
    <TargetRow
      lang={lang}
      icon="text"
      title={textTitle ?? pick(lang, { hi: 'टेक्स्ट में भेजें', en: 'Send as text', gu: 'લખાણ તરીકે મોકલો', kn: 'ಪಠ್ಯವಾಗಿ ಕಳುಹಿಸಿ', mr: 'मजकूर म्हणून पाठवा', te: 'టెక్స్ట్‌గా పంపండి' })}
      sub={textSub ? textSub : multi
        ? pick(lang, { hi: 'चुने पृष्ठ एक संदेश में — बिना चित्र', en: 'Selected pages as one message — no image', gu: 'પસંદ પૃષ્ઠ એક સંદેશમાં — ચિત્ર વિના', kn: 'ಆಯ್ಕೆಯ ಪುಟಗಳು ಒಂದು ಸಂದೇಶದಲ್ಲಿ — ಚಿತ್ರವಿಲ್ಲ', mr: 'निवडलेली पृष्ठे एका संदेशात — चित्राशिवाय', te: 'ఎంచుకున్న పేజీలు ఒకే సందేశంలో — చిత్రం లేకుండా' })
        : fullVerseImage
        ? pick(lang, { hi: 'पूरा श्लोक और अर्थ — बिना चित्र', en: 'Full verse and meaning — no image', gu: 'સંપૂર્ણ શ્લોક અને અર્થ — ચિત્ર વિના', kn: 'ಸಂಪೂರ್ಣ ಶ್ಲೋಕ ಮತ್ತು ಅರ್ಥ — ಚಿತ್ರವಿಲ್ಲ', mr: 'संपूर्ण श्लोक आणि अर्थ — चित्राशिवाय', te: 'పూర్తి శ్లోకం మరియు అర్థం — చిత్రం లేకుండా' })
        : pick(lang, { hi: 'पूरा पाठ एक संदेश में — बिना चित्र', en: 'The full text as one message — no image', gu: 'આખું લખાણ એક સંદેશમાં — ચિત્ર વિના', kn: 'ಸಂಪೂರ್ಣ ಪಠ್ಯ ಒಂದು ಸಂದೇಶದಲ್ಲಿ — ಚಿತ್ರವಿಲ್ಲ', mr: 'संपूर्ण पाठ एका संदेशात — चित्राशिवाय', te: 'పూర్తి పాఠం ఒకే సందేశంలో — చిత్రం లేకుండా' })}
      chips={multi ? [String(selectedCount)] : undefined}
      onPress={onShareText}
      disabled={busy}
      divider={!!onCopyText}
      accessibilityLabel={textA11y ?? 'Send as text'}
      accessibilityHint="Opens the share sheet with the reading as a plain message, without an image"
    />
  ) : null;

  const copyRow = onCopyText ? (
    <TargetRow
      lang={lang}
      icon={copied ? 'check' : 'text'}
      title={copied
        ? pick(lang, { hi: 'कॉपी हो गया', en: 'Copied', gu: 'કૉપિ થયું', kn: 'ನಕಲಿಸಲಾಗಿದೆ', mr: 'कॉपी झाले', te: 'కాపీ అయింది' })
        : pick(lang, { hi: 'टेक्स्ट कॉपी करें', en: 'Copy text', gu: 'લખાણ કૉપિ કરો', kn: 'ಪಠ್ಯ ನಕಲಿಸಿ', mr: 'मजकूर कॉपी करा', te: 'టెక్స్ట్ కాపీ చేయండి' })}
      sub={copied
        ? pick(lang, { hi: 'अब कहीं भी चिपकाएँ', en: 'Paste it anywhere', gu: 'હવે ગમે ત્યાં પેસ્ટ કરો', kn: 'ಈಗ ಎಲ್ಲಿಯಾದರೂ ಅಂಟಿಸಿ', mr: 'आता कुठेही पेस्ट करा', te: 'ఇప్పుడు ఎక్కడైనా పేస్ట్ చేయండి' })
        : pick(lang, { hi: 'क्लिपबोर्ड पर — नोट्स या संदेश में चिपकाएँ', en: 'To the clipboard — paste into notes or a message', gu: 'ક્લિપબોર્ડ પર — નોંધ કે સંદેશમાં પેસ્ટ કરો', kn: 'ಕ್ಲಿಪ್‌ಬೋರ್ಡ್‌ಗೆ — ಟಿಪ್ಪಣಿ ಅಥವಾ ಸಂದೇಶದಲ್ಲಿ ಅಂಟಿಸಿ', mr: 'क्लिपबोर्डवर — नोट्स किंवा संदेशात पेस्ट करा', te: 'క్లిప్‌బోర్డ్‌కు — నోట్స్ లేదా సందేశంలో పేస్ట్ చేయండి' })}
      onPress={copyText}
      disabled={busy}
      divider={false}
      testID="share-copy-text"
      accessibilityLabel={copied
        ? pick(lang, { hi: 'कॉपी हो गया', en: 'Copied', gu: 'કૉપિ થયું', kn: 'ನಕಲಿಸಲಾಗಿದೆ', mr: 'कॉपी झाले', te: 'కాపీ అయింది' })
        : pick(lang, { hi: 'टेक्स्ट कॉपी करें', en: 'Copy text', gu: 'લખાણ કૉપિ કરો', kn: 'ಪಠ್ಯ ನಕಲಿಸಿ', mr: 'मजकूर कॉपी करा', te: 'టెక్స్ట్ కాపీ చేయండి' })}
    />
  ) : null;

  const langChips = cardLang && onCardLang ? (
    <View style={styles.langWrap}>
      <Text style={[indicSafeTag(lang, 1.6), { fontSize: 10, color: colors.inkMuted }]}>
        {pick(lang, { hi: 'कार्ड की भाषा', en: 'CARD LANGUAGE', gu: 'કાર્ડની ભાષા', kn: 'ಕಾರ್ಡ್ ಭಾಷೆ', mr: 'कार्डची भाषा', te: 'కార్డ్ భాష' })}
      </Text>
      <View style={styles.langRow} accessibilityRole="radiogroup" accessibilityLabel="Card language">
        {LANGUAGES.map((opt) => {
          const on = opt.value === cardLang;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onCardLang(opt.value)}
              disabled={busy || on}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Card language: ${opt.a11yLabel}`}
              testID={`share-card-lang-${opt.value}`}
              hitSlop={6}
              style={({ pressed }) => [
                styles.langChip,
                { borderRadius: radii.pill, borderColor: on ? colors.cardActiveBorder : colors.divider },
                on && { backgroundColor: colors.saffronTint },
                pressed && !on && { opacity: 0.7 },
              ]}
            >
              <Text style={{ fontFamily: cardFontByLang(opt.value), fontSize: 14, color: on ? colors.saffronDeep : colors.inkMuted }}>
                {opt.nativeLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  ) : null;

  const styleChoices = cardStyle && onCardStyle ? (
    <View testID="share-card-styles" style={{ gap: 12, marginVertical: spacing.sm, flexDirection: stackedChoices ? 'column' : 'row', alignItems: 'stretch' }}>
      {([
        { value: 'current', label: { hi: 'मौजूदा कार्ड', en: 'Current card', gu: 'હાલનું કાર્ડ', kn: 'ಪ್ರಸ್ತುತ ಕಾರ್ಡ್', mr: 'सध्याचे कार्ड', te: 'ప్రస్తుత కార్డ్' },
          detail: { hi: 'सादा पाठ और अर्थ', en: 'Classic verse and meaning', gu: 'સાદો પાઠ અને અર્થ', kn: 'ಸರಳ ಪಠ್ಯ ಮತ್ತು ಅರ್ಥ', mr: 'साधा पाठ आणि अर्थ', te: 'సాధారణ పాఠం మరియు అర్థం' } },
        { value: 'daily-bhakti', label: { hi: 'दैनिक भक्ति कार्ड', en: 'Daily Bhakti card', gu: 'દૈનિક ભક્તિ કાર્ડ', kn: 'ದೈನಂದಿನ ಭಕ್ತಿ ಕಾರ್ಡ್', mr: 'दैनिक भक्ती कार्ड', te: 'దైనిక భక్తి కార్డ్' },
          detail: { hi: 'चित्र के साथ पाठ और अर्थ', en: 'Illustrated verse and meaning', gu: 'ચિત્ર સાથે પાઠ અને અર્થ', kn: 'ಚಿತ್ರದೊಂದಿಗೆ ಪಠ್ಯ ಮತ್ತು ಅರ್ಥ', mr: 'चित्रासह पाठ आणि अर्थ', te: 'చిత్రంతో పాఠం మరియు అర్థం' } },
      ] as const).map(option => {
        const selected = cardStyle === option.value;
        return <Pressable key={option.value} testID={`share-card-style-${option.value}`}
          accessibilityRole="button" accessibilityLabel={`Card style: ${option.value === 'current' ? 'Current card' : 'Daily Bhakti card'}`}
          accessibilityState={{ checked: selected, disabled: !!busy }} disabled={busy}
          onPress={() => { onCardStyle(option.value); setStylePicked(true); }}
          style={({ pressed }) => ({ flex: stackedChoices ? undefined : 1, minWidth: 0, minHeight: 48, borderWidth: 1, borderRadius: radii.md, padding: 8,
            backgroundColor: selected ? colors.saffronTint : colors.parchmentSoft,
            borderColor: selected ? colors.saffron : colors.divider, opacity: busy ? .5 : pressed ? .7 : 1 })}>
          {renderStylePreview ? <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 180, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
            {renderStylePreview(option.value, thumbWidth)}
          </View> : null}
          <Text style={{ fontFamily: titleFont, fontSize: 16, color: selected ? colors.saffronDeep : colors.ink }}>
            {pick(lang, option.label)}
          </Text>
          <Text style={[subLabel, { color: colors.inkMuted }]}>{pick(lang, option.detail)}</Text>
          <Text style={[subLabel, { color: colors.saffronDeep, marginTop: 12, paddingVertical: 8 }]}>
            {pick(lang, { hi: 'यह कार्ड चुनें →', en: 'Choose this card →', gu: 'આ કાર્ડ પસંદ કરો →', kn: 'ಈ ಕಾರ್ಡ್ ಆರಿಸಿ →', mr: 'हे कार्ड निवडा →', te: 'ఈ కార్డ్ ఎంచుకోండి →' })}
          </Text>
        </Pressable>;
      })}
    </View>
  ) : null;

  let body: React.ReactNode;
  if (multi && multi.view === 'preview') {
    body = (
      <SharePagePreview
        lang={lang}
        index={multi.highlighted}
        count={multi.pageCount}
        included={multi.selected[multi.highlighted]}
        renderPage={multi.renderPage}
        cardSize={cardSize}
        onStep={multi.onPreviewStep}
        onToggle={() => multi.onToggle(multi.highlighted)}
        onDone={() => multi.onView('targets')}
      />
    );
  } else if (multi && multi.view === 'progress') {
    const done = multi.progress?.done ?? 0;
    const total = Math.max(1, multi.progress?.total ?? selectedCount);
    body = (
      <View style={styles.center} accessibilityLiveRegion="polite">
        <Text style={{ fontFamily: titleFont, fontSize: 17, color: colors.ink, textAlign: 'center' }}>
          {pick(lang, {
            hi: `पृष्ठ ${Math.min(done + 1, total)} / ${total} बन रहा है…`,
            en: `Rendering page ${Math.min(done + 1, total)} of ${total}…`,
            gu: `પૃષ્ઠ ${Math.min(done + 1, total)} / ${total} બની રહ્યું છે…`,
            kn: `ಪುಟ ${Math.min(done + 1, total)} / ${total} ತಯಾರಾಗುತ್ತಿದೆ…`,
            mr: `पृष्ठ ${Math.min(done + 1, total)} / ${total} तयार होत आहे…`,
            te: `పేజీ ${Math.min(done + 1, total)} / ${total} సిద్ధమవుతోంది…`,
          })}
        </Text>
        <View style={[styles.bar, { backgroundColor: colors.saffronTint }]}>
          <View style={[styles.barFill, { width: `${Math.round((done / total) * 100)}%`, backgroundColor: colors.saffron }]} />
        </View>
      </View>
    );
  } else if (multi && multi.view === 'carouselReady') {
    const n = multi.progress?.total ?? selectedCount;
    const steps =
      Platform.OS === 'ios'
        ? [
            pick(lang, { hi: 'अगली शीट में Instagram चुनें — सभी पृष्ठ एक पोस्ट में आएँगे', en: 'In the next sheet pick Instagram — all pages go into one post', gu: 'આગળની શીટમાં Instagram પસંદ કરો', kn: 'ಮುಂದಿನ ಶೀಟ್‌ನಲ್ಲಿ Instagram ಆರಿಸಿ', mr: 'पुढील शीटमध्ये Instagram निवडा', te: 'తదుపరి షీట్‌లో Instagram ఎంచుకోండి' }),
            pick(lang, { hi: `Instagram एक ही चित्र ले तो: “Save ${n} Images” चुनें, फिर Instagram → + → Select multiple`, en: `If Instagram takes only one: choose “Save ${n} Images”, then Instagram → + → Select multiple`, gu: `Instagram એક જ ચિત્ર લે તો: “Save ${n} Images”, પછી Instagram → + → Select multiple`, kn: `Instagram ಒಂದೇ ಚಿತ್ರ ತೆಗೆದುಕೊಂಡರೆ: “Save ${n} Images”, ನಂತರ Instagram → + → Select multiple`, mr: `Instagram एकच चित्र घेत असल्यास: “Save ${n} Images”, नंतर Instagram → + → Select multiple`, te: `Instagram ఒకే చిత్రం తీసుకుంటే: “Save ${n} Images”, తర్వాత Instagram → + → Select multiple` }),
          ]
        : [
            pick(lang, { hi: 'अगली शीट में Instagram → Feed चुनें — सभी पृष्ठ एक पोस्ट में आएँगे', en: 'In the next sheet pick Instagram → Feed — all pages go into one post', gu: 'આગળની શીટમાં Instagram → Feed પસંદ કરો', kn: 'ಮುಂದಿನ ಶೀಟ್‌ನಲ್ಲಿ Instagram → Feed ಆರಿಸಿ', mr: 'पुढील शीटमध्ये Instagram → Feed निवडा', te: 'తదుపరి షీట్‌లో Instagram → Feed ఎంచుకోండి' }),
            pick(lang, { hi: 'Instagram एक ही चित्र ले तो: पृष्ठ Photos/Gallery में सहेजें, फिर Instagram → + → Select multiple', en: 'If Instagram takes only one: save the pages to Photos/Gallery, then Instagram → + → Select multiple', gu: 'Instagram એક જ ચિત્ર લે તો: Photos/Gallery માં સાચવો, પછી Instagram → + → Select multiple', kn: 'Instagram ಒಂದೇ ಚಿತ್ರ ತೆಗೆದುಕೊಂಡರೆ: Photos/Gallery ನಲ್ಲಿ ಉಳಿಸಿ, ನಂತರ Instagram → + → Select multiple', mr: 'Instagram एकच चित्र घेत असल्यास: Photos/Gallery मध्ये जतन करा, नंतर Instagram → + → Select multiple', te: 'Instagram ఒకే చిత్రం తీసుకుంటే: Photos/Galleryలో సేవ్ చేయండి, తర్వాత Instagram → + → Select multiple' }),
          ];
    steps.push(
      pick(lang, { hi: 'कैप्शन और हैशटैग कॉपी हो चुके हैं — कैप्शन में लंबा दबाकर पेस्ट करें', en: 'Caption + hashtags are copied — long-press the caption and paste', gu: 'કૅપ્શન અને હૅશટૅગ કૉપી થઈ ગયા છે — પેસ્ટ કરો', kn: 'ಶೀರ್ಷಿಕೆ ಮತ್ತು ಹ್ಯಾಶ್‌ಟ್ಯಾಗ್ ಕಾಪಿ ಆಗಿದೆ — ಪೇಸ್ಟ್ ಮಾಡಿ', mr: 'कॅप्शन आणि हॅशटॅग कॉपी झाले आहेत — पेस्ट करा', te: 'క్యాప్షన్, హ్యాష్‌ట్యాగ్‌లు కాపీ అయ్యాయి — పేస్ట్ చేయండి' })
    );
    body = (
      <View style={styles.ready}>
        <Text style={{ fontFamily: titleFont, fontSize: 17, color: colors.ink, textAlign: 'center' }}>
          {pick(lang, { hi: `${n} पृष्ठ तैयार`, en: `${n} pages ready`, gu: `${n} પૃષ્ઠ તૈયાર`, kn: `${n} ಪುಟಗಳು ಸಿದ್ಧ`, mr: `${n} पृष्ठे तयार`, te: `${n} పేజీలు సిద్ధం` })}
        </Text>
        {steps.map((step, i) => (
          <View key={i} style={styles.step}>
            <Text style={[styles.stepNo, { color: colors.saffronDeep, backgroundColor: colors.saffronTint }]}>{i + 1}</Text>
            <Text style={[subLabel, { color: colors.inkSoft, flex: 1, fontSize: 13, lineHeight: 20 }]}>{step}</Text>
          </View>
        ))}
        <Pressable
          onPress={multi.onContinueCarousel}
          accessibilityRole="button"
          accessibilityLabel="Continue to Instagram"
          style={({ pressed }) => [
            styles.primary,
            { backgroundColor: colors.saffron, borderRadius: radii.md },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={{ fontFamily: titleFont, fontSize: 15, color: colors.onPrimary }}>
            {pick(lang, { hi: 'आगे बढ़ें', en: 'Continue', gu: 'આગળ વધો', kn: 'ಮುಂದುವರಿಸಿ', mr: 'सुरू ठेवा', te: 'కొనసాగించండి' })}
          </Text>
        </Pressable>
      </View>
    );
  } else {
    const allSub = !multi?.multiShareAvailable
      ? pick(lang, { hi: 'ऐप के नए अपडेट में उपलब्ध', en: 'Needs the latest app update', gu: 'ઍપના નવા અપડેટમાં', kn: 'ಹೊಸ ಆ್ಯಪ್ ಅಪ್‌ಡೇಟ್‌ನಲ್ಲಿ', mr: 'ॲपच्या नवीन अपडेटमध्ये', te: 'కొత్త యాప్ అప్‌డేట్‌లో' })
      : null;
    body = (
      <>
        {multi ? (
          <>
            <Text style={[subLabel, { color: colors.inkMuted, textAlign: 'center', marginBottom: spacing.md }]}>
              {pick(lang, {
                hi: 'एक कार्ड में नहीं समाता — कार्ड्स की शृंखला बनी',
                en: 'Too long for one card — split into a series',
                gu: 'એક કાર્ડમાં સમાતું નથી — કાર્ડની શ્રેણી બની',
                kn: 'ಒಂದು ಕಾರ್ಡ್‌ಗೆ ಉದ್ದ — ಕಾರ್ಡ್‌ಗಳ ಸರಣಿ',
                mr: 'एका कार्डमध्ये मावत नाही — कार्डांची मालिका',
                te: 'ఒక కార్డ్‌లో పట్టదు — కార్డ్‌ల శ్రేణి',
              })}
            </Text>
            <SharePagesStrip
              lang={lang}
              pageCount={multi.pageCount}
              selected={multi.selected}
              highlighted={multi.highlighted}
              renderPage={multi.renderPage}
        cardSize={cardSize}
              onHighlight={multi.onHighlight}
              onToggle={multi.onToggle}
              onPreview={() => multi.onView('preview')}
              scopes={multi.scopes}
              scopeIndex={multi.scopeIndex}
              onScope={multi.onScope}
              disabled={busy}
            />
            <Text style={eyebrow}>
              {pick(lang, { hi: `सभी चुने पृष्ठ · ${selectedCount}`, en: `ALL SELECTED PAGES · ${selectedCount}`, gu: `બધાં પસંદ પૃષ્ઠ · ${selectedCount}`, kn: `ಆಯ್ಕೆಯ ಎಲ್ಲ ಪುಟಗಳು · ${selectedCount}`, mr: `सर्व निवडलेली पृष्ठे · ${selectedCount}`, te: `ఎంచుకున్న అన్ని పేజీలు · ${selectedCount}` })}
            </Text>
            <TargetRow
              lang={lang}
              icon="share"
              title={pick(lang, { hi: 'सभी पृष्ठ साझा करें', en: 'Share all pages', gu: 'બધાં પૃષ્ઠ શેર કરો', kn: 'ಎಲ್ಲ ಪುಟ ಹಂಚಿಕೊಳ್ಳಿ', mr: 'सर्व पृष्ठे शेअर करा', te: 'అన్ని పేజీలు షేర్ చేయండి' })}
              sub={allSub ?? pick(lang, { hi: 'WhatsApp एल्बम, संदेश, Photos में सहेजें', en: 'WhatsApp album, Messages, Save to Photos', gu: 'WhatsApp આલ્બમ, સંદેશ, Photos', kn: 'WhatsApp ಆಲ್ಬಮ್, ಸಂದೇಶ, Photos', mr: 'WhatsApp अल्बम, संदेश, Photos', te: 'WhatsApp ఆల్బమ్, సందేశాలు, Photos' })}
              chips={[String(selectedCount)]}
              hotChip
              onPress={multi.onShareAll}
              disabled={allDisabled}
              accessibilityLabel="Share all pages"
            />
            <TargetRow
              lang={lang}
              icon="instagram"
              title={pick(lang, { hi: 'Instagram कैरोसेल', en: 'Instagram carousel', gu: 'Instagram કૅરોસેલ', kn: 'Instagram ಕ್ಯಾರೋಸೆಲ್', mr: 'Instagram कॅरोसेल', te: 'Instagram కరోసెల్' })}
              sub={allSub ?? pick(lang, { hi: 'सभी पृष्ठ एक पोस्ट में — कैप्शन कॉपी होगा', en: 'All pages as one post — caption is copied', gu: 'બધાં પૃષ્ઠ એક પોસ્ટમાં', kn: 'ಎಲ್ಲ ಪುಟಗಳು ಒಂದು ಪೋಸ್ಟ್‌ನಲ್ಲಿ', mr: 'सर्व पृष्ठे एका पोस्टमध्ये', te: 'అన్ని పేజీలు ఒకే పోస్ట్‌లో' })}
              chips={[String(selectedCount)]}
              hotChip
              onPress={multi.onInstagramCarousel}
              disabled={allDisabled}
              divider={!!textRow || !!copyRow}
              accessibilityLabel="Share as Instagram carousel"
              accessibilityHint="Renders every selected page, copies the caption, then opens the share sheet"
            />
            {textRow}
            {copyRow}
            <Text style={eyebrow}>
              {pick(lang, { hi: `केवल यह पृष्ठ · ${multi.highlighted + 1}`, en: `JUST THIS PAGE · ${multi.highlighted + 1}`, gu: `માત્ર આ પૃષ્ઠ · ${multi.highlighted + 1}`, kn: `ಈ ಪುಟ ಮಾತ್ರ · ${multi.highlighted + 1}`, mr: `फक्त हे पृष्ठ · ${multi.highlighted + 1}`, te: `ఈ పేజీ మాత్రమే · ${multi.highlighted + 1}` })}
            </Text>
          </>
        ) : null}

        <TargetRow
          lang={lang}
          icon="share"
          title={pick(lang, { hi: 'शेयर करें', en: 'Share', gu: 'શેર કરો', kn: 'ಹಂಚಿಕೊಳ್ಳಿ', mr: 'शेअर करा', te: 'షేర్ చేయండి' })}
          sub={pick(lang, { hi: 'WhatsApp, संदेश या कहीं भी', en: 'WhatsApp, Messages, anywhere', gu: 'WhatsApp, સંદેશ કે ગમે ત્યાં', kn: 'WhatsApp, ಸಂದೇಶ ಅಥವಾ ಎಲ್ಲಿಯಾದರೂ', mr: 'WhatsApp, संदेश किंवा कुठेही', te: 'WhatsApp, సందేశాలు లేదా ఎక్కడైనా' })}
          chips={pageChip}
          onPress={onShareSystem}
          disabled={busy}
          accessibilityLabel="Share to other apps"
        />
        {cardLayout === 'picture' ? null : (
          <TargetRow
            lang={lang}
            icon="instagram"
            title={pick(lang, { hi: 'Instagram पोस्ट', en: 'Instagram post', gu: 'Instagram પોસ્ટ', kn: 'Instagram ಪೋಸ್ಟ್', mr: 'Instagram पोस्ट', te: 'Instagram పోస్ట్' })}
            sub={wholeCard
              ? pick(lang, { hi: 'पूरा कार्ड 4:5 फ़्रेम में — कुछ नहीं कटेगा', en: 'The whole card in a 4:5 frame — nothing cropped', gu: 'આખું કાર્ડ 4:5 ફ્રેમમાં — કશું કપાશે નહીં', kn: 'ಇಡೀ ಕಾರ್ಡ್ 4:5 ಚೌಕಟ್ಟಿನಲ್ಲಿ — ಏನೂ ಕತ್ತರಿಸುವುದಿಲ್ಲ', mr: 'संपूर्ण कार्ड 4:5 फ्रेममध्ये — काहीही कापले जाणार नाही', te: 'మొత్తం కార్డ్ 4:5 ఫ్రేమ్‌లో — ఏదీ కత్తిరించబడదు' })
              : fullVerseImage ? pick(lang, { hi: 'पूरा श्लोक और अर्थ एक चित्र में', en: 'Complete verse and meaning in one image', gu: 'સંપૂર્ણ શ્લોક અને અર્થ એક ચિત્રમાં', kn: 'ಸಂಪೂರ್ಣ ಶ್ಲೋಕ ಮತ್ತು ಅರ್ಥ ಒಂದೇ ಚಿತ್ರದಲ್ಲಿ', mr: 'संपूर्ण श्लोक आणि अर्थ एका चित्रात', te: 'పూర్తి శ్లోకం మరియు అర్థం ఒకే చిత్రంలో' }) : pick(lang, { hi: 'फ़ीड के लिए 4:5 कार्ड', en: '4:5 card — for the feed', gu: 'ફીડ માટે 4:5 કાર્ડ', kn: 'ಫೀಡ್‌ಗಾಗಿ 4:5 ಕಾರ್ಡ್', mr: 'फीडसाठी 4:5 कार्ड', te: 'ఫీడ్ కోసం 4:5 కార్డ్' })}
            chips={wholeImage ? pageChip : [...pageChip, '4:5']}
            onPress={onShareInstagramPost}
            disabled={busy}
            accessibilityLabel="Share on Instagram"
            accessibilityHint={wholeCard ? 'The whole card in a 4 by 5 frame. Copies the caption and hashtags, then opens the share sheet' : fullVerseImage ? 'Complete verse image. Copies the caption and hashtags, then opens the share sheet' : 'Instagram post, 4 by 5. Copies the caption and hashtags, then opens the share sheet'}
          />
        )}
        <TargetRow
          lang={lang}
          icon="instagram"
          title={pick(lang, { hi: 'Instagram स्टोरी / रील', en: 'Instagram story / reel', gu: 'Instagram સ્ટોરી / રીલ', kn: 'Instagram ಸ್ಟೋರಿ / ರೀಲ್', mr: 'Instagram स्टोरी / रील', te: 'Instagram స్టోరీ / రీల్' })}
          sub={wholeCard
            ? pick(lang, { hi: 'स्टोरी फ्रेम में पूरा कार्ड', en: 'Story frame with the whole card', gu: 'સ્ટોરી ફ્રેમમાં આખું કાર્ડ', kn: 'ಸ್ಟೋರಿ ಚೌಕಟ್ಟಿನಲ್ಲಿ ಇಡೀ ಕಾರ್ಡ್', mr: 'स्टोरी फ्रेममध्ये संपूर्ण कार्ड', te: 'స్టోరీ ఫ్రేమ్‌లో మొత్తం కార్డ్' })
            : fullVerseImage
            ? pick(lang, { hi: 'स्टोरी फ्रेम में पूरा श्लोक और अर्थ', en: 'Story frame with the complete verse and meaning', gu: 'સ્ટોરી ફ્રેમમાં સંપૂર્ણ શ્લોક અને અર્થ', kn: 'ಸ್ಟೋರಿ ಚೌಕಟ್ಟಿನಲ್ಲಿ ಸಂಪೂರ್ಣ ಶ್ಲೋಕ ಮತ್ತು ಅರ್ಥ', mr: 'स्टोरी फ्रेममध्ये संपूर्ण श्लोक आणि अर्थ', te: 'స్టోరీ ఫ్రేమ్‌లో పూర్తి శ్లోకం మరియు అర్థం' })
            : pick(lang, { hi: 'पूरी स्क्रीन 9:16 — कुछ भी नहीं कटेगा', en: 'Full screen 9:16 — nothing gets cropped', gu: 'આખી સ્ક્રીન 9:16 — કશું કપાશે નહીં', kn: 'ಪೂರ್ಣ ಪರದೆ 9:16 — ಏನೂ ಕತ್ತರಿಸುವುದಿಲ್ಲ', mr: 'पूर्ण स्क्रीन 9:16 — काहीही कापले जाणार नाही', te: 'పూర్తి స్క్రీన్ 9:16 — ఏదీ కత్తిరించబడదు' })}
          chips={wholeImage ? pageChip : [...pageChip, '9:16']}
          onPress={onShareInstagramStory}
          disabled={busy}
          divider={!multi && (!!textRow || !!copyRow)}
          accessibilityLabel="Share as Instagram story or reel"
          accessibilityHint={wholeCard ? 'The whole card in a story frame. Copies the caption and hashtags, then opens the share sheet' : fullVerseImage ? 'Complete verse image in a story frame. Copies the caption and hashtags, then opens the share sheet' : 'Full screen 9 by 16, nothing cropped. Copies the caption and hashtags, then opens the share sheet'}
        />
        {multi ? null : textRow}
        {multi ? null : copyRow}

        {wholeCard ? (
          <Text style={[subLabel, styles.copyNote, { color: colors.inkMuted }]}>
            {pick(lang, {
              hi: 'WhatsApp पर पूरा कार्ड एक चित्र में जाएगा, साथ में ऐप का लिंक।',
              en: 'WhatsApp gets the whole card as one image, with the app link.',
              gu: 'WhatsApp પર આખું કાર્ડ એક ચિત્રમાં જશે, સાથે ઍપની લિંક.',
              kn: 'WhatsApp ಗೆ ಇಡೀ ಕಾರ್ಡ್ ಒಂದೇ ಚಿತ್ರವಾಗಿ, ಆ್ಯಪ್ ಲಿಂಕ್ ಜೊತೆ ಹೋಗುತ್ತದೆ.',
              mr: 'WhatsApp वर संपूर्ण कार्ड एका चित्रात जाईल, सोबत ॲपची लिंक.',
              te: 'WhatsAppకి మొత్తం కార్డ్ ఒకే చిత్రంగా, యాప్ లింక్‌తో పాటు వెళ్తుంది.',
            })}
          </Text>
        ) : fullVerseImage ? (
          <Text style={[subLabel, styles.copyNote, { color: colors.inkMuted }]}>
            {pick(lang, {
              hi: 'लंबे श्लोक एक ऊँचे चित्र में आएँगे। Instagram में चित्र का फ्रेम समायोजित करना पड़ सकता है।',
              en: 'Long verses use one taller image. You may need to adjust its framing in Instagram.',
              gu: 'લાંબા શ્લોક એક ઊંચા ચિત્રમાં આવશે. Instagram માં ચિત્રની ફ્રેમ ગોઠવવી પડી શકે છે.',
              kn: 'ಉದ್ದವಾದ ಶ್ಲೋಕಗಳು ಒಂದೇ ಎತ್ತರದ ಚಿತ್ರದಲ್ಲಿ ಬರುತ್ತವೆ. Instagram ನಲ್ಲಿ ಚಿತ್ರದ ಚೌಕಟ್ಟನ್ನು ಹೊಂದಿಸಬೇಕಾಗಬಹುದು.',
              mr: 'लांब श्लोक एका उंच चित्रात येतील. Instagram मध्ये चित्राची फ्रेम जुळवावी लागू शकते.',
              te: 'పొడవైన శ్లోకాలు ఒకే ఎత్తైన చిత్రంలో వస్తాయి. Instagramలో చిత్రం ఫ్రేమ్‌ను సర్దుబాటు చేయాల్సి రావచ్చు.',
            })}
          </Text>
        ) : null}

        <Text style={[subLabel, styles.copyNote, { color: colors.inkMuted }]}>
          {pick(lang, {
            hi: 'दोनों में कैप्शन और हैशटैग कॉपी हो जाएँगे — Instagram में पेस्ट कर दें',
            en: 'Either way the caption + hashtags are copied — just paste in Instagram',
            gu: 'બંનેમાં કૅપ્શન અને હૅશટૅગ કૉપી થશે — Instagram માં પેસ્ટ કરો',
            kn: 'ಎರಡರಲ್ಲೂ ಶೀರ್ಷಿಕೆ ಮತ್ತು ಹ್ಯಾಶ್‌ಟ್ಯಾಗ್ ಕಾಪಿ ಆಗುತ್ತವೆ — Instagram ನಲ್ಲಿ ಪೇಸ್ಟ್ ಮಾಡಿ',
            mr: 'दोन्हीमध्ये कॅप्शन आणि हॅशटॅग कॉपी होतील — Instagram मध्ये पेस्ट करा',
            te: 'రెండింటిలోనూ క్యాప్షన్, హ్యాష్‌ట్యాగ్‌లు కాపీ అవుతాయి — Instagramలో పేస్ట్ చేయండి',
          })}
        </Text>

        <View
          style={[
            styles.preview,
            {
              backgroundColor: colors.parchmentSoft,
              borderColor: colors.divider,
              borderRadius: radii.md,
              marginTop: spacing.sm,
            },
          ]}
        >
          <Text style={[indicSafeTag(lang, 1.6), { fontSize: 10, color: colors.inkMuted, marginBottom: 6 }]}>
            {pick(lang, { hi: 'हैशटैग', en: 'HASHTAGS', gu: 'હૅશટૅગ', kn: 'ಹ್ಯಾಶ್‌ಟ್ಯಾಗ್', mr: 'हॅशटॅग', te: 'హ్యాష్‌ట్యాగ్‌లు' })}
          </Text>
          <ScrollView style={styles.previewScroll} nestedScrollEnabled>
            <Text
              accessibilityLabel={`Hashtags: ${hashtagPreview}`}
              style={{ fontSize: 12, lineHeight: 18, color: colors.saffronDeep }}
            >
              {hashtagPreview}
            </Text>
          </ScrollView>
        </View>
      </>
    );
  }

  const showCancel = !multi || multi.view === 'targets' || multi.view === 'carouselReady';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={cardStyle && stylePicked ? backToStyles : onClose}>
      {/* Card settings can hold text fields (co-branding): keep them above the iOS keyboard. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
      <Pressable
        accessible={false}
        style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}
        onPress={multi?.view === 'progress' ? undefined : onClose}
      >
        <Pressable
          accessible={false}
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            { backgroundColor: colors.parchmentHighlight, paddingHorizontal: spacing.xxl },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.divider }]} />
          {multi?.view === 'preview' ? null : heading}
          {/* Always scrollable: the language chips and text row make even the verse
              sheet taller than a small phone's 92 %. */}
          <ScrollView key={choosingStyle ? 'styles' : 'targets'} style={styles.body} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {!choosingStyle && (!multi || multi.view === 'targets') ? langChips : null}
            {choosingStyle ? <>
              <Text style={[subLabel, { color: colors.inkMuted, textAlign: 'center' }]}>{pick(lang, { hi: 'दो रूप, वही श्लोक और पूरा अर्थ।', en: 'Two styles. The same complete verse and meaning.', gu: 'બે શૈલી, એ જ સંપૂર્ણ શ્લોક અને અર્થ.', kn: 'ಎರಡು ಶೈಲಿಗಳು. ಅದೇ ಸಂಪೂರ್ಣ ಶ್ಲೋಕ ಮತ್ತು ಅರ್ಥ.', mr: 'दोन रूपे, तोच संपूर्ण श्लोक आणि अर्थ.', te: 'రెండు శైలులు. అదే పూర్తి శ్లోకం మరియు అర్థం.' })}</Text>
              {styleChoices}
              <Text style={[subLabel, { color: colors.inkMuted, textAlign: 'center' }]}>{pick(lang, { hi: 'कार्ड चुनते ही साझा करने के विकल्प खुलेंगे।', en: 'Tap a card to open sharing options.', gu: 'શેર કરવાના વિકલ્પો માટે કાર્ડ પસંદ કરો.', kn: 'ಹಂಚಿಕೆ ಆಯ್ಕೆಗಳಿಗೆ ಕಾರ್ಡ್ ಆರಿಸಿ.', mr: 'कार्ड निवडताच शेअर करण्याचे पर्याय उघडतील.', te: 'షేరింగ్ ఎంపికల కోసం కార్డ్‌ను తాకండి.' })}</Text>
            </> : cardStyle ? <Pressable onPress={backToStyles} disabled={busy} accessibilityRole="button" accessibilityLabel="Change card style" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ fontFamily: titleFont, color: colors.saffronDeep }}>{pick(lang, { hi: '← कार्ड बदलें', en: '← Change card', gu: '← કાર્ડ બદલો', kn: '← ಕಾರ್ಡ್ ಬದಲಿಸಿ', mr: '← कार्ड बदला', te: '← కార్డ్ మార్చండి' })}</Text>
            </Pressable> : null}
            {!choosingStyle && !multi && singleCardPreview ? <View style={{ alignItems: 'center', marginVertical: 12, flexDirection: cardStyle ? 'row' : 'column', gap: 16 }}>
              {cardStyle && renderStylePreview ? <>
                {renderStylePreview(cardStyle, 64)}
                <Text style={{ flex: 1, fontFamily: titleFont, fontSize: 16, color: colors.ink }}>{cardStyle === 'current'
                  ? pick(lang, { hi: 'मौजूदा कार्ड', en: 'Current card', gu: 'હાલનું કાર્ડ', kn: 'ಪ್ರಸ್ತುತ ಕಾರ್ಡ್', mr: 'सध्याचे कार्ड', te: 'ప్రస్తుత కార్డ్' })
                  : pick(lang, { hi: 'दैनिक भक्ति कार्ड', en: 'Daily Bhakti card', gu: 'દૈનિક ભક્તિ કાર્ડ', kn: 'ದೈನಂದಿನ ಭಕ್ತಿ ಕಾರ್ಡ್', mr: 'दैनिक भक्ती कार्ड', te: 'దైనిక భక్తి కార్డ్' })}</Text>
              </> : singleCardPreview}
            </View> : null}
            {!multi && note ? (
              <Text testID="share-sheet-note" style={[subLabel, { color: colors.inkMuted, textAlign: 'center', marginBottom: spacing.sm }]}>✓ {note}</Text>
            ) : null}
            {!multi && controls ? <View testID="share-sheet-controls" style={{ marginBottom: spacing.md }}>{controls}</View> : null}
            {!choosingStyle ? body : null}
          </ScrollView>
          {showCancel ? (
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.7 }]}
            >
              <Text style={[eyebrowTextStyle(lang, 13), { color: colors.inkMuted }]}>
                {pick(lang, { hi: 'रद्द करें', en: 'Cancel', gu: 'રદ કરો', kn: 'ರದ್ದುಮಾಡಿ', mr: 'रद्द करा', te: 'రద్దు చేయండి' })}
              </Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 10, paddingBottom: 28, maxHeight: '92%' },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  body: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 14, minHeight: 44 },
  rowText: { flex: 1, gap: 2 },
  // Aspect chip on the two Instagram rows — the size difference IS the choice,
  // so it is stated numerically as well as in the sub-label.
  ratio: {
    fontSize: 10,
    letterSpacing: 0.6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  copyNote: { marginTop: 10 },
  preview: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  previewScroll: { maxHeight: 76 },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  center: { alignItems: 'center', gap: 14, paddingVertical: 28 },
  bar: { alignSelf: 'stretch', height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%' },
  ready: { gap: 12, paddingVertical: 8 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNo: { width: 22, height: 22, borderRadius: 11, textAlign: 'center', lineHeight: 22, fontSize: 11, fontWeight: '600', overflow: 'hidden' },
  primary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  langWrap: { alignItems: 'center', gap: 8, marginBottom: 12 },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  langChip: { borderWidth: 1, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
});
