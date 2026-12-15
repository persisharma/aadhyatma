import type { Lang } from './gita/language';
import type { SearchResults, SearchSectionEntry } from './searchIndex';
import { normalize, rankAny, MatchRank } from './searchNormalize';

// Only existing, non-destructive destinations. Never index personal entries,
// reminders, note text or saved searches. Keep the manuscript snapshot unchanged.
const tools = [
  ['RoutineToday','आज की साधना','Today’s practice','આજની સાધના','ಇಂದಿನ ಸಾಧನೆ','आजची साधना','నేటి సాధన','daily practice','aaj ki sadhana'],
  ['RoutineList','मेरी दिनचर्या','My routines','મારી દિનચર્યા','ನನ್ನ ದಿನಚರಿ','माझी दिनचर्या','నా దినచర్య','routine','daily routine','dincharya'],
  ['SadhanaPrograms','संकल्प','Sankalp','સંકલ્પ','ಸಂಕಲ್ಪ','संकल्प','సంకల్పం','sankalpa','sadhana'],
  ['Wishlist','सहेजे गए श्लोक','Saved verses','સાચવેલા શ્લોકો','ಉಳಿಸಿದ ಶ್ಲೋಕಗಳು','जतन केलेले श्लोक','సేవ్ చేసిన శ్లోకాలు','bookmarks','wishlist','private notes'],
  ['MyVrat','मेरे व्रत','My Vrat','મારા વ્રત','ನನ್ನ ವ್ರತಗಳು','माझी व्रते','నా వ్రతాలు','mere vrat','followed festivals'],
  ['Reminders','स्मरण','Reminder centre','સ્મરણ','ಜ್ಞಾಪನೆಗಳು','स्मरणपत्रे','రిమైండర్లు','notifications','reminders','reminder center'],
  ['JapamAlarms','जप अलार्म','Japam alarms','જપ અલાર્મ','ಜಪ ಅಲಾರಂ','जप अलार्म','జపం అలారాలు','japa alarm','jap alarm'],
  ['Backup','बैकअप और पुनर्स्थापना','Backup and restore','બૅકઅપ અને પુનઃસ્થાપન','ಬ್ಯಾಕಪ್ ಮತ್ತು ಮರುಸ್ಥಾಪನೆ','बॅकअप आणि पुनर्संचय','బ్యాకప్ మరియు పునరుద్ధరణ','restore','backup'],
  ['WidgetGallery','विजेट','Widgets','વિજેટ','ವಿಜೆಟ್‌ಗಳು','विजेट','విడ్జెట్‌లు','widget gallery'],
  ['PitruSmaranList','पितृ स्मरण','Pitru Smaran','પિતૃ સ્મરણ','ಪಿತೃ ಸ್ಮರಣೆ','पितृ स्मरण','పితృ స్మరణ','pitra smaran','shraddha'],
  ['PitruPakshaOverview','पितृ पक्ष','Pitru Paksha','પિતૃ પક્ષ','ಪಿತೃ ಪಕ್ಷ','पितृपक्ष','పితృ పక్షం','pitra paksha','pitru paksh'],
] as const;
const languageColumn = { hi:1, en:2, gu:3, kn:4, mr:5, te:6 } as const;
const directory = tools.map(row => ({ row, fields: row.slice(1).map(normalize), id: 'tool:' + row[0] }));
export function searchDestination(id: string) {
  return directory.find(tool => tool.id === id)?.row[0];
}
export function withTools(results: SearchResults, lang: Lang): SearchResults {
  const q = normalize(results.query);
  if (q.length < 2) return results;
  const sections = results.sections.slice();
  for (const { row, fields, id } of directory) {
    const rank = rankAny(fields, q);
    if (rank !== MatchRank.EXACT && rank !== MatchRank.PREFIX) continue;
    const label = row[languageColumn[lang]];
    const entry: SearchSectionEntry = {
      type:'section', id, sourceId:id, displayHi:label, displayEn:row[2],
      displayGu:row[3], displayKn:row[4], subtitleHi:lang === 'hi' ? row[2] : row[1],
      thumb:'', norm:fields.join(' '), fieldsNorm:fields,
    };
    sections.push({ entry, rank });
  }
  return { ...results, sections:sections.sort((a,b) => a.rank - b.rank) };
}
