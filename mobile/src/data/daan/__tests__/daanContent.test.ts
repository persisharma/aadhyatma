/**
 * दान-पुण्य registry invariants (PRD-26, RULEBOOK §27): shape and bilingual
 * completeness, the two-reference source threshold, draft invisibility,
 * rule-id referential integrity against the LIVE observance solver, the
 * exact-beats-suffix matching contract, directory hygiene (https, no UPI,
 * staleness), the gupt-daan structural guarantee, and the stance-guard copy
 * check (no score/streak/fear vocabulary anywhere in the feature's copy).
 */
import chapter17 from '../../gita/chapter-17.json';
import { OBSERVANCE_RULES } from '@/panchang/festivals';
import { getRuleById } from '@/panchang/vratCatalog';
import { getKathaContent } from '@/panchang/kathaContent';

import { DAAN_PRINCIPLE_ENTRIES, getDaanPrinciples } from '../principles';
import { DAAN_OCCASION_ENTRIES, getDaanOccasions } from '../occasions';
import { DAAN_VAAR_ENTRIES, DAAN_VAAR_SOURCE, getDaanVaarEntry } from '../vaar';
import { DAAN_KATHA_ENTRIES, getDaanKatha } from '../kathas';
import { DAAN_ORG_ENTRIES, getDaanOrgs, isOrgRowStale } from '../directory';
import { DAAN_CAUSES, causeForPurpose, getDaanCause } from '../causes';
import { purposes } from '@/data/purposes';
import { getDaanOccasionForRule } from '../index';
import {
  DAAN_CATEGORIES,
  buildLedgerCsv,
  isDaanLedgerEntry,
  sanitizeLedgerEntry,
  parseLedgerPayload,
  readLedgerPayload,
  type DaanLedgerEntry,
} from '../ledger';
import type { DaanSource } from '../types';

const nonEmpty = (s: string) => expect(s.trim().length).toBeGreaterThan(0);

function checkSource(source: DaanSource, status: 'draft' | 'verified' = 'verified') {
  // Verified rows carry ≥2 references (a draft is draft precisely because it
  // still lacks the second); every row carries ≥1 https URL, no duplicates.
  expect(source.referenceUrls.length).toBeGreaterThanOrEqual(status === 'verified' ? 2 : 1);
  expect(new Set(source.referenceUrls).size).toBe(source.referenceUrls.length);
  expect(source.referenceUrls.some((u) => u.startsWith('https://'))).toBe(true);
  nonEmpty(source.verificationNote);
  // Dated adjudication — the note carries an ISO date.
  expect(source.verificationNote).toMatch(/\d{4}-\d{2}-\d{2}/);
}

describe('registry shape', () => {
  test('ids are unique across every daan registry', () => {
    const ids = [
      ...DAAN_PRINCIPLE_ENTRIES.map((e) => `p:${e.id}`),
      ...DAAN_OCCASION_ENTRIES.map((e) => `o:${e.id}`),
      ...DAAN_KATHA_ENTRIES.map((e) => `k:${e.id}`),
      ...DAAN_ORG_ENTRIES.map((e) => `d:${e.id}`),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('principles: bilingual fields, verse/iast pairing, sources', () => {
    for (const entry of DAAN_PRINCIPLE_ENTRIES) {
      for (const field of [entry.titleHi, entry.titleEn, entry.citeHi, entry.citeEn, entry.meaningHi, entry.meaningEn]) nonEmpty(field);
      expect(Boolean(entry.verseLines)).toBe(Boolean(entry.iastLines));
      if (entry.verseLines) expect(entry.verseLines.length).toBe(entry.iastLines!.length);
      checkSource(entry.source, entry.status);
    }
  });

  test('occasions: bilingual fields, non-empty items with reasons, sources', () => {
    for (const entry of DAAN_OCCASION_ENTRIES) {
      for (const field of [entry.titleHi, entry.titleEn, entry.whyHi, entry.whyEn]) nonEmpty(field);
      expect(entry.items.length).toBeGreaterThan(0);
      for (const item of entry.items) {
        for (const field of [item.nameHi, item.nameEn, item.reasonHi, item.reasonEn]) nonEmpty(field);
      }
      // A row must key to something: exact ids or a suffix family.
      expect(entry.ruleIds.length + (entry.ruleIdSuffixes?.length ?? 0)).toBeGreaterThan(0);
      checkSource(entry.source);
    }
  });

  test('kathas: bilingual paragraph parity, teaching + canon lines, sources', () => {
    for (const entry of DAAN_KATHA_ENTRIES) {
      for (const field of [entry.titleHi, entry.titleEn, entry.subtitleHi, entry.subtitleEn, entry.teachingHi, entry.teachingEn, entry.canonHi, entry.canonEn]) nonEmpty(field);
      expect(entry.sections.length).toBeGreaterThan(0);
      for (const section of entry.sections) {
        expect(section.paragraphsHi.length).toBeGreaterThan(0);
        expect(section.paragraphsHi.length).toBe(section.paragraphsEn.length);
        for (const p of [...section.paragraphsHi, ...section.paragraphsEn]) nonEmpty(p);
      }
      checkSource(entry.source);
    }
  });

  test('vaar table covers each weekday exactly once and wraps safely', () => {
    expect([...DAAN_VAAR_ENTRIES].map((e) => e.weekday).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    for (const entry of DAAN_VAAR_ENTRIES) {
      for (const field of [entry.vaarHi, entry.vaarEn, entry.grahaHi, entry.grahaEn, entry.itemsHi, entry.itemsEn]) nonEmpty(field);
    }
    checkSource(DAAN_VAAR_SOURCE);
    expect(getDaanVaarEntry(7).weekday).toBe(0);
    // Recommended causes: valid प्रयोजन ids, no duplicates, each served by a
    // verified org (a chip must land on a shelf, never an empty grid).
    const causeIds = new Set(DAAN_CAUSES.map((c) => c.id));
    const orgs = getDaanOrgs();
    for (const entry of DAAN_VAAR_ENTRIES) {
      const causes = entry.causes ?? [];
      expect(new Set(causes).size).toBe(causes.length);
      for (const cause of causes) {
        expect(causeIds.has(cause)).toBe(true);
        expect(orgs.some((org) => org.causes.includes(cause))).toBe(true);
      }
    }
    // The gau-gras vaar recommends गौ alone — the chip opens that shelf directly.
    expect(getDaanVaarEntry(3).causes).toEqual(['gau']);
    expect(getDaanVaarEntry(-1).weekday).toBe(6);
  });
});

describe('draft invisibility (RULEBOOK §27)', () => {
  test('draft rows never reach the accessors', () => {
    expect(DAAN_PRINCIPLE_ENTRIES.some((e) => e.status === 'draft')).toBe(true); // dasa-dana exercises the gate
    expect(getDaanPrinciples().every((e) => e.status === 'verified')).toBe(true);
    expect(getDaanOccasions().every((e) => e.status === 'verified')).toBe(true);
    expect(getDaanOrgs().every((e) => e.status === 'verified')).toBe(true);
  });
});

describe('referential integrity against the live solver and katha library', () => {
  test('every exact ruleId is a real observance rule', () => {
    for (const entry of DAAN_OCCASION_ENTRIES) {
      for (const ruleId of entry.ruleIds) {
        expect(getRuleById(ruleId)).not.toBeNull();
      }
    }
  });

  test('every suffix family matches at least one real rule', () => {
    const ids = OBSERVANCE_RULES.map((r) => r.id);
    for (const entry of DAAN_OCCASION_ENTRIES) {
      for (const suffix of entry.ruleIdSuffixes ?? []) {
        expect(ids.some((id) => id.endsWith(suffix))).toBe(true);
      }
    }
  });

  test('every kathaId cross-link resolves to shipped katha content', () => {
    for (const entry of DAAN_OCCASION_ENTRIES) {
      if (entry.kathaId) expect(getKathaContent(entry.kathaId)).not.toBeNull();
      if (entry.daanKathaId) expect(getDaanKatha(entry.daanKathaId)).not.toBeNull();
    }
    for (const org of DAAN_ORG_ENTRIES) {
      if (org.daanKathaId) expect(getDaanKatha(org.daanKathaId)).not.toBeNull();
    }
  });

  test('the Gita deep link points at the bundled 17.20', () => {
    const sattvik = DAAN_PRINCIPLE_ENTRIES.find((e) => e.id === 'sattvik-daan')!;
    expect(sattvik.gitaRef).toEqual({ chapter: 17, verseIndex: 19 });
    const verse = (chapter17 as { verses: { sanskrit: string[] }[] }).verses[19];
    expect(verse.sanskrit[0].startsWith('दातव्यमिति')).toBe(true);
    // The registry carries the bundle's own text, verbatim.
    expect(sattvik.verseLines![0]).toBe(verse.sanskrit[0]);
  });
});

describe('rule matching: exact beats suffix (PRD-26 §10.1)', () => {
  test('named exceptions win their families', () => {
    expect(getDaanOccasionForRule('shattila-ekadashi')?.id).toBe('shattila-ekadashi');
    expect(getDaanOccasionForRule('kamada-ekadashi')?.id).toBe('ekadashi-parana');
    expect(getDaanOccasionForRule('makar-sankranti')?.id).toBe('makar-sankranti');
    expect(getDaanOccasionForRule('kumbha-sankranti')?.id).toBe('sankranti-snana-daan');
  });

  test('days without an attested daan tradition get NO row', () => {
    expect(getDaanOccasionForRule('masik-shivaratri')).toBeNull();
    expect(getDaanOccasionForRule('pradosh-vrat-shukla')).toBeNull();
    expect(getDaanOccasionForRule('sankashti-chaturthi-vrat')).toBeNull();
  });
});

describe('directory hygiene (PRD-26 §6.2)', () => {
  test('one https official link per row, no UPI, dated verification', () => {
    for (const org of DAAN_ORG_ENTRIES) {
      expect(org.officialUrl.startsWith('https://')).toBe(true);
      expect(org.officialUrl.toLowerCase()).not.toContain('upi');
      expect(org.verifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const field of [org.nameHi, org.nameEn, org.aboutHi, org.aboutEn]) nonEmpty(field);
      expect(Boolean(org.nonMonetaryHi)).toBe(Boolean(org.nonMonetaryEn));
      expect(org.causes.length).toBeGreaterThan(0);
      for (const cause of org.causes) expect(getDaanCause(cause)).not.toBeNull();
      checkSource(org.source);
    }
  });

  test('a directPay row hands off to the org\'s own hosted donation page (§27.8)', () => {
    // The user-approved exception to "own domain": a row may leave by the
    // organization's OWN hosted donation page instead of its website, and it
    // MUST be flagged directPay so the detail screen says "donation page".
    const cwo = DAAN_ORG_ENTRIES.find((o) => o.id === 'change-with-one');
    expect(cwo).toBeDefined();
    expect(cwo!.directPay).toBe(true);
    expect(cwo!.causes).toContain('anna');
    expect(cwo!.officialUrl).toBe('https://pages.razorpay.com/ChangeWithOneMeal');
    expect(cwo!.status).toBe('verified');
    // Still never a Vedansh-owned recipient (the only structural URL ban).
    expect(new URL(cwo!.officialUrl).hostname.toLowerCase()).not.toContain('vedansh');
  });

  test('the optional detail description travels in both languages and stays a few lines (§27.14)', () => {
    for (const org of DAAN_ORG_ENTRIES) {
      // Hi/En travel together — never one without the other.
      expect(Boolean(org.descriptionHi)).toBe(Boolean(org.descriptionEn));
      for (const d of [org.descriptionHi, org.descriptionEn]) {
        if (!d) continue;
        nonEmpty(d);
        // A short read (3–4 lines), not a dossier — the द्वार is not a portal.
        expect(d.length).toBeLessThanOrEqual(400);
      }
    }
    const cwo = DAAN_ORG_ENTRIES.find((o) => o.id === 'change-with-one')!;
    expect(Boolean(cwo.descriptionHi && cwo.descriptionEn)).toBe(true);
  });

  test('a row stays a place, not a profile: one line, no paperwork, no numbers', () => {
    // RULEBOOK §27.14 — the mahatva belongs to the CAUSE; a directory row says
    // only what the place does. Registration/80G text and account or
    // registration numbers are not a shape the app can carry at all.
    const orgShape = require('node:fs').readFileSync(
      require('node:path').join(__dirname, '..', 'types.ts'),
      'utf8'
    ) as string;
    for (const banned of ['registrationHi', 'registrationEn', 'accountNumber', 'ifsc', 'upiId']) {
      expect(orgShape).not.toContain(`${banned}:`);
    }
    for (const org of DAAN_ORG_ENTRIES) {
      for (const about of [org.aboutHi, org.aboutEn]) {
        // One sentence-ish: short, and never a scale/registration claim.
        expect(about.length).toBeLessThanOrEqual(140);
        expect(about).not.toMatch(/\d{4,}/);
        expect(about.toLowerCase()).not.toContain('80g');
        expect(about).not.toContain('80G');
      }
    }
  });

  test('stale rows (18 months past verification) disappear from the accessor', () => {
    const org = DAAN_ORG_ENTRIES[0];
    const verified = new Date(`${org.verifiedOn}T00:00:00Z`);
    const fresh = new Date(verified);
    fresh.setUTCMonth(fresh.getUTCMonth() + 17);
    const stale = new Date(verified);
    stale.setUTCMonth(stale.getUTCMonth() + 19);
    expect(isOrgRowStale(org, fresh)).toBe(false);
    expect(isOrgRowStale(org, stale)).toBe(true);
    expect(getDaanOrgs(stale).find((o) => o.id === org.id)).toBeUndefined();
  });

  test('Resolution A boundary: no row hands off to a Vedansh-owned domain', () => {
    // PRD-26 §2.7 / PRD-40 boundary (Resolution A, 2026-09-17): daan is
    // links-only to THIRD parties. The directory must never contain a
    // Vedansh-owned recipient — giving to the app itself belongs to PRD-40's
    // own (currently on-hold) surfaces, never merged into the द्वार. Structural.
    const FIRST_PARTY_MARKERS = ['vedansh'];
    for (const org of DAAN_ORG_ENTRIES) {
      const host = new URL(org.officialUrl).hostname.toLowerCase();
      for (const marker of FIRST_PARTY_MARKERS) {
        expect(host).not.toContain(marker);
      }
    }
  });
});

describe('gupt-daan structural guarantee + ledger core', () => {
  const base: DaanLedgerEntry = {
    id: 'daan-1',
    isoDate: '2026-01-14',
    tithiHi: 'माघ कृष्ण द्वितीया, रविवार',
    tithiEn: 'Magha Krishna Dwitiya, Sunday',
    category: 'anna',
    gupt: false,
    createdAtMs: 1700000000000,
  };

  test('sanitize strips detail from gupt entries; validator rejects unsanitized ones', () => {
    const gupt: DaanLedgerEntry = { ...base, gupt: true, note: 'x', amountInr: 100, occasionId: 'makar-sankranti' };
    expect(isDaanLedgerEntry(gupt)).toBe(false);
    const sanitized = sanitizeLedgerEntry(gupt);
    expect(sanitized.note).toBeUndefined();
    expect(sanitized.amountInr).toBeUndefined();
    expect(sanitized.occasionId).toBeUndefined();
    expect(isDaanLedgerEntry(sanitized)).toBe(true);
  });

  test('payload parsing drops malformed rows and wrong versions, never throws', () => {
    expect(parseLedgerPayload('not json')).toEqual([]);
    expect(parseLedgerPayload(JSON.stringify({ version: 99, entries: [base] }))).toEqual([]);
    const mixed = JSON.stringify({ version: 1, entries: [base, { id: '' }, { ...base, id: 'daan-2', amountInr: -5 }] });
    expect(parseLedgerPayload(mixed)).toEqual([base]);
  });

  test('hydration reading reports an undecodable register instead of an empty one', () => {
    for (const raw of ['not json', 'null', '[]', JSON.stringify({ version: 99, entries: [base] }), JSON.stringify({ version: 1 })]) {
      expect(readLedgerPayload(raw)).toBeNull();
    }
    expect(readLedgerPayload(JSON.stringify({ version: 1, entries: [] }))).toEqual([]);
    expect(readLedgerPayload(JSON.stringify({ version: 1, entries: [base, { id: '' }] }))).toEqual([base]);
  });

  test('CSV export keeps the gupt guarantee and escapes fields', () => {
    const noted: DaanLedgerEntry = { ...base, id: 'daan-2', note: 'khichdi, "mandir"', amountInr: 251 };
    const gupt = sanitizeLedgerEntry({ ...base, id: 'daan-3', isoDate: '2026-01-20', gupt: true, note: 'secret' });
    const csv = buildLedgerCsv([noted, gupt, base]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('date,tithi,category,note,amount_inr');
    expect(csv).not.toContain('secret');
    expect(csv).toContain('"khichdi, ""mandir"""');
    const guptLine = lines.find((l) => l.includes('gupt'))!;
    expect(guptLine.endsWith(',,')).toBe(true);
  });
});

describe('stance-guard copy check (PRD-26 §2.2/§2.7)', () => {
  test('no score/streak/fear vocabulary anywhere in daan copy', () => {
    const corpus = JSON.stringify({
      p: DAAN_PRINCIPLE_ENTRIES.map(({ source, ...rest }) => rest),
      o: DAAN_OCCASION_ENTRIES.map(({ source, ...rest }) => rest),
      k: DAAN_KATHA_ENTRIES.map(({ source, ...rest }) => rest),
      d: DAAN_ORG_ENTRIES.map(({ source, ...rest }) => rest),
      c: DAAN_CAUSES.map(({ source, ...rest }) => rest),
      v: DAAN_VAAR_ENTRIES,
    }).toLowerCase();
    const banned = [
      'streak', 'score', 'leaderboard', 'points', 'lucky', 'jackpot',
      'दुर्भाग्य', 'अशुभ फल', 'दोष-निवारण', 'दोष लगेगा', 'संकट टलेगा', 'पाप लगेगा',
    ];
    for (const word of banned) {
      expect(corpus.includes(word)).toBe(false);
    }
  });
});


describe('the cause axis (PRD-26 §5.1)', () => {
  test('cause metadata is complete, uniquely ided and bilingual', () => {
    const ids = DAAN_CAUSES.map((cause) => cause.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const cause of DAAN_CAUSES) {
      for (const field of [cause.nameHi, cause.nameEn, cause.whomHi, cause.whomEn, cause.mahatvaHi, cause.mahatvaEn]) nonEmpty(field);
    }
  });

  test('every cause has at least one verified org row — no empty shelf can render', () => {
    const orgs = getDaanOrgs();
    for (const cause of DAAN_CAUSES) {
      expect(orgs.some((org) => org.causes.includes(cause.id))).toBe(true);
    }
  });

  test("the user's named causes all exist: food, gaushala, kids, elder care", () => {
    for (const id of ['anna', 'gau', 'bal', 'vriddha'] as const) {
      expect(getDaanCause(id)).not.toBeNull();
    }
  });

  test('every occasion cause is a real cause; the occasion→cause link is total where claimed', () => {
    for (const entry of DAAN_OCCASION_ENTRIES) {
      for (const cause of entry.causes ?? []) expect(getDaanCause(cause)).not.toBeNull();
    }
    // Sankranti is the worked example in the PRD: anna · vastra · gau.
    const sankranti = DAAN_OCCASION_ENTRIES.find((e) => e.id === 'makar-sankranti')!;
    expect(sankranti.causes).toEqual(['anna', 'vastra', 'gau']);
  });

  test('the purpose bridge is the honest subset — and never a fruit-promise', () => {
    // Bridged only where the app's own text-intent vocabulary names the seva.
    expect(causeForPurpose('knowledge')?.id).toBe('vidya');
    expect(causeForPurpose('health')?.id).toBe('arogya');
    // Giving must never be pointed at a prosperity/wealth intent (§2.2 stance).
    expect(causeForPurpose('wealth')).toBeNull();
    expect(causeForPurpose('prosperity')).toBeNull();
    // Every declared purposeId is a real PurposeId from the shipped taxonomy.
    const known = new Set(purposes.map((p) => p.id));
    for (const cause of DAAN_CAUSES) {
      if (cause.purposeId) expect(known.has(cause.purposeId)).toBe(true);
    }
  });
});

describe('cause mahatva — the द्वार explains before it lists (RULEBOOK §27.14)', () => {
  test('every cause carries a substantial bilingual mahatva', () => {
    for (const cause of DAAN_CAUSES) {
      // Long enough to actually teach: this is the larger half of the screen,
      // not a caption. `whom` is the one-liner; mahatva is the reason.
      expect(cause.mahatvaHi.length).toBeGreaterThan(120);
      expect(cause.mahatvaEn.length).toBeGreaterThan(120);
      expect(cause.mahatvaHi).not.toBe(cause.whomHi);
      expect(cause.mahatvaEn).not.toBe(cause.whomEn);
    }
  });

  test('a mahatva that cites must be sourced; one that does not must not pretend', () => {
    for (const cause of DAAN_CAUSES) {
      // citeHi/citeEn/source travel together — all three or none of them.
      const cited = [cause.citeHi, cause.citeEn, cause.source].filter(Boolean).length;
      expect(cited === 0 || cited === 3).toBe(true);
      if (cause.source) checkSource(cause.source);
    }
    // The textual claims are real ones and are the causes we anchored.
    const cited = DAAN_CAUSES.filter((cause) => cause.source).map((cause) => cause.id).sort();
    expect(cited).toEqual(['anna', 'bal', 'gau', 'vastra', 'vidya']);
  });

  test('the mahatva teaches, it never promises a fruit for giving', () => {
    const corpus = DAAN_CAUSES.map((cause) => `${cause.mahatvaHi} ${cause.mahatvaEn}`).join(' ').toLowerCase();
    for (const promise of [
      'wealth', 'prosperity', 'riches', 'returns multiplied', 'guaranteed',
      'धन मिलेगा', 'समृद्धि मिलेगी', 'फल मिलेगा', 'मनोकामना पूर्ण',
    ]) {
      expect(corpus.includes(promise)).toBe(false);
    }
  });
});
