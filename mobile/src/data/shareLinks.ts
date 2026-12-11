/**
 * Public app-store URLs and caption builder for the share-verse feature (PRD-05).
 *
 * Bundle-only: no runtime fetch — the links and templates are baked into the JS bundle.
 * Update the store URLs here when the iOS / Play Store listings are finalised.
 */

import type { Lang } from '@/data/gita/language';
import { contentByLang, pick, type LocalizedStrings } from '@/utils/localize';
import {
  buildVerseHashtags,
  formatHashtags,
  type TimelyContext,
} from '@/data/shareHashtags';

const IOS_APP_ID = '6766086529';

export const APP_STORE_URL = `https://apps.apple.com/app/id${IOS_APP_ID}`;
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.prashantsharma.vedansh';

export const SMART_LINK = 'https://vedansh.app/get';

/**
 * Public Instagram profile, opened from the More hub's "Follow on Instagram" row (§37).
 *
 * Canonical `https://` form on purpose — not the `instagram://user?username=…` scheme.
 * `Linking.canOpenURL` on a custom scheme needs `LSApplicationQueriesSchemes` (iOS) /
 * `android.queries` (Android) in `app.json`, i.e. a store rebuild; the https URL is
 * claimed by the installed Instagram app via universal/app links anyway, and degrades
 * to the browser when it isn't installed — so this ships over OTA.
 */
export const INSTAGRAM_HANDLE = 'vedansh.app';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}`;

export type ShareCaptionParams = {
  sectionNameHi: string;
  sectionNameEn: string;
  verseLabelHi: string;
  verseLabelEn: string;
  firstLineHi: string;
  firstLineEn: string;
  lang: Lang;
  /** Native authored prose labels; avoids re-scripting Gujarati/Kannada translations. */
  resolved?: { sectionName: string; verseLabel: string; firstLine: string };
};

const SHARE_CTA: LocalizedStrings = {
  hi: 'Vedansh ऐप पर पढ़ें:',
  en: 'Read on Vedansh:',
  gu: 'Vedansh ઍપ પર વાંચો:',
  kn: 'Vedansh ಆ್ಯಪ್‌ನಲ್ಲಿ ಓದಿ:',
  mr: 'Vedansh ॲपवर वाचा:',
  te: 'Vedansh యాప్‌లో చదవండి:',
};

/** "Follow on Instagram:" line that precedes the public profile URL (§37 / §39). */
const FOLLOW_IG_CTA: LocalizedStrings = {
  hi: 'Instagram पर फ़ॉलो करें:',
  en: 'Follow on Instagram:',
  gu: 'Instagram પર ફૉલો કરો:',
  kn: 'Instagram ನಲ್ಲಿ ಫಾಲೋ ಮಾಡಿ:',
  mr: 'Instagram वर फॉलो करा:',
  te: 'Instagramలో ఫాలో చేయండి:',
};

/** The localized "Follow on Instagram: <url>" line, shared by the verse + app-invite captions. */
function instagramLine(lang: Lang): string {
  return `${pick(lang, FOLLOW_IG_CTA)} ${INSTAGRAM_URL}`;
}

/** "Read on Vedansh: <link>" + the Instagram line — the tail of every text share (§39.8). */
export function shareLinkLines(lang: Lang): string[] {
  return [`${pick(lang, SHARE_CTA)} ${SMART_LINK}`, instagramLine(lang)];
}

/** Any plain-text share with the download + Instagram lines appended, so every share carries the referral. */
export function withShareLinks(text: string, lang: Lang): string {
  return [text, '', ...shareLinkLines(lang)].join('\n');
}

export function buildShareCaption(
  p: ShareCaptionParams,
  // The Instagram caption (buildInstagramCaption) omits the profile line — it already
  // carries the @handle, and a non-clickable instagram.com URL inside an IG post is noise.
  opts: { withInstagram?: boolean } = {}
): string {
  const { withInstagram = true } = opts;
  // Header + first line are content: gu/kn re-script the Devanagari (which is the
  // recitation text for the verse line too). hi/en outputs are byte-identical to before.
  const sectionName = p.resolved?.sectionName ?? contentByLang(p.lang, p.sectionNameHi, p.sectionNameEn);
  const verseLabel = p.resolved?.verseLabel ?? contentByLang(p.lang, p.verseLabelHi, p.verseLabelEn);
  const firstLine = p.resolved?.firstLine ?? contentByLang(p.lang, p.firstLineHi, p.firstLineEn);
  // A self-drawn card (§39.10) may carry no label or quoted line; drop them rather than print `· ` / `""`.
  const header = verseLabel ? `${sectionName} · ${verseLabel}` : sectionName;
  const lines = [header, ...(firstLine ? [`"${firstLine}"`] : []), '', `${pick(p.lang, SHARE_CTA)} ${SMART_LINK}`];
  if (withInstagram) lines.push(instagramLine(p.lang));
  return lines.join('\n');
}

/** "Follow" line that precedes the @handle in the Instagram caption. */
const IG_FOLLOW: LocalizedStrings = {
  hi: 'और भी पढ़ें',
  en: 'More verses daily',
  gu: 'વધુ વાંચો',
  kn: 'ಇನ್ನಷ್ಟು ಓದಿ',
  mr: 'आणखी वाचा',
  te: 'మరిన్ని చదవండి',
};

export type InstagramCaptionParams = ShareCaptionParams & {
  /** `LibraryEntry.id` of the text — the hashtag block is derived from it. */
  sourceId: string;
  /** Festival / vrat / vaar inputs for the share date; absent → a date-free block. */
  timely?: TimelyContext;
  /**
   * The work the hashtags name, when it differs from the caption header. Prose cards
   * (design.md §39.4) head the caption `व्रत कथा · छठ पूजा कथा …` but tag the katha
   * itself (`#ChhathPujaKatha`), not the shelf it sits on.
   */
  tagNameHi?: string;
  tagNameEn?: string;
};

/**
 * Instagram caption: the same verse caption WhatsApp gets, then the @handle, then a
 * hashtag block derived from *this* verse (`buildVerseHashtags`, `shareHashtags.ts`).
 *
 * The blank line before the tags is deliberate — Instagram collapses a caption after
 * the third line, so the reader sees the verse and the tags stay out of the preview.
 */
export function buildInstagramCaption(p: InstagramCaptionParams): string {
  const hashtags = formatHashtags(
    buildVerseHashtags({
      sourceId: p.sourceId,
      sectionNameHi: p.tagNameHi ?? p.sectionNameHi,
      sectionNameEn: p.tagNameEn ?? p.sectionNameEn,
      verseLabelEn: p.verseLabelEn,
      lang: p.lang,
      timely: p.timely,
    })
  );
  return [
    buildShareCaption(p, { withInstagram: false }),
    `${pick(p.lang, IG_FOLLOW)} @${INSTAGRAM_HANDLE}`,
    '',
    hashtags,
  ].join('\n');
}

// Multi-line feature-list invite (no emoji — §5 house style; plain • bullets).
// Each string ends with the download CTA + colon so buildAppShareMessage can
// append SMART_LINK on the same line. Name only features a fresh install can
// open today — no store-gated or draft surfaces (design.md §37).
const APP_SHARE_INVITE: LocalizedStrings = {
  hi: [
    'Vedansh — संपूर्ण भक्ति, एक ही ऐप में।',
    '• गीता, रामायण, सुंदरकांड, चालीसा, आरती व स्तोत्र',
    '• बच्चों के लिए चित्रों वाली भक्ति कथाएँ',
    '• व्रत कथा, पूजा विधि व तीर्थ परिचय',
    '• पंचांग — व्रत-त्योहार, मुहूर्त, कुंडली व राशिफल',
    '• जप माला व अलार्म, भजन ऑडियो, दैनिक श्लोक',
    '• नित्य साधना — अपनी दैनिक पूजा की दिनचर्या',
    '• जिज्ञासा — आज की तिथि, व्रत या मुहूर्त पूछें',
    'हिंदी · English · ગુજરાતી · ಕನ್ನಡ · मराठी · తెలుగు में पढ़ें।',
    'डाउनलोड करें:',
  ].join('\n'),
  en: [
    'Vedansh — complete bhakti in one app.',
    '• Gita, Ramayan, Sundarkand, Chalisa, Aarti & Stotra',
    '• Illustrated bhakti stories for kids',
    '• Vrat katha, puja vidhi & tirth (pilgrimage) guide',
    '• Panchang — vrat & festivals, muhurat, kundali, rashifal',
    '• Japa mala & alarms, bhajan audio, a daily verse',
    '• Nitya sadhana — your own daily puja routine',
    "• Ask Vedansh — today's tithi, vrat or muhurat",
    'Read in हिंदी · English · ગુજરાતી · ಕನ್ನಡ · मराठी · తెలుగు.',
    'Download:',
  ].join('\n'),
  gu: [
    'Vedansh — સંપૂર્ણ ભક્તિ, એક જ ઍપમાં.',
    '• ગીતા, રામાયણ, સુંદરકાંડ, ચાલીસા, આરતી અને સ્તોત્ર',
    '• બાળકો માટે ચિત્રોવાળી ભક્તિ કથાઓ',
    '• વ્રત કથા, પૂજા વિધિ અને તીર્થ પરિચય',
    '• પંચાંગ — વ્રત-તહેવાર, મુહૂર્ત, કુંડળી અને રાશિફળ',
    '• જપ માળા અને અલાર્મ, ભજન ઑડિયો, દૈનિક શ્લોક',
    '• નિત્ય સાધના — તમારી દૈનિક પૂજાની દિનચર્યા',
    '• જિજ્ઞાસા — આજની તિથિ, વ્રત કે મુહૂર્ત પૂછો',
    'હિંદી · English · ગુજરાતી · ಕನ್ನಡ · मराठी · తెలుగు માં વાંચો.',
    'ડાઉનલોડ કરો:',
  ].join('\n'),
  kn: [
    'Vedansh — ಸಂಪೂರ್ಣ ಭಕ್ತಿ, ಒಂದೇ ಆ್ಯಪ್‌ನಲ್ಲಿ.',
    '• ಗೀತಾ, ರಾಮಾಯಣ, ಸುಂದರಕಾಂಡ, ಚಾಲೀಸಾ, ಆರತಿ ಮತ್ತು ಸ್ತೋತ್ರ',
    '• ಮಕ್ಕಳಿಗಾಗಿ ಚಿತ್ರಗಳಿರುವ ಭಕ್ತಿ ಕಥೆಗಳು',
    '• ವ್ರತ ಕಥೆ, ಪೂಜಾ ವಿಧಿ ಮತ್ತು ತೀರ್ಥ ಪರಿಚಯ',
    '• ಪಂಚಾಂಗ — ವ್ರತ-ಹಬ್ಬ, ಮುಹೂರ್ತ, ಕುಂಡಲಿ ಮತ್ತು ರಾಶಿಫಲ',
    '• ಜಪ ಮಾಲಾ ಮತ್ತು ಅಲಾರಂ, ಭಜನ್ ಆಡಿಯೊ, ದೈನಿಕ ಶ್ಲೋಕ',
    '• ನಿತ್ಯ ಸಾಧನಾ — ನಿಮ್ಮ ದೈನಂದಿನ ಪೂಜಾ ದಿನಚರಿ',
    '• ಜಿಜ್ಞಾಸಾ — ಇಂದಿನ ತಿಥಿ, ವ್ರತ ಅಥವಾ ಮುಹೂರ್ತ ಕೇಳಿ',
    'ಹಿಂದಿ · English · ગુજરાતી · ಕನ್ನಡ · मराठी · తెలుగు ನಲ್ಲಿ ಓದಿ.',
    'ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ:',
  ].join('\n'),
  mr: [
    'Vedansh — संपूर्ण भक्ती, एकाच ॲपमध्ये.',
    '• गीता, रामायण, सुंदरकांड, चालीसा, आरती व स्तोत्र',
    '• मुलांसाठी चित्रांसह भक्ती कथा',
    '• व्रत कथा, पूजा विधी व तीर्थ परिचय',
    '• पंचांग — व्रत-सण, मुहूर्त, कुंडली व राशीभविष्य',
    '• जप माळ व अलार्म, भजन ऑडिओ, दैनिक श्लोक',
    '• नित्य साधना — तुमच्या दैनिक पूजेचा दिनक्रम',
    '• जिज्ञासा — आजची तिथी, व्रत किंवा मुहूर्त विचारा',
    'हिंदी · English · ગુજરાતી · ಕನ್ನಡ · मराठी · తెలుగు मध्ये वाचा.',
    'डाउनलोड करा:',
  ].join('\n'),
  te: [
    'Vedansh — సంపూర్ణ భక్తి, ఒకే యాప్‌లో.',
    '• గీత, రామాయణం, సుందరకాండ, చాలీసా, హారతి, స్తోత్రాలు',
    '• పిల్లల కోసం చిత్రాలతో భక్తి కథలు',
    '• వ్రత కథ, పూజా విధానం, తీర్థ పరిచయం',
    '• పంచాంగం — వ్రతాలు-పండుగలు, ముహూర్తం, కుండలి, రాశిఫలం',
    '• జప మాల, అలారాలు, భజన ఆడియో, రోజువారీ శ్లోకం',
    '• నిత్య సాధన — మీ రోజువారీ పూజా దినచర్య',
    '• జిజ్ఞాస — ఈరోజు తిథి, వ్రతం లేదా ముహూర్తం అడగండి',
    'హిందీ · English · ગુજરાતી · ಕನ್ನಡ · मराठी · తెలుగులో చదవండి.',
    'డౌన్‌లోడ్ చేయండి:',
  ].join('\n'),
};

/** Caption under a Suvichar card (design.md §82): the recipient's invite + tappable download link. */
const SUVICHAR_CTA: LocalizedStrings = {
  hi: 'आप भी ऐसे सुविचार भेजें — Vedansh ऐप:',
  en: 'Send cards like this too — get Vedansh:',
  gu: 'તમે પણ આવા સુવિચાર મોકલો — Vedansh ઍપ:',
  kn: 'ನೀವೂ ಇಂತಹ ಸುವಿಚಾರ ಕಳುಹಿಸಿ — Vedansh ಆ್ಯಪ್:',
  mr: 'तुम्हीही असे सुविचार पाठवा — Vedansh ॲप:',
  te: 'మీరూ ఇలాంటి సువిచారాలు పంపండి — Vedansh యాప్:',
};

/** One line, no Instagram URL: it rides as the WhatsApp image caption, so it stays short. */
export function buildSuvicharShareMessage(lang: Lang): string {
  return `${pick(lang, SUVICHAR_CTA)} ${SMART_LINK}`;
}

/** App-invite message — feature list + download link, no verse attached (shared from More). */
export function buildAppShareMessage(lang: Lang): string {
  return [`${pick(lang, APP_SHARE_INVITE)} ${SMART_LINK}`, instagramLine(lang)].join('\n');
}

/** Caption under the पूर्ण पंचांग card (design.md §33a): what the image is, then the download link. */
const PANCHANG_CTA: LocalizedStrings = {
  hi: 'रोज़ का पूरा पंचांग — Vedansh ऐप:',
  en: 'The full panchang every day — get Vedansh:',
  gu: 'રોજનું પૂરું પંચાંગ — Vedansh ઍપ:',
  kn: 'ಪ್ರತಿದಿನದ ಪೂರ್ಣ ಪಂಚಾಂಗ — Vedansh ಆ್ಯಪ್:',
  mr: 'रोजचे संपूर्ण पंचांग — Vedansh ॲप:',
  te: 'ప్రతిరోజూ పూర్తి పంచాంగం — Vedansh యాప్:',
};

/** Two lines, no Instagram URL — it rides as the WhatsApp image caption, like Suvichar's. */
export function buildPanchangShareMessage(lang: Lang, headline: string): string {
  return [headline, `${pick(lang, PANCHANG_CTA)} ${SMART_LINK}`].join('\n');
}
