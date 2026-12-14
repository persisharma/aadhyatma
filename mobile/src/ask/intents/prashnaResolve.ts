/**
 * prashna.purpose — the resolver body, loaded by `intents/index.ts` through a
 * require() thunk so the composer's dependency tree stays off Home's static
 * launch graph (launchGraph budget test). Everything here is pure: the chart is
 * computed from the birth INPUT the UI put in `ctx.kundali` (RULEBOOK §25.4/§25.7).
 */
import { basisLabelEn, basisLabelHi } from '@/panchang/kundaliBasis';
import { computeKundali, type KundaliChart, type KundaliInput } from '@/panchang/kundali';
import { buildPrashnaReading } from '@/panchang/prashnaGuidance';
import { getPurpose, isPurposeId } from '@/panchang/prashnaPurposes';
import { formatIstDateEn, formatIstDateHi, formatIstDateMr } from '@/panchang/reportFormat';
import { fold } from '../fold';
import type { AskAction, AskAnswer, AskContext, Localized, ResolvedSlots } from '../types';
import { isDevanagariLang } from '@/utils/localize';

const L = (hi: string, en: string, mr?: string): Localized => (mr ? { hi, en, mr } : { hi, en });

/** One-entry chart memo keyed on the birth input — the same person asks many
 * questions in a session; no wall clock, no storage. */
let chartMemo: { key: string; chart: KundaliChart } | null = null;
function chartFor(input: KundaliInput): KundaliChart {
  const key = `${input.date.getTime()}|${input.latitude}|${input.longitude}|${input.elevation ?? ''}`;
  if (chartMemo?.key !== key) chartMemo = { key, chart: computeKundali(input) };
  return chartMemo.chart;
}

function questionChoice(purposeId: string, question?: string): string | undefined {
  if (!question) return undefined;
  const key = fold(question);
  if (purposeId === 'naukri') {
    if (/(?:badal|badlu|badle|switch|chang|resign|quit|chhod|chod)/.test(key)) return 'job-switch';
    if (/(?:phirst|first|pehli|pahli|pehla|pahla)/.test(key)) return 'job-first';
    if (/(?:promot|padonati|padonnati|grow|growth|taraki|tarki)/.test(key)) return 'job-growth';
  }
  if (purposeId === 'vyapar') {
    if (/(?:partner|sajhedar|sajhidar|partnership)/.test(key)) return 'business-partner';
    if (/(?:start|begin|launch|shuru|naya|new)/.test(key)) return 'business-start';
  }
  if (purposeId === 'vidya') {
    if (/(?:course|subject|vishay|visay)/.test(key)) return 'study-course';
    if (/(?:exam|pariksha|test)/.test(key)) return 'study-exam';
  }
  return undefined;
}

export function resolvePrashna(intentId: string, ctx: AskContext, slots: ResolvedSlots, question?: string): AskAnswer | null {
  const id = slots.purpose!.id;
  if (!isPurposeId(id)) return null;
  // Abstain without a saved chart (§25.4) — the did-you-mean path then offers
  // the example question, and the Kundali door is one tap away.
  const saved = ctx.kundali;
  if (!saved) return null;
  const purpose = getPurpose(id);
  // Skip future ingress scanning; retain today's transits for screen parity.
  const questionId = questionChoice(id, question);
  const { analysis: answer, guidance, phase } = buildPrashnaReading(chartFor(saved.input), id, ctx.now, { gocharScanDays: 0, questionId });
  const open: AskAction = { label: L('पूरा उत्तर', 'Full answer', 'संपूर्ण उत्तर'), target: { tab: 'panchang', screen: 'Prashna', params: { purposeId: id, ...(questionId ? { questionId } : {}) } } };
  const who = saved.name ? L(`${saved.name} की कुंडली से`, `From ${saved.name}’s chart`, `${saved.name} यांच्या कुंडलीवरून`) : L('आपकी कुंडली से', 'From your chart', 'तुमच्या कुंडलीवरून');
  if (answer.gated) {
    return {
      intentId,
      family: 'jyotish',
      tag: L(`प्रश्न · ${purpose.nameHi}`, `Prashna · ${purpose.nameEn}`),
      headline: L(answer.gateReasonHi!, answer.gateReasonEn!),
      sub: who,
      lines: [],
      working: [],
      actions: [open],
      confidence: 'exact',
    };
  }
  if (phase) return {
    intentId, family: 'jyotish', tag: L(`प्रश्न · ${purpose.nameHi}`, `Prashna · ${purpose.nameEn}`),
    headline: phase.decision?.headline ?? phase.title, sub: who,
    lines: phase.decision ? [
      { label: L('पक्ष में', 'In favour', 'अनुकूल बाजू'), value: phase.decision.inFavour[0]
        ? L(`${phase.decision.inFavour[0].text.hi} ${phase.decision.inFavour[0].reference.hi}`, `${phase.decision.inFavour[0].text.en} ${phase.decision.inFavour[0].reference.en}`)
        : L('जाँचे गए संकेतों में स्पष्ट सहारा नहीं।', 'No clear support in the checked factors.', 'तपासलेल्या संकेतांमध्ये स्पष्ट आधार नाही.') },
      { label: L('सावधानी का कारण', 'Reasons to pause', 'सावधगिरीचे कारण'), value: phase.decision.against[0]
        ? L(`${phase.decision.against[0].text.hi} ${phase.decision.against[0].reference.hi}`, `${phase.decision.against[0].text.en} ${phase.decision.against[0].reference.en}`)
        : L('जाँचे गए संकेतों में अलग से विरोधी संकेत नहीं।', 'No separate opposing signal in the checked factors.', 'तपासलेल्या संकेतांमध्ये वेगळा विरोधी संकेत नाही.') },
      { label: L('अब क्या करें', 'What to do now', 'आता काय करावे'), value: phase.decision.nextStep },
      ...(phase.currentPeriod ? [{ label: L('चल रही अवधि', 'Running period', 'चालू कालावधी'), value: L(`${phase.currentPeriod.label.hi} · ${formatIstDateHi(new Date(phase.currentPeriod.end))} तक`, `${phase.currentPeriod.label.en} · until ${formatIstDateEn(new Date(phase.currentPeriod.end))}`, `${phase.currentPeriod.label.hi} · ${formatIstDateMr(new Date(phase.currentPeriod.end))} पर्यंत`) }] : []),
    ] : [
      { label: L('अभी का समय', 'Current phase', 'सध्याचा काळ'), value: phase.summary },
      { label: L('इस समय दिशा', 'Direction now', 'सध्याची दिशा'), value: phase.directions[0].text },
      ...(phase.currentPeriod ? [{ label: L('चल रही अवधि', 'Running period', 'चालू कालावधी'), value: L(`${phase.currentPeriod.label.hi} · ${formatIstDateHi(new Date(phase.currentPeriod.end))} तक`, `${phase.currentPeriod.label.en} · until ${formatIstDateEn(new Date(phase.currentPeriod.end))}`, `${phase.currentPeriod.label.hi} · ${formatIstDateMr(new Date(phase.currentPeriod.end))} पर्यंत`) }] : []),
    ],
    working: phase.signals.map(s => isDevanagariLang(ctx.lang)
      ? `${s.title.hi}: ${s.basis.map(basisLabelHi).join(' → ')}`
      : `${s.title.en}: ${s.basis.map(basisLabelEn).join(' → ')}`),
    basis: phase.signals.map(s => L(`${s.title.hi}: ${s.basis.map(basisLabelHi).join(' → ')}`, `${s.title.en}: ${s.basis.map(basisLabelEn).join(' → ')}`)),
    actions: [open, ...(['vyapar', 'yatra', 'vivah'].includes(id) ? [{ label: L('मुहूर्त', 'Muhurat'), target: { tab: 'panchang', screen: 'MuhuratFinder' } } as AskAction] : [])], confidence: 'exact',
  };
  const first = answer.windows.find((w) => w.id === guidance!.timing.windowIds[0]);
  return {
    intentId,
    family: 'jyotish',
    tag: L(`प्रश्न · ${purpose.nameHi}`, `Prashna · ${purpose.nameEn}`),
    headline: L(guidance!.title.hi, guidance!.title.en),
    sub: who,
    lines: [
      { label: L('अर्थ', 'Meaning'), value: L(guidance!.summary.hi, guidance!.summary.en) },
      { label: L('अगला कदम', 'Next step', 'पुढची पायरी'), value: L(guidance!.actions[0].text.hi, guidance!.actions[0].text.en) },
      ...(first && guidance!.timing.status === 'relevant' ? [{ label: L('अवधि', 'Window', 'कालावधी'), value: L(`${first.labelHi} · अनुकूलता की पुष्टि नहीं`, `${first.labelEn} · relevance, not confirmed favourability`, `${first.labelHi} · अनुकूलतेची पुष्टी नाही`) }] : []),
    ],
    // The आधार chain of the leading factors IS the working (§25.6 / §14.3.1).
    working: answer.chains.slice(0, 2).map(chain => isDevanagariLang(ctx.lang)
      ? `${chain.labelHi}: ${chain.basis.map(basisLabelHi).join(' → ')}`
      : `${chain.labelEn}: ${chain.basis.map(basisLabelEn).join(' → ')}`),
    basis: answer.chains.slice(0, 2).map(chain => L(`${chain.labelHi}: ${chain.basis.map(basisLabelHi).join(' → ')}`, `${chain.labelEn}: ${chain.basis.map(basisLabelEn).join(' → ')}`)),
    actions: [
      open,
      ...(['vyapar', 'yatra', 'vivah'].includes(id) ? [{ label: L('मुहूर्त', 'Muhurat'), target: { tab: 'panchang', screen: 'MuhuratFinder' } } as AskAction] : []),
    ],
    confidence: 'exact',
  };
}
