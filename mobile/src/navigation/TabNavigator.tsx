import { ReaderFocus } from './ReaderFocus';
import React, { Suspense } from 'react';
import { ActivityIndicator, Text, View, useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeStackNavigator from './HomeStackNavigator';
import StackLoadBoundary from './StackLoadBoundary';
import { LazyPanchangStackNavigator } from './lazyPanchangStack';
import MoreStackNavigator from './MoreStackNavigator';
import AudioStackNavigator from './AudioStackNavigator';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { scriptTitleFont } from '@/utils/langType';
import type { TabParamList } from './types';
import {
  HomeIcon,
  BhaktiIcon,
  PanchangIcon,
  MusicIcon,
  VratIcon,
} from './tabBarIcons';

const Tab = createBottomTabNavigator<TabParamList>();

// One error boundary per tab stack: a render error or failed lazy screen costs
// that tab (Retry / Home fallback), never the whole app. Panchang/Vrat have theirs
// in CalendarStackRoot below.
function HomeTabRoot() {
  return <StackLoadBoundary><HomeStackNavigator /></StackLoadBoundary>;
}
function AudioTabRoot() {
  return <StackLoadBoundary><AudioStackNavigator /></StackLoadBoundary>;
}
function MoreTabRoot() {
  return <StackLoadBoundary><MoreStackNavigator /></StackLoadBoundary>;
}

// Full-screen reader routes that should hide the bottom tab bar so it doesn't
// compete with immersive reading. Lives at the tab level (rather than per-screen
// setOptions) so the bar animates out cleanly and restores itself on blur.
// Focused reading/conduct surfaces hide the bar. JapamCounter must NOT join:
// hiding the bar on a pushed Home-stack screen blanks its band before the push
// lands and re-lays the counter mid-animation (Nov 2026 device recording).
const IMMERSIVE_ROUTES = ['VratKathaReader', 'VidhiConduct'];

export default function TabNavigator() {
  const [readerFocus, setReaderFocus] = React.useState(false);
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();

  const tabBarStyle = {
    backgroundColor: colors.parchmentSoft,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    height: 60 + Math.max(0, Math.ceil(16 * (Math.min(fontScale, 1.4) - 1))) + insets.bottom,
    paddingBottom: insets.bottom,
    paddingTop: 6,
  };

  // Tab labels follow the reading language like the rest of the chrome — the
  // bar was the last surface still English-only under a fully Indic screen.
  const tabLabelStyle = {
    fontFamily: lang === 'en' ? fontFamilies.inter : scriptTitleFont(lang, fontFamilies.devanagariBold),
    fontSize: 11,
    letterSpacing: lang === 'en' && fontScale <= 1.2 ? 0.4 : 0,
    textAlign: 'center' as const,
  };
  // Navigation labels grow by up to 40%; full reading text remains uncapped.
  // A larger scale clips Panchang/Bhajan on compact English phones.
  const tabLabel = (hi: string, en: string) =>
    function NavigationLabel({ color, position }: { color: string; position: 'below-icon' | 'beside-icon' }) {
      return (
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.4}
          numberOfLines={1}
          style={[
            tabLabelStyle,
            { color },
            // UIKit tabs add 5dp side padding. Captions can use the full slot
            // while the icon retains its inset; enlarged Panchang then fits.
            position === 'below-icon' ? { marginHorizontal: -5 } : { marginLeft: 8 },
          ]}
        >
          {contentByLang(lang, hi, en)}
        </Text>
      );
    };
  // More remains a hidden route for existing deep links, so override the
  // navigator's default "of 6" announcement with the five visible positions.
  const tabAccessibilityLabel = (hi: string, en: string, position: number) => {
    const name = contentByLang(lang, hi, en);
    return pick(lang, {
      hi: `${hi}, टैब, ${position} / 5`, en: `${en}, tab, ${position} of 5`,
      gu: `${name}, ટૅબ, 5માંથી ${position}`, kn: `${name}, ಟ್ಯಾಬ್, 5 ರಲ್ಲಿ ${position}`,
      mr: `${name}, टॅब, 5 पैकी ${position}`, te: `${name}, ట్యాబ్, 5లో ${position}`,
    });
  };
  return (
    <ReaderFocus.Provider value={setReaderFocus}>
    <Tab.Navigator
      initialRouteName="HomeTab"
      screenOptions={{
        headerShown: false,
        tabBarStyle,
        tabBarActiveTintColor: colors.saffronDeep,
        tabBarAllowFontScaling: true,
        tabBarInactiveTintColor: colors.iconInk,
        tabBarLabelStyle: tabLabelStyle,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeTabRoot}
        options={({ route }) => {
          const focused = getFocusedRouteNameFromRoute(route) ?? 'Home';
          return {
            title: contentByLang(lang, 'होम', 'Home'),
            tabBarLabel: tabLabel('होम', 'Home'),
            tabBarButtonTestID: 'tab-home',
            tabBarAccessibilityLabel: tabAccessibilityLabel('होम', 'Home', 1),
            tabBarIcon: ({ focused, size }) => (
              <HomeIcon color={focused ? colors.iconAccent : colors.iconInk} size={size} />
            ),
            tabBarStyle: IMMERSIVE_ROUTES.includes(focused) || (focused === 'SanatanReader' && readerFocus)
              ? { display: 'none' as const }
              : tabBarStyle,
          };
        }}
      />
      <Tab.Screen
        name="DailyBhaktiTab"
        getComponent={() => {
          // Literal route loader keeps the painted card off Home's launch graph.
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          return require('./DailyBhaktiStack').default;
        }}
        options={{
          title: contentByLang(lang, 'भक्ति', 'Bhakti'),
          tabBarLabel: tabLabel('भक्ति', 'Bhakti'),
          tabBarButtonTestID: 'tab-bhakti',
          tabBarAccessibilityLabel: tabAccessibilityLabel('भक्ति', 'Bhakti', 2),
          tabBarIcon: ({ focused, size }) => (
            <BhaktiIcon color={focused ? colors.iconAccent : colors.iconInk} accentColor={colors.saffron} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="PanchangTab"
        component={PanchangTabRoot}
        options={({ route }) => ({
          title: contentByLang(lang, 'पंचांग', 'Panchang'),
          tabBarStyle: getFocusedRouteNameFromRoute(route) === 'VidhiConduct' ? { display: 'none' as const } : tabBarStyle,
          tabBarLabel: tabLabel('पंचांग', 'Panchang'),
          tabBarButtonTestID: 'tab-panchang',
          tabBarAccessibilityLabel: tabAccessibilityLabel('पंचांग', 'Panchang', 3),
          tabBarIcon: ({ focused, size }) => (
            <PanchangIcon color={focused ? colors.iconAccent : colors.iconInk} size={size} />
          ),
        })}
      />
      <Tab.Screen
        name="VratTab"
        component={VratTabRoot}
        options={({ route }) => ({
          title: contentByLang(lang, 'व्रत', 'Vrat'),
          tabBarStyle: getFocusedRouteNameFromRoute(route) === 'VidhiConduct' ? { display: 'none' as const } : tabBarStyle,
          tabBarLabel: tabLabel('व्रत', 'Vrat'),
          tabBarButtonTestID: 'tab-vrat',
          tabBarAccessibilityLabel: tabAccessibilityLabel('व्रत', 'Vrat', 4),
          tabBarIcon: ({ focused, size }) => (
            <VratIcon color={focused ? colors.iconAccent : colors.iconInk} size={size} />
          ),
        })}
      />
      <Tab.Screen
        name="AudioTab"
        component={AudioTabRoot}
        options={{
          title: contentByLang(lang, 'भजन', 'Bhajan'),
          tabBarLabel: tabLabel('भजन', 'Bhajan'),
          tabBarButtonTestID: 'tab-bhajan',
          tabBarAccessibilityLabel: tabAccessibilityLabel('भजन', 'Bhajan', 5),
          tabBarIcon: ({ focused, size }) => (
            <MusicIcon color={focused ? colors.iconAccent : colors.iconInk} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreTabRoot}
        options={({ route }) => ({
          // Preserve existing cross-stack and notification destinations while
          // exposing the hub through Home's gear instead of a sixth tab slot.
          title: contentByLang(lang, 'सेटिंग्स', 'Settings'),
          tabBarStyle: getFocusedRouteNameFromRoute(route) === 'VidhiConduct' ? { display: 'none' as const } : tabBarStyle,
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        })}
      />
    </Tab.Navigator>
    </ReaderFocus.Provider>
  );
}

/**
 * Keep Panchang, Kundali, and Rashifal screen modules out of Home's startup
 * evaluation. The bottom tab navigator is lazy by default, but a static import
 * would still evaluate the entire Panchang stack before Home can become
 * interactive. Suspense gives the first cross-tab navigation an immediate,
 * lightweight surface while that stack loads.
 */
function PanchangTabRoot() {
  return <CalendarStackRoot initialMode="calendar" />;
}

function VratTabRoot() {
  return <CalendarStackRoot initialMode="catalog" />;
}

function CalendarStackRoot({ initialMode }: { initialMode: 'calendar' | 'catalog' }) {
  const { colors } = useTheme();
  return (
    // Boundary OUTSIDE Suspense: a chunk that fails to evaluate must be caught
    // here, not thrown past the root into a dead screen (StackLoadBoundary).
    <StackLoadBoundary>
      <Suspense
        fallback={
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.parchment,
            }}
          >
            <ActivityIndicator color={colors.saffron} />
          </View>
        }
      >
        <LazyPanchangStackNavigator initialMode={initialMode} />
      </Suspense>
    </StackLoadBoundary>
  );
}
