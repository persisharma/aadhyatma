import { useBrandLaunchVisible } from '@/navigation/brandLaunchIntent';
import { useTour } from '@/contexts/TourContext';
import { useLaunchAsks, claimLaunchAsk } from './launchAskStore';
import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import * as Updates from 'expo-updates';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { fontFamilies } from '@/theme/typography';

/**
 * "A fresh update is ready" prompt.
 *
 * We keep expo-updates' default flow untouched: on launch it checks the
 * `production` branch and downloads any new OTA bundle in the background,
 * applying it on the *next* cold start. That alone means users only see new
 * content after they happen to relaunch.
 *
 * This modal closes that gap without blocking startup. `useUpdates()` exposes
 * `isUpdatePending`, which flips true once a background download has finished
 * and is staged for the next launch. When that happens we offer a one-tap
 * `reloadAsync()` so the user gets the new content immediately.
 *
 * There is a single CTA. Dismissing — tapping outside the card or the Android
 * back button — simply falls back to the default behaviour: the staged update
 * still applies on the next natural relaunch.
 *
 * Guards:
 *  - `Updates.isEnabled` is false in dev clients / Expo Go, where
 *    `reloadAsync()` throws. We never show the modal there.
 *  - Dismissal is per-pending-update: once dismissed we don't nag again until a
 *    newer update is staged.
 */
export default function UpdateReadyModal() {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const scriptSerif =
    lang === 'gu'
      ? fontFamilies.gujarati
      : lang === 'kn'
        ? fontFamilies.kannada
        : lang === 'te' ? fontFamilies.telugu : null;
  const scriptSerifBold =
    lang === 'gu'
      ? fontFamilies.gujaratiBold
      : lang === 'kn'
        ? fontFamilies.kannadaBold
        : lang === 'te' ? fontFamilies.teluguBold : null;

  const { isUpdatePending } = Updates.useUpdates();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Reset the dismissal latch whenever a fresh update is staged so a *new*
  // download re-prompts even if a prior one was dismissed this session.
  useEffect(() => {
    if (isUpdatePending) setDismissed(false);
  }, [isUpdatePending]);

  const tour = useTour();
  const launch = useLaunchAsks();
  const brandVisible = useBrandLaunchVisible();
  const [owned, setOwned] = useState(false);
  const eligible =
    !brandVisible &&
    launch.ready &&
    !launch.taken &&
    !tour.isLoading &&
    !tour.shouldShowOnboardingSetup &&
    !tour.shouldShowFirstLaunchTour &&
    !tour.shouldShowWhatsNew &&
    Updates.isEnabled &&
    isUpdatePending &&
    !dismissed;

  useEffect(() => {
    if (eligible && claimLaunchAsk()) setOwned(true);
  }, [eligible]);
  const visible = !brandVisible && owned && Updates.isEnabled && isUpdatePending && !dismissed;

  const onLater = useCallback(() => setDismissed(true), []);

  const onUpdate = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      await Updates.reloadAsync();
    } catch {
      // reloadAsync can reject (e.g. transient native error); fall back to the
      // default behaviour — the update still applies on the next launch.
      setBusy(false);
      setDismissed(true);
    }
  }, [busy]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onLater}
    >
      <Pressable
        onPress={busy ? undefined : onLater}
        accessibilityLabel={pick(lang, {
          hi: 'बंद करें',
          en: 'Dismiss',
          gu: 'બંધ કરો',
          kn: 'ಮುಚ್ಚಿ',
          mr: 'बंद करा',
          te: 'మూసివేయండి',
        })}
        style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}
      >
        {/* Absorb taps on the card so only backdrop presses dismiss. */}
        <Pressable
          onPress={() => {}}
          style={[
            styles.card,
            {
              backgroundColor: colors.parchment,
              borderRadius: radii.lg,
              padding: spacing.xxl,
            },
          ]}
        >
          <Text
            style={[
              styles.title,
              {
                color: colors.ink,
                fontFamily:
                  scriptSerifBold ?? typography.readerTitle.fontFamily,
              },
            ]}
          >
            {pick(lang, {
              hi: 'नया अपडेट तैयार है',
              en: 'A fresh update is ready',
              gu: 'નવું અપડેટ તૈયાર છે',
              kn: 'ಹೊಸ ಅಪ್‌ಡೇಟ್ ಸಿದ್ಧವಾಗಿದೆ',
              mr: 'नवीन अपडेट तयार आहे',
              te: 'కొత్త అప్‌డేట్ సిద్ధంగా ఉంది',
            })}
          </Text>
          <Text
            style={[
              styles.body,
              {
                color: colors.inkSoft,
                fontFamily: scriptSerif ?? typography.meaning.fontFamily,
              },
            ]}
          >
            {pick(lang, {
              hi: 'नई सामग्री और सुधार डाउनलोड हो चुके हैं। अभी लागू करें, या ऐप दोबारा खोलने पर अपने आप लागू हो जाएँगे।',
              en: 'New content and improvements have been downloaded. Apply them now, or they’ll apply automatically next time you open the app.',
              gu: 'નવી સામગ્રી અને સુધારા ડાઉનલોડ થઈ ગયા છે. હમણાં લાગુ કરો, અથવા ઍપ ફરી ખોલતાં આપમેળે લાગુ થશે.',
              kn: 'ಹೊಸ ವಿಷಯ ಮತ್ತು ಸುಧಾರಣೆಗಳು ಡೌನ್‌ಲೋಡ್ ಆಗಿವೆ. ಈಗ ಅನ್ವಯಿಸಿ, ಅಥವಾ ಆ್ಯಪ್ ಮತ್ತೆ ತೆರೆದಾಗ ತಾನಾಗಿಯೇ ಅನ್ವಯವಾಗುತ್ತದೆ.',
              mr: 'नवीन सामग्री आणि सुधारणा डाउनलोड झाल्या आहेत. आत्ता लागू करा, किंवा ॲप पुन्हा उघडल्यावर त्या आपोआप लागू होतील.',
              te: 'కొత్త కంటెంట్ మరియు మెరుగుదలలు డౌన్‌లోడ్ అయ్యాయి. ఇప్పుడే వర్తింపజేయండి, లేదా యాప్‌ను మళ్లీ తెరిచినప్పుడు అవి ఆటోమేటిక్‌గా వర్తిస్తాయి.',
            })}
          </Text>

          <Pressable
            onPress={onUpdate}
            accessibilityRole="button"
            accessibilityLabel={pick(lang, {
              hi: 'अभी अपडेट करें',
              en: 'Update now',
              gu: 'હમણાં અપડેટ કરો',
              kn: 'ಈಗ ಅಪ್‌ಡೇಟ್ ಮಾಡಿ',
              mr: 'आत्ता अपडेट करा',
              te: 'ఇప్పుడే అప్‌డేట్ చేయండి',
            })}
            disabled={busy}
            style={({ pressed }) => [
              styles.primary,
              {
                backgroundColor: colors.saffron,
                borderRadius: radii.md,
                opacity: busy ? 0.6 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.primaryText,
                {
                  color: colors.onPrimary,
                  fontFamily:
                    scriptSerifBold ?? typography.readerTitle.fontFamily,
                },
              ]}
            >
              {pick(lang, {
                hi: 'अभी अपडेट करें',
                en: 'Update now',
                gu: 'હમણાં અપડેટ કરો',
                kn: 'ಈಗ ಅಪ್‌ಡೇಟ್ ಮಾಡಿ',
                mr: 'आत्ता अपडेट करा',
                te: 'ఇప్పుడే అప్‌డేట్ చేయండి',
              })}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    gap: 14,
  },
  title: {
    fontSize: 20,
    includeFontPadding: false,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    includeFontPadding: false,
  },
  primary: {
    marginTop: 8,
    paddingVertical: 14,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontSize: 16,
    includeFontPadding: false,
  },
});
