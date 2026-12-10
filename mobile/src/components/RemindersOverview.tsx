import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { useJapamAlarms } from '@/contexts/JapamAlarmsContext';
import { nextAlarmFireTimestamp } from '@/notifications/japamAlarms';
import {
  EMPTY_REMINDERS_SUMMARY, REMINDER_FAMILIES, summarizePendingReminders,
  type ReminderFamily, type RemindersSummary,
} from '@/notifications/remindersOverview';
import { panchangTabTarget } from '@/navigation/entryRoutes';
import { fontFamilies } from '@/theme/typography';
import { scriptBodyFont, titleFontByLang } from '@/utils/langType';
import { pick } from '@/utils/localize';

type OverviewNavigation = {
  navigate: (name: never, params?: never) => void;
  getParent?: () => unknown;
  addListener?: (event: 'focus', listener: () => void) => () => void;
};

const LOCALE: Record<Lang, string> = { hi: 'hi-IN', en: 'en-IN', gu: 'gu-IN', kn: 'kn-IN', mr: 'mr-IN', te: 'te-IN' };

function formatNext(at: number, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(at));
  } catch {
    const d = new Date(at);
    return `${d.getDate()}/${d.getMonth() + 1} ${`${d.getHours()}`.padStart(2, '0')}:${`${d.getMinutes()}`.padStart(2, '0')}`;
  }
}

/**
 * Every other reminder family in one read-only list (design.md §38.1): its
 * state, its next time, and a door to the screen that manages it. It reads the
 * notifications the OS already holds and the saved Japam alarms; it never
 * schedules or cancels anything.
 */
export default function RemindersOverview({ navigation }: { navigation: OverviewNavigation }) {
  const { colors, radii, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { alarms } = useJapamAlarms();
  const [summary, setSummary] = useState<RemindersSummary | null>(null);
  const mounted = useRef(true);
  const reading = useRef(false);
  const readAgain = useRef(false);

  const refresh = useCallback(async () => {
    // One read at a time. A refresh asked for meanwhile runs once this one
    // ends, so a change made just before returning to the screen is not missed.
    if (reading.current) {
      readAgain.current = true;
      return;
    }
    reading.current = true;
    try {
      const pending = await Notifications.getAllScheduledNotificationsAsync();
      if (mounted.current) setSummary(summarizePendingReminders(Array.isArray(pending) ? pending : [], Date.now()));
    } catch {
      // The module can be missing (web, an older binary): show the rows without counts.
      if (mounted.current) setSummary(EMPTY_REMINDERS_SUMMARY);
    } finally {
      reading.current = false;
    }
    if (readAgain.current) {
      readAgain.current = false;
      if (mounted.current) void refreshRef.current();
    }
  }, []);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  // Read on mount, when the screen regains focus, and when the app returns to
  // the foreground. Both listeners are released on unmount.
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const offFocus = navigation.addListener?.('focus', () => { void refresh(); });
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => {
      mounted.current = false;
      offFocus?.();
      appState.remove();
    };
  }, [navigation, refresh]);

  // Japam alarms come from their saved list: the native alarm tier does not
  // appear in the pending-notification list. Bounded: a few alarms × ≤ 15 days.
  const [japam, setJapam] = useState<{ count: number; nextAt: number | null }>({ count: 0, nextAt: null });
  useEffect(() => {
    const now = new Date();
    let nextAt: number | null = null;
    let count = 0;
    for (const alarm of alarms) {
      if (!alarm.enabled) continue;
      count += 1;
      try {
        const at = nextAlarmFireTimestamp(alarm, now);
        if (Number.isFinite(at) && (nextAt === null || at < nextAt)) nextAt = at;
      } catch { /* a malformed alarm only loses its next-time line */ }
    }
    setJapam({ count, nextAt });
  }, [alarms]);

  const open = (family: ReminderFamily) => {
    const t = family.target;
    const nav = navigation as unknown as { navigate: (name: string, params?: object) => void };
    if (t.stack === 'more') { nav.navigate(t.screen); return; }
    const tabs = navigation.getParent?.() as { navigate?: (name: string, params?: object) => void } | undefined;
    if (!tabs?.navigate) return;
    if (t.stack === 'home') tabs.navigate('HomeTab', { screen: t.screen });
    else tabs.navigate('PanchangTab', panchangTabTarget(t.screen));
  };

  const body = scriptBodyFont(lang, typography.meaning.fontFamily);
  return (
    <View testID="reminders-overview" style={[styles.card, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink, fontFamily: titleFontByLang(lang) }]}>
        {pick(lang, { hi: 'अन्य स्मरण', en: 'Other reminders', gu: 'અન્ય સ્મરણ', kn: 'ಇತರ ಸ್ಮರಣೆಗಳು', mr: 'इतर स्मरणपत्रे', te: 'ఇతర రిమైండర్‌లు' })}
      </Text>
      <Text style={[styles.sub, { color: colors.inkMuted, fontFamily: body }]}>
        {pick(lang, {
          hi: 'हर स्मरण अपनी स्क्रीन पर बदला जाता है। यहाँ केवल स्थिति दिखती है।',
          en: 'Each reminder is changed on its own screen. This list only shows its state.',
          gu: 'દરેક સ્મરણ તેની પોતાની સ્ક્રીન પર બદલાય છે. અહીં ફક્ત સ્થિતિ દેખાય છે.',
          kn: 'ಪ್ರತಿ ಸ್ಮರಣೆಯನ್ನು ಅದರ ಸ್ವಂತ ಪರದೆಯಲ್ಲಿ ಬದಲಾಯಿಸಬಹುದು. ಇಲ್ಲಿ ಸ್ಥಿತಿ ಮಾತ್ರ ಕಾಣುತ್ತದೆ.',
          mr: 'प्रत्येक स्मरणपत्र त्याच्या स्वतःच्या स्क्रीनवर बदलता येते. येथे फक्त स्थिती दिसते.',
          te: 'ప్రతి రిమైండర్‌ను దాని స్వంత స్క్రీన్‌లో మార్చవచ్చు. ఇక్కడ స్థితి మాత్రమే కనిపిస్తుంది.',
        })}
      </Text>
      {REMINDER_FAMILIES.map((family, index) => {
        const row = family.id === 'japam' ? japam : summary?.[family.id];
        const name = pick(lang, family);
        const state = !row
          ? '…'
          : row.count === 0
            ? pick(lang, { hi: 'कोई निर्धारित नहीं', en: 'None scheduled', gu: 'કોઈ નિર્ધારિત નથી', kn: 'ಯಾವುದೂ ನಿಗದಿಯಾಗಿಲ್ಲ', mr: 'काहीही नियोजित नाही', te: 'ఏదీ షెడ్యూల్ కాలేదు' })
            : pick(lang, { hi: `${row.count} सक्रिय`, en: `${row.count} active`, gu: `${row.count} સક્રિય`, kn: `${row.count} ಸಕ್ರಿಯ`, mr: `${row.count} सक्रिय`, te: `${row.count} సక్రియం` });
        const next = row && row.count > 0 && row.nextAt !== null
          ? `${pick(lang, { hi: 'अगला', en: 'Next', gu: 'આગલું', kn: 'ಮುಂದಿನದು', mr: 'पुढील', te: 'తదుపరి' })} · ${formatNext(row.nextAt, lang)}`
          : null;
        return (
          <Pressable
            key={family.id}
            testID={`reminder-family-${family.id}`}
            onPress={() => open(family)}
            accessibilityRole="button"
            accessibilityLabel={[name, state, next].filter(Boolean).join(', ')}
            accessibilityHint={pick(lang, { hi: 'इसकी स्क्रीन खोलें', en: 'Opens its screen', gu: 'તેની સ્ક્રીન ખોલો', kn: 'ಅದರ ಪರದೆ ತೆರೆಯಿರಿ', mr: 'त्याची स्क्रीन उघडा', te: 'దాని స్క్రీన్ తెరవండి' })}
            style={({ pressed }) => [styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider }, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { color: colors.ink, fontFamily: titleFontByLang(lang) }]}>{name}</Text>
              <Text style={[styles.rowState, { color: row && row.count > 0 ? colors.saffronDeep : colors.inkMuted, fontFamily: body }]}>{state}</Text>
              {next ? <Text style={[styles.rowNext, { color: colors.inkMuted, fontFamily: lang === 'en' ? fontFamilies.inter : body }]}>{next}</Text> : null}
            </View>
            <Text accessible={false} style={[styles.chevron, { color: colors.saffron }]}>›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 18, gap: 6 },
  title: { fontSize: 16, includeFontPadding: false },
  sub: { fontSize: 13, lineHeight: 20, marginBottom: 4 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowText: { flex: 1, minWidth: 0 },
  rowName: { fontSize: 15, lineHeight: 24 },
  rowState: { fontSize: 13, lineHeight: 20 },
  rowNext: { fontSize: 12, lineHeight: 19 },
  chevron: { fontSize: 19 },
});
