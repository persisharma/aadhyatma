import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import {
  createNavigationContainerRef, createNavigatorFactory, NavigationContainer, StackRouter, TabRouter,
  useNavigationBuilder,
} from '@react-navigation/native';
import { openSavedVerseOnHome } from '../savedVerseOpen';

// The real tab and stack routers with inert views: this checks the navigation
// state the app would reach, which a mocked `navigate` cannot.
function inertNavigator(router: unknown) {
  function Navigator(props: object) {
    const { state, descriptors, NavigationContent } = useNavigationBuilder(router as never, props as never);
    return (
      <NavigationContent>
        {state.routes.map((route) => (
          <React.Fragment key={route.key}>{descriptors[route.key].render()}</React.Fragment>
        ))}
      </NavigationContent>
    );
  }
  return (createNavigatorFactory(Navigator as never) as any)();
}
const Tabs = inertNavigator(TabRouter);
const Home = inertNavigator(StackRouter);
const More = inertNavigator(StackRouter);
const Blank = () => null;
const HomeStack = () => (
  <Home.Navigator>
    <Home.Screen name="Home" component={Blank} />
    <Home.Screen name="Wishlist" component={Blank} />
    <Home.Screen name="GitaReader" component={Blank} />
  </Home.Navigator>
);
const MoreStack = () => (
  <More.Navigator>
    <More.Screen name="More" component={Blank} />
    <More.Screen name="Wishlist" component={Blank} />
  </More.Navigator>
);

async function mountApp() {
  const ref = createNavigationContainerRef<any>();
  await act(async () => {
    TestRenderer.create(
      <NavigationContainer ref={ref}>
        <Tabs.Navigator>
          <Tabs.Screen name="HomeTab" component={HomeStack} />
          <Tabs.Screen name="MoreTab" component={MoreStack} />
        </Tabs.Navigator>
      </NavigationContainer>,
    );
  });
  await act(async () => { ref.navigate('MoreTab', { screen: 'Wishlist' }); });
  const root = () => ref.getRootState() as any;
  const homeRoutes = () => root().routes[0].state.routes as { name: string; params?: object }[];
  const focusedTab = () => root().routes[root().index].name as string;
  return { ref, homeRoutes, focusedTab };
}

test('from Settings, the verse opens over Saved verses on the Home stack and Back returns to the list', async () => {
  // The Home stack has never navigated here: its key is only in the root state.
  const { ref, homeRoutes, focusedTab } = await mountApp();
  let handled = false;
  await act(async () => {
    handled = openSavedVerseOnHome(ref, { screen: 'GitaReader', params: { chapter: 2, initialIndex: 8 } });
  });
  expect(handled).toBe(true);
  expect(focusedTab()).toBe('HomeTab');
  expect(homeRoutes().map((route) => route.name)).toEqual(['Home', 'Wishlist', 'GitaReader']);
  expect(homeRoutes()[2].params).toEqual({ chapter: 2, initialIndex: 8 });
  await act(async () => { ref.goBack(); });
  expect(homeRoutes().map((route) => route.name)).toEqual(['Home', 'Wishlist']);
});

test('repeated use reuses the list already in the Home stack instead of growing it', async () => {
  const { ref, homeRoutes } = await mountApp();
  for (let round = 0; round < 3; round += 1) {
    await act(async () => {
      openSavedVerseOnHome(ref, { screen: 'GitaReader', params: { chapter: round + 1, initialIndex: 0 } });
    });
    expect(homeRoutes().map((route) => route.name)).toEqual(['Home', 'Wishlist', 'GitaReader']);
    expect(homeRoutes()[2].params).toEqual({ chapter: round + 1, initialIndex: 0 });
    await act(async () => { ref.navigate('MoreTab', { screen: 'Wishlist' }); });
  }
});

test('a reader the Home stack does not register is left to the caller', async () => {
  const { ref, homeRoutes, focusedTab } = await mountApp();
  let handled = true;
  await act(async () => {
    handled = openSavedVerseOnHome(ref, { screen: 'UnknownReader', params: {} });
  });
  expect(handled).toBe(false);
  expect(focusedTab()).toBe('MoreTab');
  expect(homeRoutes().map((route) => route.name)).toEqual(['Home']);
});

test('with no navigation container the caller keeps its own route', () => {
  expect(openSavedVerseOnHome(undefined, { screen: 'GitaReader', params: {} })).toBe(false);
  expect(openSavedVerseOnHome({}, { screen: 'GitaReader' })).toBe(false);
  expect(openSavedVerseOnHome({ getRootState: () => undefined, dispatch: () => undefined }, { screen: 'GitaReader' })).toBe(false);
});
