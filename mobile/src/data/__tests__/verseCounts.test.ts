import durgaSaptashatiChapter2 from '../stuti/durga-saptashati-chapter-2.json';
import durgaSaptashatiChapter3 from '../stuti/durga-saptashati-chapter-3.json';
import durgaSaptashatiChapter4 from '../stuti/durga-saptashati-chapter-4.json';
import durgaSaptashatiChapter5 from '../stuti/durga-saptashati-chapter-5.json';
import durgaSaptashatiChapter6 from '../stuti/durga-saptashati-chapter-6.json';
import durgaSaptashatiChapter7 from '../stuti/durga-saptashati-chapter-7.json';
import durgaSaptashatiChapter8 from '../stuti/durga-saptashati-chapter-8.json';
import durgaSaptashatiChapter9 from '../stuti/durga-saptashati-chapter-9.json';
import durgaSaptashatiChapter10 from '../stuti/durga-saptashati-chapter-10.json';
import durgaSaptashatiChapter11 from '../stuti/durga-saptashati-chapter-11.json';
import durgaSaptashatiChapter12 from '../stuti/durga-saptashati-chapter-12.json';
import durgaSaptashatiChapter13 from '../stuti/durga-saptashati-chapter-13.json';
import durgaDeviKavacham from '../kavacham/durga-devi-kavacham.json';
import durgaSaptashatiChapterOne from '../stuti/durga-saptashati-chapter-1.json';
import durgaKilak from '../stuti/durga-kilak-stotram.json';
import durgaArgala from '../stuti/durga-argala-stotram.json';
import hanumanBahuk from '../stuti/hanuman-bahuk.json';
import adityaHridayam from '../stuti/aditya-hridayam.json';
import kanakadharaStotram from '../stuti/kanakadhara-stotram.json';
import gopalaStotram from '../stuti/gopala-stotram.json';
import lalitaSahasranama from '../stuti/lalita-sahasranama.json';
import shriSuktam from '../suktam/shri-suktam.json';
import kalabhairavAshtakam from '../ashtakam/kalabhairav-ashtakam.json';
import { kathaCount } from '../katha-vachan';
import { garudPuranTotal, garudPuranReadingCount } from '../garud-puran';
import { bhagavatamVerseCount, bhagavatamReadingCount, bhagavatamSkandhaCount } from '../bhagavatam';
import { aartiIdByIndex, getAarti } from '../aarti';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { achyutashtakamTotal, bhavaniAshtakamTotal, dattaAshtakamTotal, gangashtakamTotal, kalikaAshtakamTotal, lingashtakamTotal, madhurashtakamTotal, mahalakshmiAshtakamTotal, narasimhaAshtakamTotal, radhashtakamTotal, rudrashtakamTotal, shaniAshtakamTotal, subrahmanyaAshtakamTotal, suryaAshtakamTotal } from '../ashtakam';
import { bajrangBaanTotal } from '../bajrang-baan';
import { durgaChalisaCounts } from '../durga-chalisa';
import { durgaStotramTotal } from '../durga-stotram';
import { ganeshChalisaCounts } from '../ganesh-chalisa';
import { ganeshStotramTotal } from '../ganesh-stotram';
import { gayatriChalisaCounts } from '../gayatri-chalisa';
import { hanumanAshtakTotal } from '../hanuman-ashtak';
import { hanumanChalisaTotal } from '../hanuman-chalisa';
import { durgaKavachTotal, ganeshaKavachamTotal, ramaRakshaStotraTotal, shivaKavachamTotal } from '../kavacham';
import { khatuShyamChalisaCounts } from '../khatu-shyam-chalisa';
import { krishnaChalisaCounts } from '../krishna-chalisa';
import { krishnaStotramTotal } from '../krishna-stotram';
import { lakshmiChalisaCounts } from '../lakshmi-chalisa';
import { suryaChalisaCounts } from '../surya-chalisa';
import { ramChalisaCounts } from '../ram-chalisa';
import { ramStutiTotal } from '../ram-stuti';
import { ramcharitmanasTotal } from '../ramcharitmanas';
import { saraswatiChalisaCounts } from '../saraswati-chalisa';
import { saraswatiStotramTotal } from '../saraswati-stotram';
import { shivChalisaCounts } from '../shiv-chalisa';
import { shivaStrotamTotal } from '../shiva-strotam';
import { durgaStutiArjunaTotal, krishnaStutiTotal, kuberaStotramTotal, navagrahaStotramTotal, parshuramStotramTotal } from '../stuti';
import { deviSuktamTotal, narayanaSuktamTotal, purushaSuktamTotal } from '../suktam';
import { sundarkandTotal } from '../sundarkand';
import { valmikiRamayanTotal } from '../valmiki-ramayan';
import { vishnuChalisaCounts } from '../vishnu-chalisa';
import { vishnuSahasranamaTotal } from '../vishnu-sahasranama';
import { shaniChalisaCounts } from '../shani-chalisa';
import { santoshiMataChalisaCounts } from '../santoshi-mata-chalisa';
import { kaliChalisaCounts } from '../kali-chalisa';
import { radhaChalisaCounts } from '../radha-chalisa';
import { vaishnoDeviChalisaCounts } from '../vaishno-devi-chalisa';
import * as generated from '../verseCounts';
import kabirDohe from '../doha/kabir-bhakti-dohe.json';
import rahimDohe from '../doha/rahim-bhakti-dohe.json';


/**
 * `texts.ts` renders every library row's verse count from `verseCounts.ts`, a
 * generated file of 46 integers, so that showing the row does not evaluate the
 * ~2 MB of scripture behind it (see `launchGraph.test.ts` for why that matters).
 *
 * That trade is only safe while the literals match the corpora. This test is
 * the thing that makes it safe: it loads every real corpus — which a test may
 * do freely, unlike the launch path — and fails if any generated number has
 * drifted. When it fails, the fix is to regenerate, never to edit by hand:
 *
 *     npx tsx scripts/gen-verse-counts.mts
 */
test('every generated verse count still matches its corpus', () => {
  const pairs: readonly (readonly [string, unknown, unknown])[] = [
  ['kabirBhaktiDoheTotal', kabirDohe.verses.length, generated.kabirBhaktiDoheTotal],
  ['rahimBhaktiDoheTotal', rahimDohe.verses.length, generated.rahimBhaktiDoheTotal],
  ['kanakadharaStotramTotal', kanakadharaStotram.verses.length, generated.kanakadharaStotramTotal],
  ['gopalaStotramTotal', gopalaStotram.verses.length, generated.gopalaStotramTotal],
  ['lalitaSahasranamaTotal', lalitaSahasranama.verses.length, generated.lalitaSahasranamaTotal],
  ['adityaHridayamTotal', adityaHridayam.verses.length, generated.adityaHridayamTotal],
  ['shriSuktamTotal', shriSuktam.verses.length, generated.shriSuktamTotal],
  ['kalabhairavAshtakamTotal', kalabhairavAshtakam.verses.length, generated.kalabhairavAshtakamTotal],
  ['hanumanBahukTotal', hanumanBahuk.verses.length, generated.hanumanBahukTotal],
  ['durgaArgalaTotal', durgaArgala.verses.length, generated.durgaArgalaTotal],
  ['durgaKilakTotal', durgaKilak.verses.length, generated.durgaKilakTotal],
  ['durgaSaptashatiChapterOneTotal', durgaSaptashatiChapterOne.verses.length, generated.durgaSaptashatiChapterOneTotal],
  ['durgaSaptashatiChapter2Total', durgaSaptashatiChapter2.verses.length, generated.durgaSaptashatiChapter2Total],
  ['durgaSaptashatiChapter3Total', durgaSaptashatiChapter3.verses.length, generated.durgaSaptashatiChapter3Total],
  ['durgaSaptashatiChapter4Total', durgaSaptashatiChapter4.verses.length, generated.durgaSaptashatiChapter4Total],
  ['durgaSaptashatiChapter5Total', durgaSaptashatiChapter5.verses.length, generated.durgaSaptashatiChapter5Total],
  ['durgaSaptashatiChapter6Total', durgaSaptashatiChapter6.verses.length, generated.durgaSaptashatiChapter6Total],
  ['durgaSaptashatiChapter7Total', durgaSaptashatiChapter7.verses.length, generated.durgaSaptashatiChapter7Total],
  ['durgaSaptashatiChapter8Total', durgaSaptashatiChapter8.verses.length, generated.durgaSaptashatiChapter8Total],
  ['durgaSaptashatiChapter9Total', durgaSaptashatiChapter9.verses.length, generated.durgaSaptashatiChapter9Total],
  ['durgaSaptashatiChapter10Total', durgaSaptashatiChapter10.verses.length, generated.durgaSaptashatiChapter10Total],
  ['durgaSaptashatiChapter11Total', durgaSaptashatiChapter11.verses.length, generated.durgaSaptashatiChapter11Total],
  ['durgaSaptashatiChapter12Total', durgaSaptashatiChapter12.verses.length, generated.durgaSaptashatiChapter12Total],
  ['durgaSaptashatiChapter13Total', durgaSaptashatiChapter13.verses.length, generated.durgaSaptashatiChapter13Total],
  ['durgaDeviKavachamTotal', durgaDeviKavacham.verses.length, generated.durgaDeviKavachamTotal],
  ['aartiVerseCounts', Object.fromEntries(aartiIdByIndex.map((id, index) => [id, getAarti(index).verses.length])), generated.aartiVerseCounts],
  ['achyutashtakamTotal', achyutashtakamTotal, generated.achyutashtakamTotal],
  ['bajrangBaanTotal', bajrangBaanTotal, generated.bajrangBaanTotal],
  ['bhavaniAshtakamTotal', bhavaniAshtakamTotal, generated.bhavaniAshtakamTotal],
  ['dattaAshtakamTotal', dattaAshtakamTotal, generated.dattaAshtakamTotal],
  ['deviSuktamTotal', deviSuktamTotal, generated.deviSuktamTotal],
  ['durgaChalisaCounts', durgaChalisaCounts, generated.durgaChalisaCounts],
  ['durgaKavachTotal', durgaKavachTotal, generated.durgaKavachTotal],
  ['durgaStotramTotal', durgaStotramTotal, generated.durgaStotramTotal],
  ['durgaStutiArjunaTotal', durgaStutiArjunaTotal, generated.durgaStutiArjunaTotal],
  ['ganeshChalisaCounts', ganeshChalisaCounts, generated.ganeshChalisaCounts],
  ['ganeshStotramTotal', ganeshStotramTotal, generated.ganeshStotramTotal],
  ['ganeshaKavachamTotal', ganeshaKavachamTotal, generated.ganeshaKavachamTotal],
  ['gangashtakamTotal', gangashtakamTotal, generated.gangashtakamTotal],
  ['garudPuranTotal', garudPuranTotal, generated.garudPuranTotal],
  ['kathaCount', kathaCount, generated.kathaCount],
  ['garudPuranReadingCount', garudPuranReadingCount, generated.garudPuranReadingCount],
  ['bhagavatamVerseCount', bhagavatamVerseCount, generated.bhagavatamVerseCount],
  ['bhagavatamReadingCount', bhagavatamReadingCount, generated.bhagavatamReadingCount],
  ['bhagavatamSkandhaCount', bhagavatamSkandhaCount, generated.bhagavatamSkandhaCount],
  ['gayatriChalisaCounts', gayatriChalisaCounts, generated.gayatriChalisaCounts],
  ['hanumanAshtakTotal', hanumanAshtakTotal, generated.hanumanAshtakTotal],
  ['hanumanChalisaTotal', hanumanChalisaTotal, generated.hanumanChalisaTotal],
  ['kalikaAshtakamTotal', kalikaAshtakamTotal, generated.kalikaAshtakamTotal],
  ['khatuShyamChalisaCounts', khatuShyamChalisaCounts, generated.khatuShyamChalisaCounts],
  ['krishnaChalisaCounts', krishnaChalisaCounts, generated.krishnaChalisaCounts],
  ['krishnaStotramTotal', krishnaStotramTotal, generated.krishnaStotramTotal],
  ['krishnaStutiTotal', krishnaStutiTotal, generated.krishnaStutiTotal],
  ['kuberaStotramTotal', kuberaStotramTotal, generated.kuberaStotramTotal],
  ['lakshmiChalisaCounts', lakshmiChalisaCounts, generated.lakshmiChalisaCounts],
  ['vaishnoDeviChalisaCounts', vaishnoDeviChalisaCounts, generated.vaishnoDeviChalisaCounts],
  ['shaniChalisaCounts', shaniChalisaCounts, generated.shaniChalisaCounts],
  ['santoshiMataChalisaCounts', santoshiMataChalisaCounts, generated.santoshiMataChalisaCounts],
  ['kaliChalisaCounts', kaliChalisaCounts, generated.kaliChalisaCounts],
  ['radhaChalisaCounts', radhaChalisaCounts, generated.radhaChalisaCounts],
  ['lingashtakamTotal', lingashtakamTotal, generated.lingashtakamTotal],
  ['madhurashtakamTotal', madhurashtakamTotal, generated.madhurashtakamTotal],
  ['mahalakshmiAshtakamTotal', mahalakshmiAshtakamTotal, generated.mahalakshmiAshtakamTotal],
  ['narasimhaAshtakamTotal', narasimhaAshtakamTotal, generated.narasimhaAshtakamTotal],
  ['narayanaSuktamTotal', narayanaSuktamTotal, generated.narayanaSuktamTotal],
  ['navagrahaStotramTotal', navagrahaStotramTotal, generated.navagrahaStotramTotal],
  ['parshuramStotramTotal', parshuramStotramTotal, generated.parshuramStotramTotal],
  ['purushaSuktamTotal', purushaSuktamTotal, generated.purushaSuktamTotal],
  ['radhashtakamTotal', radhashtakamTotal, generated.radhashtakamTotal],
  ['ramChalisaCounts', ramChalisaCounts, generated.ramChalisaCounts],
  ['ramStutiTotal', ramStutiTotal, generated.ramStutiTotal],
  ['ramaRakshaStotraTotal', ramaRakshaStotraTotal, generated.ramaRakshaStotraTotal],
  ['ramcharitmanasTotal', ramcharitmanasTotal, generated.ramcharitmanasTotal],
  ['rudrashtakamTotal', rudrashtakamTotal, generated.rudrashtakamTotal],
  ['saraswatiChalisaCounts', saraswatiChalisaCounts, generated.saraswatiChalisaCounts],
  ['saraswatiStotramTotal', saraswatiStotramTotal, generated.saraswatiStotramTotal],
  ['shaniAshtakamTotal', shaniAshtakamTotal, generated.shaniAshtakamTotal],
  ['shivChalisaCounts', shivChalisaCounts, generated.shivChalisaCounts],
  ['shivaKavachamTotal', shivaKavachamTotal, generated.shivaKavachamTotal],
  ['shivaStrotamTotal', shivaStrotamTotal, generated.shivaStrotamTotal],
  ['subrahmanyaAshtakamTotal', subrahmanyaAshtakamTotal, generated.subrahmanyaAshtakamTotal],
  ['sundarkandTotal', sundarkandTotal, generated.sundarkandTotal],
  ['suryaAshtakamTotal', suryaAshtakamTotal, generated.suryaAshtakamTotal],
  ['suryaChalisaCounts', suryaChalisaCounts, generated.suryaChalisaCounts],
  ['vaishnoDeviChalisaCounts', vaishnoDeviChalisaCounts, generated.vaishnoDeviChalisaCounts],
  ['shaniChalisaCounts', shaniChalisaCounts, generated.shaniChalisaCounts],
  ['santoshiMataChalisaCounts', santoshiMataChalisaCounts, generated.santoshiMataChalisaCounts],
  ['kaliChalisaCounts', kaliChalisaCounts, generated.kaliChalisaCounts],
  ['radhaChalisaCounts', radhaChalisaCounts, generated.radhaChalisaCounts],
  ['valmikiRamayanTotal', valmikiRamayanTotal, generated.valmikiRamayanTotal],
  ['vishnuChalisaCounts', vishnuChalisaCounts, generated.vishnuChalisaCounts],
  ['vishnuSahasranamaTotal', vishnuSahasranamaTotal, generated.vishnuSahasranamaTotal],
  ];
  for (const [name, actual, claimed] of pairs) {
    assert.deepEqual(
      claimed,
      actual,
      `verseCounts.${name} is ${JSON.stringify(claimed)} but the corpus says ` +
        `${JSON.stringify(actual)} — regenerate with ` +
        '`npx tsx scripts/gen-verse-counts.mts`',
    );
  }
});

test('verseCounts exports exactly what texts.ts and versePool.ts need, and nothing stale', () => {
  const exported = Object.keys(generated).sort();
  const expected = [
  ['kanakadharaStotramTotal', kanakadharaStotram.verses.length, generated.kanakadharaStotramTotal],
  ['gopalaStotramTotal', gopalaStotram.verses.length, generated.gopalaStotramTotal],
  ['lalitaSahasranamaTotal', lalitaSahasranama.verses.length, generated.lalitaSahasranamaTotal],
  ['adityaHridayamTotal', adityaHridayam.verses.length, generated.adityaHridayamTotal],
  ['shriSuktamTotal', shriSuktam.verses.length, generated.shriSuktamTotal],
  ['kalabhairavAshtakamTotal', kalabhairavAshtakam.verses.length, generated.kalabhairavAshtakamTotal],
  ['kabirBhaktiDoheTotal', kabirDohe.verses.length, generated.kabirBhaktiDoheTotal],
  ['rahimBhaktiDoheTotal', rahimDohe.verses.length, generated.rahimBhaktiDoheTotal],
  ['hanumanBahukTotal', hanumanBahuk.verses.length, generated.hanumanBahukTotal],
  ['durgaArgalaTotal', durgaArgala.verses.length, generated.durgaArgalaTotal],
  ['durgaKilakTotal', durgaKilak.verses.length, generated.durgaKilakTotal],
  ['durgaSaptashatiChapterOneTotal', durgaSaptashatiChapterOne.verses.length, generated.durgaSaptashatiChapterOneTotal],
  ['durgaSaptashatiChapter2Total', durgaSaptashatiChapter2.verses.length, generated.durgaSaptashatiChapter2Total],
  ['durgaSaptashatiChapter3Total', durgaSaptashatiChapter3.verses.length, generated.durgaSaptashatiChapter3Total],
  ['durgaSaptashatiChapter4Total', durgaSaptashatiChapter4.verses.length, generated.durgaSaptashatiChapter4Total],
  ['durgaSaptashatiChapter5Total', durgaSaptashatiChapter5.verses.length, generated.durgaSaptashatiChapter5Total],
  ['durgaSaptashatiChapter6Total', durgaSaptashatiChapter6.verses.length, generated.durgaSaptashatiChapter6Total],
  ['durgaSaptashatiChapter7Total', durgaSaptashatiChapter7.verses.length, generated.durgaSaptashatiChapter7Total],
  ['durgaSaptashatiChapter8Total', durgaSaptashatiChapter8.verses.length, generated.durgaSaptashatiChapter8Total],
  ['durgaSaptashatiChapter9Total', durgaSaptashatiChapter9.verses.length, generated.durgaSaptashatiChapter9Total],
  ['durgaSaptashatiChapter10Total', durgaSaptashatiChapter10.verses.length, generated.durgaSaptashatiChapter10Total],
  ['durgaSaptashatiChapter11Total', durgaSaptashatiChapter11.verses.length, generated.durgaSaptashatiChapter11Total],
  ['durgaSaptashatiChapter12Total', durgaSaptashatiChapter12.verses.length, generated.durgaSaptashatiChapter12Total],
  ['durgaSaptashatiChapter13Total', durgaSaptashatiChapter13.verses.length, generated.durgaSaptashatiChapter13Total],
  ['durgaDeviKavachamTotal', durgaDeviKavacham.verses.length, generated.durgaDeviKavachamTotal],
  ['aartiVerseCounts', null, generated.aartiVerseCounts],
  ['achyutashtakamTotal', achyutashtakamTotal, generated.achyutashtakamTotal],
  ['bajrangBaanTotal', bajrangBaanTotal, generated.bajrangBaanTotal],
  ['bhavaniAshtakamTotal', bhavaniAshtakamTotal, generated.bhavaniAshtakamTotal],
  ['dattaAshtakamTotal', dattaAshtakamTotal, generated.dattaAshtakamTotal],
  ['deviSuktamTotal', deviSuktamTotal, generated.deviSuktamTotal],
  ['durgaChalisaCounts', durgaChalisaCounts, generated.durgaChalisaCounts],
  ['durgaKavachTotal', durgaKavachTotal, generated.durgaKavachTotal],
  ['durgaStotramTotal', durgaStotramTotal, generated.durgaStotramTotal],
  ['durgaStutiArjunaTotal', durgaStutiArjunaTotal, generated.durgaStutiArjunaTotal],
  ['ganeshChalisaCounts', ganeshChalisaCounts, generated.ganeshChalisaCounts],
  ['ganeshStotramTotal', ganeshStotramTotal, generated.ganeshStotramTotal],
  ['ganeshaKavachamTotal', ganeshaKavachamTotal, generated.ganeshaKavachamTotal],
  ['gangashtakamTotal', gangashtakamTotal, generated.gangashtakamTotal],
  ['garudPuranTotal', garudPuranTotal, generated.garudPuranTotal],
  ['kathaCount', kathaCount, generated.kathaCount],
  ['garudPuranReadingCount', garudPuranReadingCount, generated.garudPuranReadingCount],
  ['bhagavatamVerseCount', bhagavatamVerseCount, generated.bhagavatamVerseCount],
  ['bhagavatamReadingCount', bhagavatamReadingCount, generated.bhagavatamReadingCount],
  ['bhagavatamSkandhaCount', bhagavatamSkandhaCount, generated.bhagavatamSkandhaCount],
  ['gayatriChalisaCounts', gayatriChalisaCounts, generated.gayatriChalisaCounts],
  ['hanumanAshtakTotal', hanumanAshtakTotal, generated.hanumanAshtakTotal],
  ['hanumanChalisaTotal', hanumanChalisaTotal, generated.hanumanChalisaTotal],
  ['kalikaAshtakamTotal', kalikaAshtakamTotal, generated.kalikaAshtakamTotal],
  ['khatuShyamChalisaCounts', khatuShyamChalisaCounts, generated.khatuShyamChalisaCounts],
  ['krishnaChalisaCounts', krishnaChalisaCounts, generated.krishnaChalisaCounts],
  ['krishnaStotramTotal', krishnaStotramTotal, generated.krishnaStotramTotal],
  ['krishnaStutiTotal', krishnaStutiTotal, generated.krishnaStutiTotal],
  ['kuberaStotramTotal', kuberaStotramTotal, generated.kuberaStotramTotal],
  ['lakshmiChalisaCounts', lakshmiChalisaCounts, generated.lakshmiChalisaCounts],
  ['lingashtakamTotal', lingashtakamTotal, generated.lingashtakamTotal],
  ['madhurashtakamTotal', madhurashtakamTotal, generated.madhurashtakamTotal],
  ['mahalakshmiAshtakamTotal', mahalakshmiAshtakamTotal, generated.mahalakshmiAshtakamTotal],
  ['narasimhaAshtakamTotal', narasimhaAshtakamTotal, generated.narasimhaAshtakamTotal],
  ['narayanaSuktamTotal', narayanaSuktamTotal, generated.narayanaSuktamTotal],
  ['navagrahaStotramTotal', navagrahaStotramTotal, generated.navagrahaStotramTotal],
  ['parshuramStotramTotal', parshuramStotramTotal, generated.parshuramStotramTotal],
  ['purushaSuktamTotal', purushaSuktamTotal, generated.purushaSuktamTotal],
  ['radhashtakamTotal', radhashtakamTotal, generated.radhashtakamTotal],
  ['ramChalisaCounts', ramChalisaCounts, generated.ramChalisaCounts],
  ['ramStutiTotal', ramStutiTotal, generated.ramStutiTotal],
  ['ramaRakshaStotraTotal', ramaRakshaStotraTotal, generated.ramaRakshaStotraTotal],
  ['ramcharitmanasTotal', ramcharitmanasTotal, generated.ramcharitmanasTotal],
  ['rudrashtakamTotal', rudrashtakamTotal, generated.rudrashtakamTotal],
  ['saraswatiChalisaCounts', saraswatiChalisaCounts, generated.saraswatiChalisaCounts],
  ['saraswatiStotramTotal', saraswatiStotramTotal, generated.saraswatiStotramTotal],
  ['shaniAshtakamTotal', shaniAshtakamTotal, generated.shaniAshtakamTotal],
  ['shivChalisaCounts', shivChalisaCounts, generated.shivChalisaCounts],
  ['shivaKavachamTotal', shivaKavachamTotal, generated.shivaKavachamTotal],
  ['shivaStrotamTotal', shivaStrotamTotal, generated.shivaStrotamTotal],
  ['subrahmanyaAshtakamTotal', subrahmanyaAshtakamTotal, generated.subrahmanyaAshtakamTotal],
  ['sundarkandTotal', sundarkandTotal, generated.sundarkandTotal],
  ['suryaAshtakamTotal', suryaAshtakamTotal, generated.suryaAshtakamTotal],
  ['suryaChalisaCounts', suryaChalisaCounts, generated.suryaChalisaCounts],
  ['vaishnoDeviChalisaCounts', vaishnoDeviChalisaCounts, generated.vaishnoDeviChalisaCounts],
  ['shaniChalisaCounts', shaniChalisaCounts, generated.shaniChalisaCounts],
  ['santoshiMataChalisaCounts', santoshiMataChalisaCounts, generated.santoshiMataChalisaCounts],
  ['kaliChalisaCounts', kaliChalisaCounts, generated.kaliChalisaCounts],
  ['radhaChalisaCounts', radhaChalisaCounts, generated.radhaChalisaCounts],
  ['valmikiRamayanTotal', valmikiRamayanTotal, generated.valmikiRamayanTotal],
  ['vishnuChalisaCounts', vishnuChalisaCounts, generated.vishnuChalisaCounts],
  ['vishnuSahasranamaTotal', vishnuSahasranamaTotal, generated.vishnuSahasranamaTotal],
  ].map(([name]) => name as string).sort();
  assert.deepEqual(exported, expected, 'verseCounts.ts has drifted from its generator');
});

/**
 * The regression this file exists to prevent, stated as a rule: `texts.ts` must
 * not import a corpus module. It is on the launch path (NewContentContext ->
 * texts), so importing `xTotal` from `./x` to fill in one row's verse count
 * evaluates whatever `./x` eagerly imports — for a single-file corpus, its whole
 * payload. The launch-graph budget would only catch that once enough of them
 * piled up; a lone 40 KB chalisa slips under its headroom. This catches the
 * first one.
 *
 * To add a text: add its count to `scripts/gen-verse-counts.mts`, regenerate,
 * and import it from `./verseCounts`.
 */
test('texts.ts takes its verse counts from verseCounts.ts, never from a corpus', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const dataDir = path.resolve(import.meta.dirname, '..');
  const src = fs.readFileSync(path.join(dataDir, 'texts.ts'), 'utf8');
  // Genuinely-needed, deliberately small, and not a verse payload. `./gita-saar`
  // exposes only a tiny eager manifest at module scope (its theme registry and,
  // through it, the Gita corpus sit behind a `require()` thunk — see
  // `gita-saar/index.ts`); `texts.ts` reads that manifest for the row's theme
  // and verse counts, and `launchGraph.test.ts` pins that it stays off the
  // launch path.
  const ALLOWED = new Set(['./verseCounts', './japam', './gita-saar']);
  const offenders = [...src.matchAll(/^import\s+(?!type\s)[^;]*?from\s+'(\.\/[\w-]+)';/gm)]
    .map((m) => m[1])
    .filter((spec) => !ALLOWED.has(spec) && fs.existsSync(path.join(dataDir, spec.slice(2), 'index.ts')));
  assert.deepEqual(
    offenders,
    [],
    `texts.ts imports corpus module(s) ${offenders.join(', ')} — that puts the corpus on the launch path. ` +
      'Add the count to scripts/gen-verse-counts.mts, regenerate, and import it from ./verseCounts.'
  );
});


/**
 * The aarti rows in `texts.ts` still spell their counts as literals (`verseCount`
 * and the `N पद` / `N verses` subtitle). Om Jai Shiv Omkara shipped "9 पद" over a
 * 12-entry payload (टेक + 11 पद) because nothing compared them (RULEBOOK §11.10).
 */
test('every aarti row states the count its payload actually has', async () => {
  const { library } = await import('../texts');
  for (const [id, count] of Object.entries(generated.aartiVerseCounts)) {
    const row = library.find((entry) => entry.id === id);
    assert.ok(row, `${id}: aarti payload has no library row`);
    assert.equal(row.verseCount, count, `${id}: verseCount must equal the payload's ${count} entries`);
    assert.match(row.sub, new RegExp(`^${count} पद(?:\\s|$)`), `${id}: Hindi subtitle must say ${count} पद`);
    assert.match(row.subEn ?? '', new RegExp(`^${count} verses\\b`), `${id}: English subtitle must say ${count} verses`);
  }
});
