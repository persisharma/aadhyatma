import content from './content.json';
import {experiences} from './experience';
import {knowledgeText} from './knowledge';
import { normalize } from '@/data/searchNormalize';
import { toGujarati, toKannada, toTelugu } from '@/utils/transliterate';
export type Pair = readonly [string,string];
export type SanatanTopic = { id:string; name:Pair; title:Pair; question:Pair; group:Pair; pages:readonly Pair[]; pageTitles?:readonly Pair[]; refs:readonly string[]; kind:string; aliases:readonly string[]; status:'published'|'draft' };
export type SanatanSource = {title:string;edition:string;location:string};
function pair(value: string[]): Pair {
 if (value.length !== 2) throw Error('Expected Hindi and English content');
 return [value[0], value[1]];
}
const topics: readonly SanatanTopic[] = content.topics.map(topic => ({
 ...topic, name: pair(topic.name), title: pair(topic.title), question: pair(topic.question),
 group: pair(topic.group), pages: topic.pages.map(pair),
 pageTitles: 'pageTitles' in topic && Array.isArray(topic.pageTitles) ? topic.pageTitles.map(pair) : undefined,
 status: topic.status === 'published' ? 'published' : 'draft',
}));
export const sanatanSources:Readonly<Record<string,SanatanSource>>=content.sources;
export const SANATAN_PAGE_TITLES:readonly Pair[]=[['पहचान','Introduction'],['चित्र से समझें','Explore visually'],['संदर्भ और भिन्नता','Context & variations']];
export const getSanatanPageTitles=(topic:SanatanTopic)=>topic.pageTitles??SANATAN_PAGE_TITLES;
export const getSanatanTopics=()=>topics.filter(t=>t.status==='published');
export const getSanatanTopic=(id:string)=>getSanatanTopics().find(t=>t.id===id);
// Build a small concept index once, behind the existing lazy section boundary.
// Prose is deliberately not duplicated/transliterated into an unbounded full-text corpus.
type SearchMatch={topic:SanatanTopic;page:number};
// Additional spoken spellings. Keep reviewed lesson content and page-specific matches intact.
const spoken: Readonly<Record<string, readonly string[]>> = {
  symbols: ['swastick', 'svastik', 'svastika', 'swastik', 'swastika', 'swasthik'],
  graha: ['nav grah', 'nav graha', 'nau grah'], dikpal: ['dikpaal', 'digpal', 'dash disha'],
  thirty: ['33 koti devata', 'taintees koti'], forms: ['das avatar', 'dash avtar', 'dashavtar'],
  elements: ['panch tatva', 'panch tatwa'], temples: ['garbh griha'], rishis: ['gaargi'],
};
const searchDocuments=topics.filter(t=>t.status==='published').map(topic=>{
 const fields=[...topic.name,...topic.title,...topic.question,...topic.aliases,...(spoken[topic.id] ?? []),topic.id];
 const expand=(values:readonly string[])=>[...new Set(values.flatMap(v=>/[\u0900-\u097F]/.test(v)?[v,toGujarati(v),toKannada(v),toTelugu(v)]:[v]).map(normalize))];
 return {topic,fields:expand(fields),pages:topic.pages.map((_,page)=>expand([
  ...(topic.pageTitles?.[page]??[]),
  ...(page===0?(experiences[topic.id]?.terms??[]).flatMap(t=>[...t.name]):[]),
 ]))};
});
export function searchSanatanMatches(query:string, display?: (pair: Pair) => string):SearchMatch[]{
 const q=normalize(query.trim());if(!q)return getSanatanTopics().map(topic=>({topic,page:0}));
 const words=q.split(/\s+/).filter(w=>w.length>1&&!['kyu','kyon','kya','hai','hain','why','what','is','are','the','in','of'].includes(w));
 const score=(fields:readonly string[])=>fields.reduce((n,k)=>Math.max(n,k===q?100:k.includes(q)?80:words.length&&words.every(w=>k.includes(w))?60:0),0);
 return searchDocuments.map(({topic,fields,pages})=>{
  let best=score(fields),page=0;
  pages.forEach((p,i)=>{
    const title = topic.pageTitles?.[i];
    const value = score(display && title && title[0] !== title[1] ? [...p, normalize(display(title))] : p);
    if(value>best){best=value;page=i;}
  });
  // Keep page-specific hits when they tie the visible title. The hub supplies
  // its current labels without loading a regional edition at index creation.
  if (display) {
    const visibleScore = score([normalize(display(topic.name)), normalize(display(topic.title))]);
    if (visibleScore > best) { best = visibleScore; page = 0; }
  }
  return {topic,page,score:best};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(({topic,page})=>({topic,page}));
}
export function searchSanatanTopics(query:string):SanatanTopic[]{return searchSanatanMatches(query).map(x=>x.topic);}
const narrated=new Map<string,readonly Pair[]>();
/** Same definitions and complete rosters as the visible educational components. */
export function getSanatanReadingPages(topic:SanatanTopic):readonly Pair[]{
 const cached=narrated.get(topic.id);if(cached)return cached;
 const experience=experiences[topic.id];
 const pages=topic.pages.map((p,i):Pair=>{
  const supplement=knowledgeText(topic.id,i);
  const terms=i===0&&experience?experience.terms.map(t=>[t.name[0]+': '+t.meaning[0],t.name[1]+': '+t.meaning[1]] as Pair):[];
  const extra=[...(i===0&&experience?[experience.answer]:[]),p,...terms,...(supplement?[supplement]:[]),...(i===topic.pages.length-1&&experience?[experience.takeaway]:[])];
  return [extra.map(x=>x[0]).join('\n\n'),extra.map(x=>x[1]).join('\n\n')];
 });narrated.set(topic.id,pages);return pages;
}
export function validSanatanPage(id:string,page:number){const t=getSanatanTopic(id);return !!t&&Number.isInteger(page)&&page>=0&&page<t.pages.length;}

// Approximate reading time, including the open page. Cache only the two authored texts.
const wordCounts = new Map<string, number[]>();
export function readingMinutes(topic: SanatanTopic, english: boolean, from = 0) {
  const key = topic.id + (english ? ':en' : ':hi');
  let counts = wordCounts.get(key);
  if (!counts) {
    counts = getSanatanReadingPages(topic).map(pair => pair[english ? 1 : 0].trim().split(/\s+/).length);
    wordCounts.set(key, counts);
  }
  return Math.max(1, Math.ceil(counts.slice(from).reduce((n, count) => n + count, 0) / 150));
}
