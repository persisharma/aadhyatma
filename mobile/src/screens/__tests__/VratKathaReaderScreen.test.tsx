import assert from 'node:assert/strict';
import { ShareProvider } from '@/utils/shareVerse';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View as mockView } from 'react-native';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-linear-gradient', () => {
  return {
    LinearGradient: ({
      children,
      ...props
    }: React.PropsWithChildren<Record<string, unknown>>) =>
      mockReact.createElement(mockView, props, children),
  };
});

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>(
  '@/data/gita/language'
);
const { getKathaContent } = jest.requireActual<typeof import('@/panchang/kathaContent')>(
  '@/panchang/kathaContent'
);
const VratKathaReaderScreen = jest.requireActual<typeof import('../VratKathaReaderScreen')>(
  '../VratKathaReaderScreen'
).default;

type Props = React.ComponentProps<typeof VratKathaReaderScreen>;

const navigation = {} as Props['navigation'];
navigation.goBack = () => undefined;
navigation.navigate = (() => undefined) as Props['navigation']['navigate'];

function renderKatha(kathaId: string, lang: 'hi' | 'en') {
  const route = { key: 't', name: 'VratKathaReader', params: { kathaId } } as Props['route'];
  let tree: TestRenderer.ReactTestRenderer | undefined;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}><ShareProvider>
        <VratKathaReaderScreen navigation={navigation} route={route} />
      </ShareProvider></GitaLanguageProvider>
    );
  });
  const rendered=tree!
    .root.findAllByType(Text)
    .map((n) => n.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
  act(()=>tree!.unmount());
  return rendered;
}

test('renders a vrat katha story (Hindi) from its kathaId', () => {
  const katha = getKathaContent('nirjala-ekadashi-katha');
  assert.ok(katha, 'fixture katha must exist');
  const text = renderKatha('nirjala-ekadashi-katha', 'hi');
  assert.match(text, /निर्जला एकादशी/, 'shows the katha title');
  assert.ok(text.includes(katha!.sections[0].bodyHi[0]), 'renders the first story paragraph');
});

test('renders English narrative when language is English', () => {
  const katha = getKathaContent('satyanarayana-vrat-katha');
  assert.ok(katha, 'fixture katha must exist');
  const text = renderKatha('satyanarayana-vrat-katha', 'en');
  assert.ok(text.includes(katha!.sections[0].bodyEn[0]), 'renders the first English paragraph');
});

test('shows a graceful message for an unknown kathaId', () => {
  const text = renderKatha('does-not-exist-katha', 'en');
  assert.match(text, /not available/i);
});

test('dismiss keeps the saved Katha position and only explicit restart writes page one',async()=>{
 const {places}=require('@/components/study/localStore');
 const storage=require('@react-native-async-storage/async-storage');
 const kathaId='satyanarayana-vrat-katha';
 const key='katha:'+kathaId;
 const sections=getKathaContent(kathaId)!.sections;
 const saved={page:sections[2].id,visited:[sections[2].id]};
 await places.change(key,()=>saved);
 const mount=async()=>{
   let tree!:TestRenderer.ReactTestRenderer;
   const route={key:'r',name:'VratKathaReader',params:{kathaId}} as Props['route'];
   await act(async()=>{tree=TestRenderer.create(<GitaLanguageProvider initialLang="en"><ShareProvider>
     <VratKathaReaderScreen navigation={navigation} route={route}/>
   </ShareProvider></GitaLanguageProvider>)});
   return tree;
 };
 for(const label of ['Close','Start again']){
   const tree=await mount();
   await act(async()=>{tree.root.findAll(n=>n.props.accessibilityLabel===label && typeof n.props.onPress==='function')[0].props.onPress()});
   const writes=storage.setItem.mock.calls.filter(([k]:string[])=>k==='@vedansh/passage-resume-v1');
   const last=JSON.parse(writes[writes.length-1][1])[key];
   expect(last.page).toEqual(label==='Close'?saved.page:sections[0].id);
   await act(async()=>tree.unmount());
 }
});
