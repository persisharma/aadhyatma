// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');
const { valmikiCorpusDelivery, corpusSourceRequest } = require('./corpusDelivery');

const config = getDefaultConfig(__dirname);
config.transformer.expoWorkerPath = config.transformerPath;
config.transformerPath = require.resolve('./readerContentTransformer');
// Rebuild cached modules when the editorial filter changes, even if their
// underlying manuscript files have not changed since the previous export.
const readerVersion = require('node:crypto').createHash('sha256')
  .update(require('node:fs').readFileSync(config.transformerPath)).digest('hex');
config.cacheVersion = `${config.cacheVersion}-reader-${readerVersion}`;

// An optional, local review pack is projected only for dev requests. Keep
// the pack outside the app tree so Metro never bundles raw draft files.
if (process.env.VEDANSH_REGIONAL_PREVIEW) {
  const pack = require('./scripts/regionalPreview.cjs').loadPreview(process.env.VEDANSH_REGIONAL_PREVIEW);
  config.transformer.regionalPreview = pack;
  config.cacheVersion += '-regional-' + pack.version;
}

// The Valmiki Ramayan corpus can ship as bundled ASSET files (`assets/valmiki-ramayan/*.txt`,
// written by `scripts/build-valmiki-assets.mjs`) instead of as JS: 27 MB that would otherwise be
// compiled into the Hermes bundle and re-downloaded by every OTA update. Metro decides
// "asset or source" by extension alone, so the extension has to be registered here.
config.resolver.assetExts.push('txt');

// Whether THIS bundle reads those files or carries the corpus itself follows the app version it
// is built for (`corpusDelivery.js`): a runtime whose store binary does not embed the parts keeps
// the corpus in the bundle, so an OTA from the latest branch never breaks an older build. The
// corpus module asks for `./corpusSource`; for such a runtime that one request is answered by
// `corpusSource.inbundle.ts`, and the part files never enter the graph.
const delivery = valmikiCorpusDelivery(require('./app.json').expo.version);
// Generate once before Metro crawls the tree, so the content-addressed file
// exists on clean CI/EAS exports too. Dev and tests use live reader data.
const searchFile = process.env.NODE_ENV === 'production'
  ? require('node:child_process').execFileSync(process.execPath,
      ['--import', 'tsx', require.resolve('./scripts/build-search.ts')],
      { cwd: __dirname, encoding: 'utf8' }).trim()
  : null;
const resolveBefore = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (searchFile && !context.dev && moduleName === './searchSnapshot' &&
      context.originModulePath.replace(/\\/g, '/').endsWith('/src/data/searchIndex.ts')) {
    return { type: 'sourceFile', filePath: searchFile };
  }
  if (process.env.VEDANSH_DARSHAN_E2E === '1' && context.dev) {
    const path = require('node:path');
    if (moduleName === './ChannelYouTubeFrame' && context.originModulePath.endsWith('/components/video/DockedYouTubePlayer.tsx'))
      return { type: 'sourceFile', filePath: path.join(__dirname, '.maestro/fixtures/darshan-error-frame.tsx') };
    if (moduleName === '@/video/darshanSource')
      return { type: 'sourceFile', filePath: path.join(__dirname, '.maestro/fixtures/darshan-source.ts') };
  }
  // A preview must read the JSON masters, not the store binary's prebuilt parts.
  const preview = context.dev === true && config.transformer.regionalPreview;
  const request = corpusSourceRequest(preview ? 'bundle' : delivery, context.originModulePath, moduleName);
  return (resolveBefore ?? context.resolveRequest)(context, request, platform);
};

module.exports = config;
