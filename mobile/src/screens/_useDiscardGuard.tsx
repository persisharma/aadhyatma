import React, { useCallback, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import * as Navigation from '@react-navigation/native';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';

type RemoveAction = Parameters<Parameters<typeof Navigation.usePreventRemove>[1]>[0]['data']['action'];

// Resolved once at module load, so the hook order below never changes. A host
// that provides no `usePreventRemove` (an older navigation build, or a suite
// that stubs the module) leaves the form unguarded instead of crashing it.
const usePreventRemove: typeof Navigation.usePreventRemove =
  typeof Navigation.usePreventRemove === 'function' ? Navigation.usePreventRemove : () => undefined;

/**
 * Ask before an edit form with unsaved changes is left (design.md §12).
 *
 * Every way out goes through `usePreventRemove` — the header Back, Android's
 * hardware Back and the iOS swipe — so none of them can drop typed details
 * silently. While `dirty` is false the screen leaves as usual and nothing is
 * intercepted.
 *
 * The screen calls `allowLeave()` just before it navigates away on its own
 * (after a successful save or delete); that exit is never questioned. Render
 * `discardDialog` once, anywhere in the screen.
 */
export function useDiscardGuard(
  navigation: { dispatch: (action: RemoveAction) => void },
  dirty: boolean
): { allowLeave: () => void; discardDialog: React.ReactNode } {
  const { lang } = useGitaLanguage();
  const [pending, setPending] = useState<RemoveAction | null>(null);
  const leaving = useRef(false);

  usePreventRemove(dirty, ({ data }) => {
    if (leaving.current) {
      navigation.dispatch(data.action);
      return;
    }
    Keyboard.dismiss();
    setPending(data.action);
  });

  const allowLeave = useCallback(() => {
    leaving.current = true;
  }, []);

  const discardDialog = (
    <ConfirmDialog
      visible={pending !== null}
      testID="discard-changes"
      title={pick(lang, {
        hi: 'बदलाव छोड़ दें?',
        en: 'Discard your changes?',
        gu: 'ફેરફારો છોડી દેવા?',
        kn: 'ಬದಲಾವಣೆಗಳನ್ನು ಬಿಟ್ಟುಬಿಡಬೇಕೇ?',
        mr: 'बदल सोडून द्यायचे?',
        te: 'మార్పులను వదిలేయాలా?',
      })}
      message={pick(lang, {
        hi: 'आपने जो बदला है वह अभी सहेजा नहीं गया है। वापस जाने पर वह नहीं रहेगा।',
        en: 'What you changed has not been saved yet. It will be lost if you go back.',
        gu: 'તમે જે બદલ્યું છે તે હજી સાચવાયું નથી. પાછા જશો તો તે નહીં રહે.',
        kn: 'ನೀವು ಬದಲಾಯಿಸಿದ್ದು ಇನ್ನೂ ಉಳಿಸಲಾಗಿಲ್ಲ. ಹಿಂದೆ ಹೋದರೆ ಅದು ಉಳಿಯುವುದಿಲ್ಲ.',
        mr: 'तुम्ही केलेले बदल अजून जतन झालेले नाहीत. मागे गेल्यास ते राहणार नाहीत.',
        te: 'మీరు మార్చినది ఇంకా సేవ్ కాలేదు. వెనక్కి వెళ్తే అది పోతుంది.',
      })}
      confirmLabel={pick(lang, {
        hi: 'छोड़ दें',
        en: 'Discard',
        gu: 'છોડી દો',
        kn: 'ಬಿಟ್ಟುಬಿಡಿ',
        mr: 'सोडून द्या',
        te: 'వదిలేయండి',
      })}
      cancelLabel={pick(lang, {
        hi: 'संपादन जारी रखें',
        en: 'Keep editing',
        gu: 'સંપાદન ચાલુ રાખો',
        kn: 'ಸಂಪಾದನೆ ಮುಂದುವರಿಸಿ',
        mr: 'संपादन सुरू ठेवा',
        te: 'సవరణ కొనసాగించండి',
      })}
      onConfirm={() => {
        const action = pending;
        setPending(null);
        if (!action) return;
        leaving.current = true;
        navigation.dispatch(action);
      }}
      onCancel={() => setPending(null)}
    />
  );

  return { allowLeave, discardDialog };
}
