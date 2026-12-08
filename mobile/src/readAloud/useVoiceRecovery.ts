import React, { useContext, useEffect } from 'react';
import { AppState } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import type { SpeechTarget } from './prefs';

const OptionalNavigationContext = NavigationContext ?? React.createContext<undefined>(undefined);

/** Voice installation can take the user to Settings. Retry for the visible surface on return. */
export function useVoiceRecovery(
  requested: SpeechTarget, unavailable: boolean, refresh: (target: SpeechTarget) => void,
) {
  const navigation = useContext(OptionalNavigationContext);
  useEffect(() => {
    if (!unavailable) return;
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && previous !== 'active' && (!navigation || navigation.isFocused())) {
        refresh(requested);
      }
      previous = state;
    });
    return () => subscription.remove();
  }, [navigation, requested, unavailable, refresh]);
}
