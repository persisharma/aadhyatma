// The meaning of a preview verse in a page's language: the app's own meaning for that
// language (meaningHi … meaningTe in preview-content.json, copied from main with their
// sources noted there), or the English meaning where the app has none.
export function meaningOf(row, lang) {
  return row[`meaning${lang[0].toUpperCase()}${lang.slice(1)}`] || row.meaningEn;
}
