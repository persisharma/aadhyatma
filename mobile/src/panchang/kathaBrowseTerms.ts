import { EKADASHI_RULES } from './festivals';
import { sankashtiReadings } from './monthlyKatha';
import { LUNAR_MONTH_NAMES_EN, LUNAR_MONTH_NAMES_HI } from './names';

const month = (index: number) => [LUNAR_MONTH_NAMES_EN[index], LUNAR_MONTH_NAMES_HI[index]];
const terms = new Map<string, string[]>();
const dark = ['Krishna', 'कृष्ण', 'waning'];
const bright = ['Shukla', 'शुक्ल', 'waxing'];
const fourth = ['Chauth', 'चौथ', 'Chaturthi', 'चतुर्थी'];
for (const [index, reading] of sankashtiReadings.entries()) {
  terms.set(reading.id, [...month(index), ...month((index + 11) % 12), ...dark, ...fourth]);
}
for (const rule of EKADASHI_RULES) {
  const amanta = rule.lunarMonth! - 1;
  const waning = rule.paksha === 'krishna';
  const id = rule.id === 'putrada-ekadashi' && amanta === 9 ? 'pausha-putrada-ekadashi-katha' : rule.kathaId!;
  terms.set(id, [...month(amanta), ...month((amanta + (waning ? 1 : 0)) % 12), ...(waning ? dark : bright),
    'Ekadasi', 'Gyaras', 'ग्यारस', ...(rule.searchTerms ?? [])]);
}
terms.get('ganadhipa-sankashti-katha')!.push('Margsheesh', 'Agahan', 'अगहन', 'मगसर');
terms.get('heramba-sankashti-katha')!.push('Bhadon', 'Bhado', 'भादों');
terms.set('ganesha-parikrama-katha', [...fourth, ...bright, 'Vinayaka', 'विनायक']);
terms.set('krichchhra-vinayaka-katha', [...fourth, ...bright, ...month(8), 'Margsheesh', 'मार्गशीष']);
terms.set('ganesha-chaturthi-vrat-katha', [...fourth, ...bright, ...month(5), 'Siddhivinayaka', 'सिद्धिविनायक']);
terms.set('bol-choth-ghaunlo-katha', [...fourth, ...dark, ...month(4), ...month(5), 'Bol Choth', 'Bolchoth', 'બોળ ચોથ', 'બોળચોથ', 'ઘઉંલો', 'શ્રાવણ', 'Bahula']);
terms.set('bahula-chauth-katha', [...fourth, ...dark, ...month(5), ...month(4), 'Bol Choth', 'बहुला']);
terms.set('karwa-chauth-vrat-katha', [...fourth, ...dark, ...month(7), ...month(6), 'Karva']);
terms.set('sakat-chauth-vrat-katha', [...fourth, ...dark, ...month(10), ...month(9), 'Tilkut', 'तिलकुट']);
terms.set('vibhuvana-sankashti-katha', [...fourth, ...dark, 'Adhik', 'अधिक']);
terms.set('padmini-ekadashi-katha', [...bright, 'Adhik', 'अधिक', 'Purushottama']);
terms.set('parama-ekadashi-katha', [...dark, 'Adhik', 'अधिक', 'Purushottama']);
terms.set('satyanarayana-vrat-katha', ['Purnima', 'Poornima', 'पूर्णिमा']);
terms.set('vat-savitri-vrat-katha', [...month(2), 'Vat Purnima', 'वट पूर्णिमा', 'Vat Amavasya']);

export function kathaBrowseTerms(id: string): string {
  return terms.get(id)?.join(' ') ?? '';
}
