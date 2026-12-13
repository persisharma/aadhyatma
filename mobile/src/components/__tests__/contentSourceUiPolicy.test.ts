import fs from 'node:fs';
import path from 'node:path';

const { inspectPublicSource, publicModules } = require('../../../../scripts/content-source-ui-policy.cjs');

test.each([
  '<Text>Sources & context</Text>',
  '<Text>{source.edition}</Text>',
  '<Text>Read on Vedabase</Text>',
  'Linking.openURL(story.sourceUrl)',
  'Linking.openURL(`https://example.com/${story.sourcePath}`)',
  'openBrowserAsync(url)',
  '<Text>{story.researchReference}</Text>',
  '<Text>{story.sourceNote}</Text>',
  '<Text>{sanatanSources[id].title}</Text>',
  "L('स्रोत-सत्यापित (PRD-23)', 'Source-verified (PRD-23)')",
  '<Text>{temple.sources.map(s => s.label).join(", ")}</Text>',
  "import SourceCredits from '@/components/sanatan/SourceCredits';",
])('rejects the known research leakage pattern: %s', code => {
  expect(inspectPublicSource(code).length).toBeGreaterThan(0);
});

test('allows canonical identity, author credit, actual reader links and factual context', () => {
  expect(inspectPublicSource(`<Text>गीता 4.7 · कबीर</Text>;
    <Text>Children’s retelling</Text>;
    <Pressable onPress={() => navigation.navigate('GitaReader', {chapter: 4})} />;
    <Image source={painting} />;`)).toEqual([]);
});

test('the Instagram card owns its external handoff and still rejects research links', () => {
  const owner = 'mobile/src/components/home/HomeInstagramUpdate.tsx';
  expect(inspectPublicSource('Linking.openURL(item.permalink)', owner)).toEqual([]);
  expect(inspectPublicSource('Linking.openURL(item.sourceUrl)', owner)).toEqual([
    `${owner}:1: review-only field sourceUrl`,
  ]);
});

test('all public screen, component, Ask intent and share modules keep research metadata internal', () => {
  const root = path.resolve(__dirname, '../../../..');
  const files: string[] = publicModules(root);
  expect(files.length).toBeGreaterThan(200);
  const findings = files.flatMap(file => inspectPublicSource(fs.readFileSync(file, 'utf8'), path.relative(root, file)));
  expect(findings).toEqual([]);
});
