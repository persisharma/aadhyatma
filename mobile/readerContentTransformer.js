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
    if (collection.source?.referenceUrls) collection.source.referenceUrls = [];
    for (const citation of collection.sources ?? []) delete citation.url;
    return Buffer.from(JSON.stringify(collection));
  }
  if (/(?:^|\/)src\/(?:data\/(?:gita-saar\/stories|daan\/kathas)|panchang\/kathaContent\/entries\/ganesha-parikrama-katha)\.ts$/.test(path)) {
    return Buffer.from(data.toString('utf8').replace(/(['"])https?:\/\/[^'"\s]+\1/g, "''"));
  }
  return data;
}

exports.readerContent = readerContent;
exports.transform = (config, root, filename, data, options) => {
  let source = readerContent(filename, data);
  if (config.packRuntime && !options.dev && options.platform === 'android' && filename.endsWith('.ts')) {
    source = require('./protection/transform').transform(filename, source,
      Buffer.from(process.env.VEDANSH_PACK_KEY, 'hex'));
  }
  return require(config.expoWorkerPath).transform(config, root, filename, source, options);
};
