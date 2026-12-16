import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  ImageBackground,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { readNotificationPermissionState } from '@/notifications/permissionState';
import { hasWidgetHost, readConfiguredWidgets, readWidgetPayload } from '@/widgets/native';
import {
  WIDGET_TEXT_TOKENS,
  widgetBackgroundName,
  widgetCatalogEntry,
  widgetSizeLabel,
} from '@/widgets/catalog';
import { WIDGET_TIME_ZONE, widgetDateKey, type WidgetPayloadState, widgetText, widgetLinesOrEmpty } from '@/widgets/contract';
import { runningTithi } from '@/widgets/planner';
import { widgetBackgroundImages } from '@assets/widget-backgrounds';
import AppIcon from './AppIcon';
import QuietCompanionSheet from './QuietCompanionSheet';
import {
  loadNudgeRecord,
  nudgeSnapshot,
  subscribeNudge,
  updateNudge,
  startWidgetPinFlow,
} from './widgetNudgeStore';
import { useLaunchAsks, localDay } from './launchAskStore';
import {
  EMPTY_NUDGE_RECORD,
  isWidgetNudge,
  nudgeCopy,
  nudgeWidgets,
  reminderOnLine,
  selectNudge,
  widgetAddedPatch,
  type NudgeRecord,
  type NudgeWidget,
} from './dailyBhaktiNudgeView';

/** WidgetKit gallery names — `configurationDisplayName` in `VedanshWidgets.swift`. */
const IOS_WIDGET_NAMES: Record<NudgeWidget, string> = {
  verse: 'Vedansh · Verse',
  panchang: 'Vedansh · Panchang',
};

/**
 * Daily Bhakti setup strip (design.md §23). One slim row under the screen title
 * that asks for one thing at a time: switch on the daily-verse reminder, then put
 * the verse + Panchang widgets on the Home Screen. "Not now" rests the reminder ask
 * for NUDGE_SNOOZE_DAYS and ends the widget ask; the strip disappears once nothing
 * is left to ask.
 *
 * `previewLines` are the verse lines the screen shows, reused by the iOS how-to
 * sheet's widget facsimile.
 */
export default function DailyBhaktiNudge({
  previewLines, home = false,
}: {
  home?: boolean;
  previewLines: readonly string[];
}) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const navigation = useNavigation<any>();
  const {
    prefs,
    permissionStatus,
    canAskAgain,
    isLoading,
    setDailyVerseEnabled,
    meta, verseArmFailed, retryVerseSchedule,
  } = useNotificationPreferences();
  const settingsRequested = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || !settingsRequested.current) return;
      settingsRequested.current = false;
      void readNotificationPermissionState().then((p) => {
        if (p.status === 'granted') void setDailyVerseEnabled(true);
      });
    });
    return () => sub.remove();
  }, [setDailyVerseEnabled]);
  const [record, setRecord] = useState<NudgeRecord | null>(null);
  const [widgetHost] = useState(hasWidgetHost);
  // Set when the reminder was switched on from this strip, so the widget ask that
  // replaces it can confirm the reminder first (design.md §23).
  const [enabledHere, setEnabledHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const launch = useLaunchAsks();
  useEffect(() => {
    let alive = true;
    const unsubscribe = subscribeNudge((next) => {
      if (alive) setRecord(next);
    });
    void loadNudgeRecord().then(() => {
      if (alive) setRecord(nudgeSnapshot());
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);
  const persist = useCallback((patch: Partial<NudgeRecord>) => {
    void updateNudge(patch);
  }, []);

  const reminderOn = prefs.dailyVerseEnabled && permissionStatus === 'granted';
  const [widgets, setWidgets] = useState<Awaited<ReturnType<typeof readConfiguredWidgets>>>();
  useEffect(() => {
    if (!home || !widgetHost) return;
    let generation = 0;
    const refresh = () => {
      const id = ++generation;
      setWidgets(undefined);
      void readConfiguredWidgets().then(next => { if (id === generation) setWidgets(next); });
    };
    refresh();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => { generation++; sub.remove(); };
  }, [home, widgetHost, record]);
  const widgetRecord = home && widgets && record ? {
    ...record, widgetAddedAt: widgets.has('verse') ? 1 : null,
    panchangAddedAt: widgets.has('panchang') ? 1 : null,
  } : record;
  // Revocation stamps lastDeclinedAt automatically; only a user dismissal snoozes its recovery action.
  const reminderDismissedAt = Math.max(
    record?.reminderDismissedAt ?? 0,
    meta?.versePermissionRevoked ? 0 : meta?.lastDeclinedAt ?? 0,
  ) || null;
  const kind = selectNudge({
    ready: !isLoading && record != null,
    dailyVerseEnabled: prefs.dailyVerseEnabled,
    permissionStatus,
    canAskAgain,
    widgetHost,
    record: { ...(widgetRecord ?? EMPTY_NUDGE_RECORD), reminderDismissedAt },
    optedOut: !!meta?.optedOutAt,
    recoverRevoked: home && !!meta?.versePermissionRevoked,
    retryFailedArm: home && verseArmFailed,
    now: Date.now(),
  });

  const offered = kind ? nudgeWidgets(kind).filter(w => !home || !widgets?.has(w)) : [];
  const turnOn = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      // The provider owns the OS ask, the persist-only-after-grant rule and the
      // global decline stamp; the strip only reads the outcome.
      await setDailyVerseEnabled(true);
      const { status } = await readNotificationPermissionState();
      if (status === 'granted') setEnabledHere(true);
      // An OS refusal is a "no" — rest this ask rather than turning straight
      // into a Settings plea.
      else persist({ reminderDismissedAt: Date.now() });
    } finally {
      setBusy(false);
    }
  }, [busy, setDailyVerseEnabled, persist]);

  const openGallery = useCallback(() => {
    navigation.navigate('MoreTab', { screen: 'WidgetGallery', initial: false });
  }, [navigation]);

  const addWidget = useCallback(async () => {
    if (!kind || !isWidgetNudge(kind)) return;
    if (Platform.OS === 'ios') {
      setSheetOpen(true);
      return;
    }
    if (!(await startWidgetPinFlow(offered))) openGallery();
  }, [kind, openGallery, offered]);

  const finishSheet = useCallback(
    (thenGallery: boolean) => {
      setSheetOpen(false);
      if (kind && isWidgetNudge(kind)) {
        const at = Date.now();
        persist(
          Object.assign(
            {},
            ...offered.map((content) =>
              widgetAddedPatch(content, at),
            ),
          ),
        );
      }
      if (thenGallery) openGallery();
    },
    [kind, persist, openGallery, offered],
  );

  if (
    !kind || (home && (!launch.selectionComplete || launch.taken || launch.record.lastDay === localDay() || (isWidgetNudge(kind) && widgets === undefined))) ||
    ((kind === 'reminder' || kind === 'reminderBlocked') &&
      launch.record.lastDay === localDay())
  )
    return null;

  const copy = nudgeCopy(kind, lang, prefs.times);
  if (kind === 'widget' && offered.length === 1 && offered[0] === 'verse') {
    copy.title = pick(lang, { hi: 'होम स्क्रीन पर श्लोक', en: 'A verse on your Home Screen', gu: 'હોમ સ્ક્રીન પર શ્લોક', kn: 'ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಶ್ಲೋಕ', mr: 'होम स्क्रीनवर श्लोक', te: 'హోమ్ స్క్రీన్‌పై శ్లోకం' });
    copy.subtitle = pick(lang, { hi: 'श्लोक विजेट जोड़ें', en: 'Add the daily verse widget', gu: 'શ્લોક વિજેટ ઉમેરો', kn: 'ಶ್ಲೋಕದ ವಿಜೆಟ್ ಸೇರಿಸಿ', mr: 'श्लोक विजेट जोडा', te: 'శ్లోకం విడ్జెట్ జోడించండి' });
  }
  if (home && kind === 'reminder') copy.action = pick(lang, { hi: 'सेट करें', en: 'Set up', gu: 'સેટ કરો', kn: 'ಹೊಂದಿಸಿ', mr: 'सेट करा', te: 'సెట్ చేయండి' });
  const widgetKind = isWidgetNudge(kind);
  const confirmation =
    widgetKind && enabledHere && reminderOn
      ? reminderOnLine(lang, prefs.times)
      : null;
  const titleFont = scriptBodyFont(lang, typography.cardHindi.fontFamily);
  const subtitleStyle =
    lang === 'en'
      ? { fontFamily: fontFamilies.latinItalic, fontSize: 14 }
      : {
          fontFamily: scriptBodyFont(lang, fontFamilies.devanagari),
          fontSize: 12,
        };
  const actionFont =
    lang === 'en'
      ? fontFamilies.interSemiBold
      : scriptTitleFont(lang, fontFamilies.devanagariBold);
  const blocked = kind === 'reminderBlocked';
  const openReminderSetup = () => navigation.navigate('MoreTab', { screen: 'Reminders', initial: false });
  const onAction = widgetKind
    ? addWidget
    : kind === 'retry' ? retryVerseSchedule
    : home && kind === 'reminder' ? openReminderSetup
    : blocked
      ? () => {
          settingsRequested.current = true;
          void Linking.openSettings().catch(() => {
            settingsRequested.current = false;
          });
        }
      : turnOn;
  const actionLabel =
    kind === 'widget'
      ? pick(lang, {
          hi: 'श्लोक और पंचांग विजेट जोड़ें',
          en: 'Add the verse and Panchang widgets',
          gu: 'શ્લોક અને પંચાંગ વિજેટ ઉમેરો',
          kn: 'ಶ್ಲೋಕ ಮತ್ತು ಪಂಚಾಂಗ ವಿಜೆಟ್‌ಗಳನ್ನು ಸೇರಿಸಿ',
          mr: 'श्लोक आणि पंचांग विजेट जोडा',
          te: 'శ్లోకం & పంచాంగం విడ్జెట్‌లను జోడించండి',
        })
      : kind === 'panchangWidget'
        ? pick(lang, {
            hi: 'पंचांग विजेट जोड़ें',
            en: 'Add the Panchang widget',
            gu: 'પંચાંગ વિજેટ ઉમેરો',
            kn: 'ಪಂಚಾಂಗ ವಿಜೆಟ್ ಸೇರಿಸಿ',
            mr: 'पंचांग विजेट जोडा',
            te: 'పంచాంగం విడ్జెట్‌ను జోడించండి',
          })
        : blocked
          ? pick(lang, {
              hi: 'सूचना सेटिंग खोलें',
              en: 'Open notification settings',
              gu: 'સૂચના સેટિંગ્સ ખોલો',
              kn: 'ಅಧಿಸೂಚನೆ ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯಿರಿ',
              mr: 'सूचना सेटिंग्ज उघडा',
              te: 'నోటిఫికేషన్ సెట్టింగ్‌లు తెరవండి',
            })
          : pick(lang, {
              hi: 'दैनिक श्लोक स्मरण चालू करें',
              en: 'Turn on the daily verse reminder',
              gu: 'દૈનિક શ્લોક સ્મરણ ચાલુ કરો',
              kn: 'ದೈನಿಕ ಶ್ಲೋಕ ಸ್ಮರಣೆ ಆನ್ ಮಾಡಿ',
              mr: 'दैनिक श्लोक स्मरण सुरू करा',
              te: 'దైనిక శ్లోక స్మరణ ఆన్ చేయండి',
            });
  const notNow = pick(lang, {
    hi: 'अभी नहीं',
    en: 'Not now',
    gu: 'હમણાં નહીં',
    kn: 'ಈಗ ಬೇಡ',
    mr: 'आता नको',
    te: 'ఇప్పుడు వద్దు',
  });

  return (
    <>
      <View
        testID={`daily-bhakti-nudge-${kind}`}
        style={[
          styles.strip,
          {
            backgroundColor: colors.parchmentSoft,
            borderColor: colors.goldChipBg,
            borderRadius: radii.md,
            marginBottom: spacing.md,
            paddingLeft: spacing.md,
          },
        ]}
      >
        <View
          style={[
            styles.disc,
            { backgroundColor: blocked ? colors.goldTint : colors.saffronTint },
          ]}
        >
          <AppIcon
            name={widgetKind ? 'widgets' : 'bell'}
            size={18}
            color={blocked ? colors.inkMuted : colors.saffronDeep}
          />
        </View>
        <View style={styles.copy}>
          {confirmation ? (
            <Text
              style={[
                styles.confirmation,
                { color: colors.saffronDeep, fontFamily: actionFont },
              ]}
            >
              ✓ {confirmation}
            </Text>
          ) : null}
          <Text
            style={[styles.title, { color: colors.ink, fontFamily: titleFont }]}
          >
            {copy.title}
          </Text>
          <Text
            style={[styles.subtitle, subtitleStyle, { color: colors.inkMuted }]}
          >
            {copy.subtitle}
          </Text>
        </View>
        <Pressable
          testID={`daily-bhakti-nudge-${kind}-action`}
          onPress={onAction}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={kind === 'retry' || (home && kind === 'reminder') ? copy.action : offered.length === 1 && offered[0] === 'verse' ? copy.subtitle : actionLabel}
          hitSlop={4}
          style={({ pressed }) => [
            styles.action,
            blocked
              ? {
                  borderWidth: 1,
                  borderColor: colors.saffronDeep,
                  backgroundColor: 'transparent',
                }
              : { backgroundColor: colors.saffronDeep },
            {
              borderRadius: radii.pill,
              paddingHorizontal: spacing.md,
              opacity: busy ? 0.6 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.actionText,
              {
                fontFamily: actionFont,
                color: blocked ? colors.saffronDeep : colors.onPrimary,
              },
            ]}
          >
            {copy.action}
          </Text>
        </Pressable>
        <Pressable
          testID={`daily-bhakti-nudge-${kind}-dismiss`}
          onPress={() =>
            persist(
              widgetKind
                ? { widgetDismissedAt: Date.now() }
                : { reminderDismissedAt: Date.now() },
            )
          }
          accessibilityRole="button"
          accessibilityLabel={notNow}
          style={({ pressed }) => [styles.dismiss, pressed && { opacity: 0.6 }]}
        >
          <AppIcon name="close" size={16} color={colors.inkMuted} />
        </Pressable>
      </View>
      {Platform.OS === 'ios' && sheetOpen ? (
        <WidgetHowToSheet
          visible={sheetOpen}
          widgets={offered}
          previewLines={previewLines}
          onClose={() => setSheetOpen(false)}
          onDone={() => finishSheet(false)}
          onGallery={() => finishSheet(true)}
        />
      ) : null}
    </>
  );
}

/**
 * iOS cannot place a widget for the app, so "Add" opens this sheet instead: a
 * facsimile of each offered widget on its own sketch plate (design.md §59) — the
 * verse at Wide above the Panchang at Small — and the WidgetKit steps that add them.
 * The Android launch offer uses the same previews before its system pin dialog.
 */
export function WidgetHowToSheet({
  visible,
  widgets,
  previewLines,
  onClose,
  onDone,
  onGallery,
  onAdd,
}: {
  visible: boolean;
  widgets: readonly NudgeWidget[];
  previewLines: readonly string[];
  onClose: () => void;
  onDone: () => void;
  onGallery: () => void;
  onAdd?: () => void;
}) {
  const { lang } = useGitaLanguage();
  return (
    <QuietCompanionSheet
      visible={visible}
      title={pick(lang, {
        hi: 'हर नज़र में थोड़ा अध्यात्म।',
        en: 'A little devotion, at a glance.',
        gu: 'દરેક નજરમાં થોડું અધ્યાત્મ.',
        kn: 'ಪ್ರತಿ ನೋಟದಲ್ಲಿ ಸ್ವಲ್ಪ ಅಧ್ಯಾತ್ಮ.',
        mr: 'प्रत्येक नजरेत थोडे अध्यात्म.',
        te: 'ప్రతి చూపులో కొంచెం ఆధ్యాత్మికత.',
      })}
      kicker={pick(lang, {
        hi: 'आपकी होम स्क्रीन पर',
        en: 'On your Home Screen',
        gu: 'તમારી હોમ સ્ક્રીન પર',
        kn: 'ನಿಮ್ಮ ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ',
        mr: 'तुमच्या होम स्क्रीनवर',
        te: 'మీ హోమ్ స్క్రీన్‌పై',
      })}
      art="category-granth-open-scripture"
      primary={
        Platform.OS === 'android'
          ? pick(lang, {
              hi: widgets.length > 1 ? 'दोनों विजेट जोड़ें' : 'पंचांग जोड़ें',
              en: widgets.length > 1 ? 'Add both widgets' : 'Add Panchang',
              gu: 'વિજેટ ઉમેરો',
              kn: 'ವಿಜೆಟ್ ಸೇರಿಸಿ',
              mr: 'विजेट जोडा',
              te: 'విడ్జెట్ జోడించండి',
            })
          : pick(lang, { hi: 'ठीक है', en: 'Got it', gu: 'ઠીક છે', kn: 'ಸರಿ', mr: 'ठीक आहे', te: 'సరే' })
      }
      onPrimary={Platform.OS === 'android' ? (onAdd ?? onGallery) : onDone}
      secondary={pick(lang, {
        hi: 'अभी नहीं',
        en: 'Not now',
        gu: 'હમણાં નહીં',
        kn: 'ಈಗ ಬೇಡ',
        mr: 'आता नको',
        te: 'ఇప్పుడు వద్దు',
      })}
      onSecondary={onClose}
    >
      <WidgetHowToBody visible={visible} widgets={widgets} previewLines={previewLines} />
    </QuietCompanionSheet>
  );
}

/** Shared inline body keeps first-run widget instructions inside the existing Modal. */
export function WidgetHowToBody({
  visible = true,
  widgets,
  previewLines = [],
}: {
  visible?: boolean;
  widgets: readonly NudgeWidget[];
  previewLines?: readonly string[];
}) {
  const { colors, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const [payload, setPayload] = useState<WidgetPayloadState>({
    kind: 'missing',
  });
  const showsPanchang = widgets.includes('panchang');
  useEffect(() => {
    if (!visible || !showsPanchang) return;
    let alive = true;
    readWidgetPayload()
      .then((state) => {
        if (alive) setPayload(state);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [visible, showsPanchang]);

  const titleFont = scriptTitleFont(lang, fontFamilies.devanagariBold);
  const bodyFont = scriptBodyFont(lang, fontFamilies.devanagari);
  const steps = [
    pick(lang, {
      hi: 'होम स्क्रीन को दबाकर रखें',
      en: 'Long-press the Home Screen',
      gu: 'હોમ સ્ક્રીન દબાવી રાખો',
      kn: 'ಹೋಮ್ ಸ್ಕ್ರೀನ್ ಒತ್ತಿಹಿಡಿಯಿರಿ',
      mr: 'होम स्क्रीन दाबून ठेवा',
      te: 'హోమ్ స్క్రీన్‌ను నొక్కి పట్టుకోండి',
    }),
    pick(lang, {
      hi: 'संपादित करें या + चुनें',
      en: 'Tap Edit or +',
      gu: 'Edit અથવા + પસંદ કરો',
      kn: 'Edit ಅಥವಾ + ಆಯ್ಕೆಮಾಡಿ',
      mr: 'Edit किंवा + निवडा',
      te: 'Edit లేదా + ఎంచుకోండి',
    }),
    ...widgets.map((content, index) => {
      const name = IOS_WIDGET_NAMES[content];
      const size = widgetSizeLabel(
        widgetCatalogEntry(content).recommended,
        lang,
      );
      return index === 0
        ? pick(lang, {
            hi: `“Vedansh” खोजें, “${name}” को ${size} आकार में जोड़ें`,
            en: `Search “Vedansh”, add “${name}” at ${size}`,
            gu: `“Vedansh” શોધો, “${name}” ${size} કદમાં ઉમેરો`,
            kn: `“Vedansh” ಹುಡುಕಿ, “${name}” ಅನ್ನು ${size} ಗಾತ್ರದಲ್ಲಿ ಸೇರಿಸಿ`,
            mr: `“Vedansh” शोधा, “${name}” ${size} आकारात जोडा`,
            te: `“Vedansh” వెతకండి, “${name}”ను ${size} పరిమాణంలో జోడించండి`,
          })
        : pick(lang, {
            hi: `फिर + चुनें, “${name}” को ${size} आकार में जोड़ें`,
            en: `Tap + again, add “${name}” at ${size}`,
            gu: `ફરી + પસંદ કરો, “${name}” ${size} કદમાં ઉમેરો`,
            kn: `ಮತ್ತೆ + ಆಯ್ಕೆಮಾಡಿ, “${name}” ಅನ್ನು ${size} ಗಾತ್ರದಲ್ಲಿ ಸೇರಿಸಿ`,
            mr: `पुन्हा + निवडा, “${name}” ${size} आकारात जोडा`,
            te: `మళ్లీ + ఎంచుకోండి, “${name}”ను ${size} పరిమాణంలో జోడించండి`,
          });
    }),
  ];
  const brand = (
    <Text style={[styles.sheetBrand, { color: WIDGET_TEXT_TOKENS.gold }]}>
      ॐ वेदांश़
    </Text>
  );

  // The Panchang facsimile reads the published widget snapshot, so it shows what the
  // placed widget will: the tithi running now, its तक line and sunrise. Before the
  // snapshot exists it keeps the eyebrow alone rather than inventing a day.
  const now = new Date();
  const day =
    payload.kind === 'ready'
      ? payload.payload.panchang.days.find(
          (item) => item.dateKey === widgetDateKey(now, WIDGET_TIME_ZONE),
        )
      : undefined;
  const verseLines = previewLines.length ? previewLines : payload.kind === 'ready'
    ? widgetLinesOrEmpty(payload.payload.verses.days.find((item) => item.dateKey === widgetDateKey(now, WIDGET_TIME_ZONE))?.lines, lang)
    : [];
  const tithi = day ? runningTithi(day, now) : undefined;
  const panchangEyebrow =
    day && payload.kind === 'ready'
      ? `${widgetText(day.representedDate, lang)} · ${widgetText(payload.payload.panchang.cityLabel, lang)}`
      : pick(lang, {
          hi: 'आज का पंचांग',
          en: 'Today’s Panchang',
          gu: 'આજનું પંચાંગ',
          kn: 'ಇಂದಿನ ಪಂಚಾಂಗ',
          mr: 'आजचे पंचांग',
          te: 'ఈరోజు పంచాంగం',
        });

  const preview = (content: NudgeWidget) => {
    const size = widgetCatalogEntry(content).recommended;
    const art =
      size === 'lock'
        ? undefined
        : widgetBackgroundImages[widgetBackgroundName(content, size)];
    const style = [
      content === 'verse' ? styles.sheetPreview : styles.sheetPanchang,
      {
        backgroundColor: colors.parchmentSoft,
        borderColor: colors.divider,
        borderRadius: radii.xl,
      },
    ];
    const body =
      content === 'verse' ? (
        <>
          <Text
            style={[
              styles.sheetEyebrow,
              { color: WIDGET_TEXT_TOKENS.saffronDeep, fontFamily: titleFont },
            ]}
          >
            {pick(lang, {
              hi: 'आज का श्लोक',
              en: 'Today’s verse',
              gu: 'આજનો શ્લોક',
              kn: 'ಇಂದಿನ ಶ್ಲೋಕ',
              mr: 'आजचा श्लोक',
              te: 'ఈరోజు శ్లోకం',
            })}
          </Text>
          <Text
            numberOfLines={3}
            style={[
              styles.sheetVerse,
              { color: WIDGET_TEXT_TOKENS.ink, fontFamily: bodyFont },
            ]}
          >
            {verseLines.length
              ? verseLines.join(' · ')
              : pick(lang, {
                  hi: 'विजेट तैयार करने के लिए वेदांश़ खोलें',
                  en: 'Open Vedansh to prepare your widget',
                  gu: 'વિજેટ તૈયાર કરવા વેદાંશ ખોલો',
                  kn: 'ವಿಜೆಟ್ ಸಿದ್ಧಪಡಿಸಲು ವೇದಾಂಶ ತೆರೆಯಿರಿ',
                  mr: 'विजेट तयार करण्यासाठी वेदांश उघडा',
                  te: 'విడ్జెట్ సిద్ధం చేయడానికి వేదాంశ్ తెరవండి',
                })}
          </Text>
          {brand}
        </>
      ) : (
        <>
          <Text
            numberOfLines={1}
            style={[
              styles.sheetEyebrow,
              { color: WIDGET_TEXT_TOKENS.saffronDeep, fontFamily: titleFont },
            ]}
          >
            {panchangEyebrow}
          </Text>
          <View>
            {tithi ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.sheetTithi,
                  { color: WIDGET_TEXT_TOKENS.ink, fontFamily: titleFont },
                ]}
              >
                {widgetText(tithi.name, lang)}
              </Text>
            ) : null}
            {[(tithi?.till ? widgetText(tithi.till, lang) : undefined), (day ? widgetText(day.sunrise, lang) : undefined)]
              .filter(Boolean)
              .map((line) => (
                <Text
                  key={line}
                  numberOfLines={1}
                  style={[
                    styles.sheetMeta,
                    { color: WIDGET_TEXT_TOKENS.inkMuted },
                  ]}
                >
                  {line}
                </Text>
              ))}
          </View>
          {brand}
        </>
      );
    return (
      <View
        key={content}
        accessible
        accessibilityRole="image"
        accessibilityLabel={
          content === 'verse'
            ? 'Daily verse widget preview'
            : 'Panchang widget preview'
        }
      >
        {art ? (
          <ImageBackground
            source={art}
            resizeMode="cover"
            style={style}
            imageStyle={{ borderRadius: radii.xl }}
          >
            {body}
          </ImageBackground>
        ) : (
          <View style={style}>{body}</View>
        )}
      </View>
    );
  };

  return (
    <>
      <View
        testID="daily-bhakti-widget-sheet"
        style={{ gap: 16, marginTop: 20 }}
      >
        {widgets.map(preview)}
      </View>
      {Platform.OS === 'ios' ? (
        <View style={{ gap: 12, marginTop: 20 }}>
          {steps.map((line, index) => (
            <View key={index} style={styles.step}>
              <View
                style={[
                  styles.stepNumber,
                  { backgroundColor: colors.saffronTint },
                ]}
              >
                <Text
                  style={{
                    color: colors.saffronDeep,
                    fontFamily: fontFamilies.inter,
                    fontSize: 12,
                  }}
                >
                  {index + 1}
                </Text>
              </View>
              <Text
                style={[
                  styles.stepText,
                  { color: colors.inkSoft, fontFamily: bodyFont },
                ]}
              >
                {line}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text
          style={{
            fontFamily: bodyFont,
            color: colors.inkMuted,
            fontSize: 14,
            marginTop: 15,
          }}
        >
          {pick(lang, {
            hi: 'फ़ोन हर विजेट के लिए अलग से पूछेगा।',
            en: 'Your phone asks separately for each widget.',
            gu: 'ફોન દરેક વિજેટ માટે અલગથી પૂછશે.',
            kn: 'ಪ್ರತಿ ವಿಜೆಟ್‌ಗೆ ಫೋನ್ ಪ್ರತ್ಯೇಕವಾಗಿ ಕೇಳುತ್ತದೆ.',
            mr: 'फोन प्रत्येक विजेटसाठी वेगळे विचारेल.',
            te: 'ప్రతి విడ్జెట్‌కు ఫోన్ విడిగా అడుగుతుంది.',
          })}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingVertical: 8,
  },
  disc: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0 },
  confirmation: { fontSize: 11, lineHeight: 16 },
  title: { fontSize: 14, lineHeight: 20 },
  subtitle: { lineHeight: 18 },
  action: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 13 },
  dismiss: {
    width: 36,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 14, 3, 0.45)',
  },
  sheet: {
    maxHeight: '92%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingBottom: 34,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  sheetTitle: { fontSize: 20, textAlign: 'center' },
  sheetPreview: {
    minHeight: 142,
    borderWidth: 1,
    padding: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  sheetEyebrow: { fontSize: 12 },
  sheetVerse: { fontSize: 16, lineHeight: 26, marginVertical: 8 },
  // The Small cell: a square half the sheet wide, left-aligned as it sits on the Home Screen.
  sheetPanchang: {
    width: 148,
    aspectRatio: 1,
    borderWidth: 1,
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  sheetTithi: { fontSize: 22, lineHeight: 33 },
  sheetMeta: { fontFamily: fontFamilies.inter, fontSize: 12, lineHeight: 18 },
  sheetBrand: { fontFamily: fontFamilies.devanagariBold, fontSize: 11 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontFamily: fontFamilies.interSemiBold, fontSize: 13 },
  stepText: { flex: 1, fontSize: 14, lineHeight: 21 },
  sheetPrimary: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryText: { fontSize: 15 },
  sheetLink: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  sheetLinkText: { fontSize: 13 },
});
