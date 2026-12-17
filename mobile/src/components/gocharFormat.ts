import type { Lang } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';

export const GOCHAR_GREEN = '#296550';
export const gocharLabel = (lang: Lang) => contentByLang(lang, 'गोचर', 'Gochar');

export function formatIndiaDate(at: Date, lang: Lang, year = true) {
  return at.toLocaleDateString(`${lang}-IN`, {
    day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'Asia/Kolkata',
  });
}

export function gocharDate(at: Date, lang: Lang) {
  return `${formatIndiaDate(at, lang)} · 06:00 IST`;
}

/** Keep the calculated sign even in its final fraction of an arcminute. */
export function gocharDegrees(degreeInRashi: number) {
  const minutes = Math.floor(degreeInRashi * 60);
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}′`;
}
