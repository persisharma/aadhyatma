// Run in an empty output directory. See README.md for the two arguments.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mobile = path.resolve(process.argv[2]);
const web = path.resolve(process.argv[3]);
const esbuild = require(path.join(mobile, 'node_modules/esbuild'));
const adapters = {
  '@react-native-async-storage/async-storage': `
    const saved = JSON.stringify({ 'bhagavad-gita::2': {
      sourceId: 'bhagavad-gita', chapter: 2, verseIndex: 11, updatedAt: 100
    } });
    let reads = 0;
    export default {
      async getItem(key) {
        if (key === '@vedansh/read-coverage') return '{}';
        if (key === '@vedansh/font-scale') return new URLSearchParams(location.search).get('size');
        if (key !== '@vedansh/reading-progress') return null;
        if (++reads <= 3) throw Error('Simulated unavailable storage');
        return saved;
      },
      async setItem() {}
    };
  `,
  'react-native-safe-area-context': "export { View as SafeAreaView } from 'react-native';",
  '@react-navigation/native': `
    import React from 'react';
    export const NavigationContext = React.createContext(null), useIsFocused = () => true;
  `,
  'expo-linear-gradient': `
    import React from 'react';
    import { View } from 'react-native';
    export function LinearGradient({ colors, start, end, locations, style, ...props }) {
      const angle = end?.x > 0 ? '135deg' : '180deg';
      return <View {...props} style={[style, {backgroundImage: 'linear-gradient(' + angle + ',' + colors.join(',') + ')'}]} />;
    }
  `,
  '@/utils/backgroundAssetCache': `
    export const subscribeBackgroundAsset = (request, done) => { done(null); return () => {}; };
    export const evictBackgroundAsset = () => {};
  `,
  '@/utils/shareVerse': 'export const useShare = () => ({ busy: false, share: () => {} });',
};

async function render() {
  await esbuild.build({
    stdin: {
      resolveDir: mobile, loader: 'tsx', contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { GitaStyleChapters } from '@/screens/GitaChaptersIndexScreen';
        import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
        import { GitaLanguageProvider } from '@/data/gita/language';
        import { FontScaleProvider } from '@/contexts/FontScaleContext';
        import { ThemeProvider } from '@/theme/ThemeContext';
        const lang = new URLSearchParams(location.search).get('lang') || 'en';
        const open = p => alert('Chapter ' + p.chapter + ' · Verse ' + (p.initialIndex + 1));
        createRoot(document.getElementById('root')).render(
          <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}>
            <ReadingProgressProvider><GitaStyleChapters onBack={() => history.back()} onOpenChapter={open} /></ReadingProgressProvider>
          </GitaLanguageProvider></ThemeProvider></FontScaleProvider>
        );
      `,
    },
    jsx: 'automatic', bundle: true, minify: true, outfile: 'preview.js',
    define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"', 'process.env.EXPO_PUBLIC_R2_BASE_URL': 'undefined' },
    resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'],
    alias: { react: path.join(web, 'react'), 'react-dom': path.join(web, 'react-dom'),
      'react-native': path.join(web, 'react-native-web/dist'), '@': path.join(mobile, 'src'), '@assets': path.join(mobile, 'assets') },
    loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.txt': 'text', '.mp3': 'empty', '.m4a': 'empty' },
    plugins: [{ name: 'browser-preview', setup(build) {
      build.onResolve({ filter: /.*/ }, ({path}) => Object.hasOwn(adapters, path) ? { path, namespace: 'adapter' } : undefined);
      build.onLoad({ filter: /.*/, namespace: 'adapter' }, ({path}) => ({ contents: adapters[path], loader: 'tsx', resolveDir: mobile }));
    } }],
  });
  const fontRoot = path.join(mobile, 'node_modules/@expo-google-fonts');
  const fonts = fs.readdirSync(fontRoot).flatMap(family => {
    const dir = path.join(fontRoot, family);
    return fs.readdirSync(dir, { recursive: true }).filter(file => file.endsWith('.ttf')).map(file =>
      `@font-face{font-family:"${path.basename(file, '.ttf')}";src:url("${pathToFileURL(path.join(dir, file))}")}`);
  });
  fs.writeFileSync('index.html', `<!doctype html><meta charset="utf-8"><title>Reading position recovery</title>
    <meta name="viewport" content="width=device-width,initial-scale=1"><style>${fonts.join('\n')}
    html,body,#root{height:100%;margin:0;display:flex;flex-direction:column}</style><div id="root"></div>
    <script>window.process={env:{}}</script><script src="preview.js"></script>`);
}
render().catch(error => { console.error(error); process.exitCode = 1; });
