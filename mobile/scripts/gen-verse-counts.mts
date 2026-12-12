import durgaSaptashatiChapter2 from '../src/data/stuti/durga-saptashati-chapter-2.json';
import durgaSaptashatiChapter3 from '../src/data/stuti/durga-saptashati-chapter-3.json';
import durgaSaptashatiChapter4 from '../src/data/stuti/durga-saptashati-chapter-4.json';
import durgaSaptashatiChapter5 from '../src/data/stuti/durga-saptashati-chapter-5.json';
import durgaSaptashatiChapter6 from '../src/data/stuti/durga-saptashati-chapter-6.json';
import durgaSaptashatiChapter7 from '../src/data/stuti/durga-saptashati-chapter-7.json';
import durgaSaptashatiChapter8 from '../src/data/stuti/durga-saptashati-chapter-8.json';
import durgaSaptashatiChapter9 from '../src/data/stuti/durga-saptashati-chapter-9.json';
import durgaSaptashatiChapter10 from '../src/data/stuti/durga-saptashati-chapter-10.json';
import durgaSaptashatiChapter11 from '../src/data/stuti/durga-saptashati-chapter-11.json';
import durgaSaptashatiChapter12 from '../src/data/stuti/durga-saptashati-chapter-12.json';
import durgaSaptashatiChapter13 from '../src/data/stuti/durga-saptashati-chapter-13.json';
import durgaDeviKavacham from '../src/data/kavacham/durga-devi-kavacham.json';
import durgaSaptashatiChapterOne from '../src/data/stuti/durga-saptashati-chapter-1.json';
import durgaKilak from '../src/data/stuti/durga-kilak-stotram.json';
import durgaArgala from '../src/data/stuti/durga-argala-stotram.json';
import hanumanBahuk from '../src/data/stuti/hanuman-bahuk.json';
import kalabhairavAshtakam from '../src/data/ashtakam/kalabhairav-ashtakam.json';
import shriSuktam from '../src/data/suktam/shri-suktam.json';
import adityaHridayam from '../src/data/stuti/aditya-hridayam.json';
import kanakadharaStotram from '../src/data/stuti/kanakadhara-stotram.json';
import gopalaStotram from '../src/data/stuti/gopala-stotram.json';
import lalitaSahasranama from '../src/data/stuti/lalita-sahasranama.json';
import { kathaCount } from '../src/data/katha-vachan';
import { garudPuranTotal, garudPuranReadingCount } from '../src/data/garud-puran';
import { bhagavatamVerseCount, bhagavatamReadingCount, bhagavatamSkandhaCount } from '../src/data/bhagavatam';
import kabirDohe from '../src/data/doha/kabir-bhakti-dohe.json';
import rahimDohe from '../src/data/doha/rahim-bhakti-dohe.json';
import { aartiIdByIndex, getAarti } from '../src/data/aarti';
import fs from 'node:fs';
import path from 'node:path';

import { achyutashtakamTotal, bhavaniAshtakamTotal, dattaAshtakamTotal, gangashtakamTotal, kalikaAshtakamTotal, lingashtakamTotal, madhurashtakamTotal, mahalakshmiAshtakamTotal, narasimhaAshtakamTotal, radhashtakamTotal, rudrashtakamTotal, shaniAshtakamTotal, subrahmanyaAshtakamTotal, suryaAshtakamTotal } from '../src/data/ashtakam';
import { bajrangBaanTotal } from '../src/data/bajrang-baan';
import { durgaChalisaCounts } from '../src/data/durga-chalisa';
import { durgaStotramTotal } from '../src/data/durga-stotram';
import { ganeshChalisaCounts } from '../src/data/ganesh-chalisa';
import { ganeshStotramTotal } from '../src/data/ganesh-stotram';
import { gayatriChalisaCounts } from '../src/data/gayatri-chalisa';
import { hanumanAshtakTotal } from '../src/data/hanuman-ashtak';
import { hanumanChalisaTotal } from '../src/data/hanuman-chalisa';
import { durgaKavachTotal, ganeshaKavachamTotal, ramaRakshaStotraTotal, shivaKavachamTotal } from '../src/data/kavacham';
import { khatuShyamChalisaCounts } from '../src/data/khatu-shyam-chalisa';
import { krishnaChalisaCounts } from '../src/data/krishna-chalisa';
import { krishnaStotramTotal } from '../src/data/krishna-stotram';
import { lakshmiChalisaCounts } from '../src/data/lakshmi-chalisa';
import { suryaChalisaCounts } from '../src/data/surya-chalisa';
import { shaniChalisaCounts } from '../src/data/shani-chalisa';
import { santoshiMataChalisaCounts } from '../src/data/santoshi-mata-chalisa';
import { kaliChalisaCounts } from '../src/data/kali-chalisa';
import { radhaChalisaCounts } from '../src/data/radha-chalisa';
import { vaishnoDeviChalisaCounts } from '../src/data/vaishno-devi-chalisa';
import { ramChalisaCounts } from '../src/data/ram-chalisa';
import { ramStutiTotal } from '../src/data/ram-stuti';
import { ramcharitmanasTotal } from '../src/data/ramcharitmanas';
import { saraswatiChalisaCounts } from '../src/data/saraswati-chalisa';
import { saraswatiStotramTotal } from '../src/data/saraswati-stotram';
import { shivChalisaCounts } from '../src/data/shiv-chalisa';
import { shivaStrotamTotal } from '../src/data/shiva-strotam';
import { durgaStutiArjunaTotal, krishnaStutiTotal, kuberaStotramTotal, navagrahaStotramTotal, parshuramStotramTotal } from '../src/data/stuti';
import { deviSuktamTotal, narayanaSuktamTotal, purushaSuktamTotal } from '../src/data/suktam';
import { sundarkandTotal } from '../src/data/sundarkand';
import { valmikiRamayanTotal } from '../src/data/valmiki-ramayan';
import { vishnuChalisaCounts } from '../src/data/vishnu-chalisa';
import { vishnuSahasranamaTotal } from '../src/data/vishnu-sahasranama';

/**
 * Regenerate `src/data/verseCounts.ts` from the corpora themselves.
 *
 * `texts.ts` needs 46 verse counts to render the library rows, and it used to
 * get them by importing 25 corpus modules — which dragged ~2 MB of scripture
 * onto the launch path to learn 46 integers. This script reads those integers
 * once, at build time, and writes them out as literals; `verseCountsIntegrity`
 * in the data tests re-reads the corpora and fails if any literal drifts.
 *
 * Run: npx tsx scripts/gen-verse-counts.mts
 */
const VALUES: readonly (readonly [string, number | Record<string, number>])[] = [
  ['durgaDeviKavachamTotal', durgaDeviKavacham.verses.length],
  ['durgaSaptashatiChapterOneTotal', durgaSaptashatiChapterOne.verses.length],
  ['durgaSaptashatiChapter2Total', durgaSaptashatiChapter2.verses.length],
  ['durgaSaptashatiChapter3Total', durgaSaptashatiChapter3.verses.length],
  ['durgaSaptashatiChapter4Total', durgaSaptashatiChapter4.verses.length],
  ['durgaSaptashatiChapter5Total', durgaSaptashatiChapter5.verses.length],
  ['durgaSaptashatiChapter6Total', durgaSaptashatiChapter6.verses.length],
  ['durgaSaptashatiChapter7Total', durgaSaptashatiChapter7.verses.length],
  ['durgaSaptashatiChapter8Total', durgaSaptashatiChapter8.verses.length],
  ['durgaSaptashatiChapter9Total', durgaSaptashatiChapter9.verses.length],
  ['durgaSaptashatiChapter10Total', durgaSaptashatiChapter10.verses.length],
  ['durgaSaptashatiChapter11Total', durgaSaptashatiChapter11.verses.length],
  ['durgaSaptashatiChapter12Total', durgaSaptashatiChapter12.verses.length],
  ['durgaSaptashatiChapter13Total', durgaSaptashatiChapter13.verses.length],
  ['durgaKilakTotal', durgaKilak.verses.length],
  ['durgaArgalaTotal', durgaArgala.verses.length],
  ['hanumanBahukTotal', hanumanBahuk.verses.length],
  ['kalabhairavAshtakamTotal', kalabhairavAshtakam.verses.length],
  ['shriSuktamTotal', shriSuktam.verses.length],
  ['kanakadharaStotramTotal', kanakadharaStotram.verses.length],
  ['gopalaStotramTotal', gopalaStotram.verses.length],
  ['lalitaSahasranamaTotal', lalitaSahasranama.verses.length],
  ['adityaHridayamTotal', adityaHridayam.verses.length],
  ['kabirBhaktiDoheTotal', kabirDohe.verses.length],
  ['rahimBhaktiDoheTotal', rahimDohe.verses.length],
  ['aartiVerseCounts', Object.fromEntries(aartiIdByIndex.map((id, index) => [id, getAarti(index).verses.length]))],
  ['achyutashtakamTotal', achyutashtakamTotal],
  ['bajrangBaanTotal', bajrangBaanTotal],
  ['bhavaniAshtakamTotal', bhavaniAshtakamTotal],
  ['dattaAshtakamTotal', dattaAshtakamTotal],
  ['deviSuktamTotal', deviSuktamTotal],
  ['durgaChalisaCounts', durgaChalisaCounts],
  ['durgaKavachTotal', durgaKavachTotal],
  ['durgaStotramTotal', durgaStotramTotal],
  ['durgaStutiArjunaTotal', durgaStutiArjunaTotal],
  ['ganeshChalisaCounts', ganeshChalisaCounts],
  ['ganeshStotramTotal', ganeshStotramTotal],
  ['ganeshaKavachamTotal', ganeshaKavachamTotal],
  ['gangashtakamTotal', gangashtakamTotal],
  ['garudPuranTotal', garudPuranTotal],
  ['kathaCount', kathaCount],
  ['garudPuranReadingCount', garudPuranReadingCount],
  ['bhagavatamVerseCount', bhagavatamVerseCount],
  ['bhagavatamReadingCount', bhagavatamReadingCount],
  ['bhagavatamSkandhaCount', bhagavatamSkandhaCount],
  ['gayatriChalisaCounts', gayatriChalisaCounts],
  ['hanumanAshtakTotal', hanumanAshtakTotal],
  ['hanumanChalisaTotal', hanumanChalisaTotal],
  ['kalikaAshtakamTotal', kalikaAshtakamTotal],
  ['khatuShyamChalisaCounts', khatuShyamChalisaCounts],
  ['krishnaChalisaCounts', krishnaChalisaCounts],
  ['krishnaStotramTotal', krishnaStotramTotal],
  ['krishnaStutiTotal', krishnaStutiTotal],
  ['kuberaStotramTotal', kuberaStotramTotal],
  ['lakshmiChalisaCounts', lakshmiChalisaCounts],
  ['suryaChalisaCounts', suryaChalisaCounts],
  ['vaishnoDeviChalisaCounts', vaishnoDeviChalisaCounts],
  ['shaniChalisaCounts', shaniChalisaCounts],
  ['santoshiMataChalisaCounts', santoshiMataChalisaCounts],
  ['kaliChalisaCounts', kaliChalisaCounts],
  ['radhaChalisaCounts', radhaChalisaCounts],
  ['lingashtakamTotal', lingashtakamTotal],
  ['madhurashtakamTotal', madhurashtakamTotal],
  ['mahalakshmiAshtakamTotal', mahalakshmiAshtakamTotal],
  ['narasimhaAshtakamTotal', narasimhaAshtakamTotal],
  ['narayanaSuktamTotal', narayanaSuktamTotal],
  ['navagrahaStotramTotal', navagrahaStotramTotal],
  ['parshuramStotramTotal', parshuramStotramTotal],
  ['purushaSuktamTotal', purushaSuktamTotal],
  ['radhashtakamTotal', radhashtakamTotal],
  ['ramChalisaCounts', ramChalisaCounts],
  ['ramStutiTotal', ramStutiTotal],
  ['ramaRakshaStotraTotal', ramaRakshaStotraTotal],
  ['ramcharitmanasTotal', ramcharitmanasTotal],
  ['rudrashtakamTotal', rudrashtakamTotal],
  ['saraswatiChalisaCounts', saraswatiChalisaCounts],
  ['saraswatiStotramTotal', saraswatiStotramTotal],
  ['shaniAshtakamTotal', shaniAshtakamTotal],
  ['shivChalisaCounts', shivChalisaCounts],
  ['shivaKavachamTotal', shivaKavachamTotal],
  ['shivaStrotamTotal', shivaStrotamTotal],
  ['subrahmanyaAshtakamTotal', subrahmanyaAshtakamTotal],
  ['sundarkandTotal', sundarkandTotal],
  ['suryaAshtakamTotal', suryaAshtakamTotal],
  ['valmikiRamayanTotal', valmikiRamayanTotal],
  ['vishnuChalisaCounts', vishnuChalisaCounts],
  ['vishnuSahasranamaTotal', vishnuSahasranamaTotal],
];

const header = `// GENERATED by scripts/gen-verse-counts.mts — do not edit by hand.
//
// Verse counts for the library rows in \`texts.ts\`, lifted out of the corpora so
// that reading a row's subtitle does not evaluate the corpus behind it. The
// numbers are checked against the real payloads by
// \`src/data/__tests__/verseCounts.test.ts\`, so a corpus edit that changes a
// count fails the build until this file is regenerated.
`;

const body = VALUES.map(([name, value]) =>
  `export const ${name} = ${JSON.stringify(value)} as const;`
).join('\n');

const out = path.resolve(import.meta.dirname, '../src/data/verseCounts.ts');
fs.writeFileSync(out, `${header}\n${body}\n`, 'utf8');
console.log(`wrote ${VALUES.length} counts to ${path.relative(process.cwd(), out)}`);

