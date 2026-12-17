const { Buffer } = require('node:buffer');
// Metro reads the same source files as the editorial checks. Remove review
// metadata BEFORE Expo generates modules, including for offline and OTA builds.
const readerJson = /(?:^|\/)src\/data\/(bhagavatam|bhagavat-saptah|katha-vachan|ramcharitmanas|sundarkand|ram-stuti)\/.*\.json$/;
const external = /(?:https?:|www\.|\b[\w-]+\.(?:org|com|io|net|in)\/)/i;

function readerContent(filename, data) {
  const path = filename.replace(/\\/g, '/');
  if (readerJson.test(path) || /(?:^|\/)src\/data\/ashtakam\/rudrashtakam\.json$/.test(path)) {
    const payload = JSON.parse(data.toString('utf8'));
    if (payload.source?.attribution) {
      // Keep the credit, licence name and adaptation note, without a web address.
      const { attribution, license, notes } = payload.source;
      if (license !== 'https://creativecommons.org/licenses/by-sa/4.0/') {
        throw new Error('Review the licence before bundling ' + path);
      }
      payload.credit = { attribution, license: 'CC BY-SA 4.0', notes };
    }
    delete payload.source;
    for (const story of payload.stories ?? []) delete story.sourceUrl;
    const content = JSON.stringify(payload);
    if (external.test(content)) throw new Error('External link in reader content: ' + path);
    return Buffer.from(content);
  }
  // These other editorial collections cite some of the very same pages.
  // They use passage IDs for navigation. Never rewrite app or media endpoints.
  if (/(?:^|\/)src\/data\/(?:kidsStories\/[^/]+|suvichar-content\/catalogue)\.json$/.test(path)) {
    const collection = JSON.parse(data.toString('utf8'));
    delete collection.source;
    delete collection.sourceNote;
    for (const citation of collection.sources ?? []) delete citation.url;
    return Buffer.from(JSON.stringify(collection));
  }
  if (/(?:^|\/)src\/data\/comicBooks\/[^/]+\.json$/.test(path)) {
    const { title, episodes, pages, panelCount } = JSON.parse(data.toString('utf8'));
    return Buffer.from(JSON.stringify({ title, episodes, pages, panelCount }));
  }
  if (/(?:^|\/)src\/data\/.*\.json$/.test(path) &&
      (data.includes('"referenceUrls"') || data.includes('"canonicalEditionUrls"'))) {
    const projected = JSON.parse(data.toString('utf8'), (key, value) => {
      if (key !== 'source' || !(value?.referenceUrls || value?.canonicalEditionUrls)) return value;
      if (value.attribution || value.license) return { attribution: value.attribution, license: value.license };
      // Keep scripture identity for sharing and the distinct-family check for Garud Puran.
      if (path.includes('/garud-puran/')) {
        const { citeHi, citeEn, independentSourceFamilies } = value;
        return { citeHi, citeEn, independentSourceFamilies: independentSourceFamilies.map(
          family => independentSourceFamilies.indexOf(family)) };
      }
      if (path.includes('/doha/')) return { referenceUrls: [] };
      return undefined;
    });
    const content = JSON.stringify(projected);
    if (/https?:\/\/|www\./i.test(content)) throw new Error('External link in reader content: ' + path);
    return Buffer.from(content);
  }
  // Parse only editorial modules. Preserve functional URLs such as the donation
  // destination and the live stream resolver, even in files with research URLs.
  // Customs (src/data/pratha) list the sources opened for each story; none is a hand-off.
  if (/(?:^|\/)src\/(?:panchang|data\/(?:gita-saar|vidhi|pitru|theerth|vastu|daan|darshan|video|pratha))\/.*\.ts$/.test(path) &&
      (data.includes('http') || data.includes('verificationNote') || data.includes('referenceUrls'))) {
    const ts = require('typescript');
    const text = data.toString('utf8');
    const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const edits = [];
    const media = /\/data\/(?:darshan|video)\//.test(path);
    function visit(node) {
      if (ts.isPropertyAssignment(node)) {
        const field = node.name.text;
        if (field === 'officialUrl' || field === 'livePage') return;
        if (field === 'source' && ts.isObjectLiteralExpression(node.initializer) &&
            node.initializer.properties.some(p => p.name?.text === 'referenceUrls') &&
            node.initializer.properties.every(p => ['verificationNote', 'referenceUrls', 'retrievedOn', 'variantNote'].includes(p.name?.text))) {
          edits.push([node.initializer.getStart(file), node.initializer.end, 'null']);
          return;
        }
        if (field === 'referenceUrls' || field === 'sourceUrls') {
          edits.push([node.initializer.getStart(file), node.initializer.end, '[]']);
          return;
        }
        if (field === 'sourceUrl' || field === 'verificationNote' ||
            (field === 'notes' && node.parent.properties.some(p => p.name?.text === 'referenceUrls'))) {
          edits.push([node.initializer.getStart(file), node.initializer.end, "''"]);
          return;
        }
      }
      if (!media && (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) &&
          /(?:^https?:\/\/|^www\.|drikpanchang\.com\/|^\d{4}-\d{2}-\d{2}: DRAFT — NOT VERIFIED)/i.test(node.text ?? node.head.text)) {
        edits.push([node.getStart(file), node.end, "''"]);
        return;
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
    let result = text;
    for (const [start, end, replacement] of edits.reverse()) {
      result = result.slice(0, start) + replacement + result.slice(end);
    }
    return Buffer.from(result);
  }
  return data;
}

exports.readerContent = readerContent;
exports.transform = (config, root, filename, data, options) => {
  const input = options.dev === true && config.regionalPreview
    ? require('./scripts/regionalPreview.cjs').previewContent(config.regionalPreview, filename, data, true)
    : data;
  let source = readerContent(filename, input);
  if (config.packRuntime && !options.dev && options.platform === 'android' && filename.endsWith('.ts')) {
    source = require('./protection/transform').transform(filename, source,
      Buffer.from(process.env.VEDANSH_PACK_KEY, 'hex'));
  }
  return require(config.expoWorkerPath).transform(config, root, filename, source, options);
};
