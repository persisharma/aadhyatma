import React, { useState } from 'react';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DailyBhaktiScreen from '@/screens/DailyBhaktiScreen';
import { CitationReaderStack } from './HomeStackNavigator';
import type { BookmarkTarget } from './entryRoutes';
import type { TabParamList } from './types';

type Routes = { DailyCard: undefined; Citation: BookmarkTarget };
const Stack = createNativeStackNavigator<Routes>();

export default function DailyBhaktiStack({ route }: Pick<BottomTabScreenProps<TabParamList, 'DailyBhaktiTab'>, 'route'>) {
  const [entry, setEntry] = useState({ params: route.params, revision: 0 });
  if (entry.params !== route.params) {
    // A new reminder, including a repeat of the same reminder, reveals the card.
    setEntry({ params: route.params, revision: entry.revision + 1 });
  }
  return <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="DailyCard">
      {({ navigation }) => <DailyBhaktiScreen tabRoute={route}
        onOpenSource={target => navigation.navigate('Citation', target)} />}
    </Stack.Screen>
    <Stack.Screen name="Citation" navigationKey={String(entry.revision)} component={CitationReaderStack} />
  </Stack.Navigator>;
}
