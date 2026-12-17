import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { View } from 'react-native';
import { GitaLanguageProvider } from '../../src/data/gita/language';
import { FontScaleProvider, useFontScale } from '../../src/contexts/FontScaleContext';
import { ThemeProvider } from '../../src/theme/ThemeContext';
import { KundaliChartViews } from '../../src/components/KundaliChartViews';
import { KundaliExplorer } from '../../src/components/KundaliLearning';
import { syntheticLearningChart } from '../../src/panchang/__tests__/fixtures/learningChart';

const params = new URLSearchParams(location.search);
const lang = (params.get('lang') || 'hi');
const mode = params.get('view') === 'grahas' ? 'grahas' : 'chart';
const chart = syntheticLearningChart(true);

function Preview() {
  const [origin, onOrigin] = React.useState('lagna');
  const [layout, onLayout] = React.useState('north');
  const [overlay, onOverlay] = React.useState(false);
  const { scale, setScale, isLoading } = useFontScale();
  const size = params.get('size') === 'L' ? 'L' : 'M';
  useEffect(() => { if (!isLoading) setScale(size); }, [isLoading, size, setScale]);
  useEffect(() => { document.documentElement.dataset.ready = !isLoading && scale === size ? 'true' : 'false'; }, [isLoading, scale, size]);
  if (params.get('view') === 'comparison') {
    return <View style={{ padding: 18 }}>
      <KundaliChartViews chart={chart} at={new Date('2026-12-17T00:30:00Z')}
        {...{ origin, onOrigin, layout, onLayout, overlay, onOverlay }}
        onReference={() => {}} onGochar={() => {}} onTransit={() => {}} />
    </View>;
  }
  return <View style={{ padding: 24 }}><KundaliExplorer chart={chart} mode={mode} onReference={() => {}} /></View>;
}

createRoot(document.getElementById('root')).render(<GitaLanguageProvider initialLang={lang}><FontScaleProvider><ThemeProvider><Preview /></ThemeProvider></FontScaleProvider></GitaLanguageProvider>);
