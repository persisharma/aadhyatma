import { CardIcon, CardRow } from './CardRow';
import { useJapamAlarms } from '@/contexts/JapamAlarmsContext';
import { useRoutines } from '@/contexts/RoutineContext';
import { useSadhana } from '@/contexts/SadhanaContext';
import { formatTimeLabel, repeatSummary, JAPAM_ALARM_IDENTIFIER_PREFIX } from '@/notifications/japamAlarms';
import type { TimeOfDay } from '@/notifications/pure';
import { FESTIVE_HOUR, FESTIVE_MINUTE } from '@/notifications/festiveReminderPure';
import { FESTIVE_REMINDERS } from '@/notifications/festiveReminders';
import { fontFamilies } from '@/theme/typography';
import React, { useEffect, useState } from 'react';
import { useTheme } from '@/theme/ThemeContext';
import AppIcon from '../AppIcon';
import { Pressable, AppState, View, Text } from 'react-native';
import type { NotificationRequest } from 'expo-notifications';
import {
  observeSchedule,
  queuedTimes,
  failedSchedule,
  refreshSchedules,
} from '@/notifications/scheduleAudit';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { Action, Label, Panel, useCopy } from './Panel';

export default function ReminderCentre({
  blocked,
  undecided,
  daily,
  festive,
  retry,
  alarms,
  edit,
  times,
  editFestive,
  practice,
  loading = false,
}: {
  blocked: boolean;
  undecided?: boolean;
  daily: boolean;
  festive: boolean;
  retry: () => void;
  alarms: () => void;
  edit: () => void;
  times: TimeOfDay[];
  editFestive: () => void;
  practice: (screen: 'RoutineList' | 'SadhanaPrograms') => void;
  loading?: boolean;
}) {
  const [requests, set] = useState<NotificationRequest[] | null>();
  const { lang } = useGitaLanguage();
  const t = useCopy();
  const { colors, typography } = useTheme();
  const japam = useJapamAlarms();
  const routine = useRoutines();
  const sadhana = useSadhana();
  const [expandPractice, togglePractice] = useState(false);
  const [revision, refresh] = React.useReducer((v: number) => v + 1, 0);
  const activeAlarms = japam.alarms.filter((a) => a.enabled);
  const routines = routine.routines.filter((r) => r.reminder);
  const programs = sadhana.activeEnrollments.filter(
    (e) => e.status === 'active' && sadhana.reminderProgramIds.includes(e.programId),
  );
  const dailyTimes = times.map(formatTimeLabel);
  // Keep the saved time visible when a user switches the last alarm off.
  const displayedAlarms = activeAlarms.length ? activeAlarms : japam.alarms;
  const alarmTimes = displayedAlarms.map((a) => formatTimeLabel(a.time));
  const practiceTimes = Array.from(
    new Set([
      ...routines.map((r) => formatTimeLabel(r.reminder!)),
      ...(programs.length ? [dailyTimes[0] ?? '07:00'] : []),
    ]),
  );
  // Invalidate the old read immediately after an edit, even on native alarm
  // backends that do not publish an expo schedule event.
  const planKey = JSON.stringify([
    blocked,
    daily,
    festive,
    dailyTimes,
    japam.permissionStatus,
    activeAlarms.map((a) => [a.id, a.time, a.repeatDays, a.skipNextDate]),
    routines.map((r) => [r.id, r.reminder]),
    programs.map((e) => e.programId),
  ]);
  useEffect(() => {
    let active = true,
      token = 0;
    const read = async () => {
      const current = ++token;
      try {
        const api = require('expo-notifications') as typeof import('expo-notifications');
        const list = await api.getAllScheduledNotificationsAsync();
        if (active && token === current) set(list);
      } catch {
        if (active && token === current) set(null);
      }
    };
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      timer = setTimeout(read, 350);
    };
    const unsubscribe = observeSchedule(check);
    const app = AppState.addEventListener('change', check);
    set(undefined);
    void read();
    const minute = setInterval(read, 60000);
    return () => {
      active = false;
      clearInterval(minute);
      clearTimeout(timer);
      app.remove();
      unsubscribe();
    };
  }, [planKey, revision]);
  const name = (hi: string, en: string) => contentByLang(lang, hi, en);
  const families = [
    ['daily-verse', t('days')],
    [JAPAM_ALARM_IDENTIFIER_PREFIX, t('alarmList')],
    ['vrat-reminder', name('व्रत', 'Vrat')],
    ['festive-reminder', t('festive')],
    ['routine-reminder', t('routine')],
    ['sadhana-reminder', name('संकल्प', 'Sankalp')],
    ['muhurat-reminder', name('मुहूर्त', 'Muhurat')],
    ['janma-tithi-reminder', name('जन्म तिथि', 'Janma Tithi')],
    ['pitru-smaran-reminder', name('पितृ स्मरण', 'Pitru Smaran')],
    ['pitru-paksha-reminder', name('पितृ पक्ष', 'Pitru Paksha')],
    ['return-reminder', t('back')],
  ];
  const now = Date.now();
  const enabled: Record<string, boolean> = {
    'daily-verse': daily,
    'festive-reminder': festive,
    'routine-reminder': routines.length > 0,
    'sadhana-reminder': programs.length > 0,
    [JAPAM_ALARM_IDENTIFIER_PREFIX]: activeAlarms.length > 0 && japam.permissionStatus === 'granted',
  };
  // The OS may still hold the preceding plan during a re-arm. Its old
  // identifiers must not mark a newly edited setting as queued.
  const currentRequests = requests?.filter(({ identifier: id }) => {
    if (id.startsWith('daily-verse:') && /:\d{4}$/.test(id))
      return dailyTimes.some((time) => id.endsWith(':' + time.replace(':', '')));
    if (id.startsWith(JAPAM_ALARM_IDENTIFIER_PREFIX + ':'))
      return activeAlarms.some((a) => id.split(':')[1] === a.id);
    if (id.startsWith('routine-reminder:'))
      return routines.some((r) => id.startsWith('routine-reminder:' + r.id + ':'));
    if (id.startsWith('sadhana-reminder:'))
      return programs.some((e) => id.startsWith('sadhana-reminder:' + e.programId + ':'));
    return true;
  });
  const rows = families.map(([prefix, label]) => ({
    label,
    prefix,
    ...queuedTimes(currentRequests ?? [], prefix, now),
    failed: failedSchedule(prefix),
    enabled: enabled[prefix] !== false,
  }));
  const next = rows.filter((r) => r.first && r.enabled).sort((a, b) => a.first - b.first)[0];
  const format = (v: number) =>
    new Date(v).toLocaleString(lang, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  const nextAlert =
    next && currentRequests?.find((request) => queuedTimes([request], next.prefix, now).first === next.first);
  const title = nextAlert?.content.title?.trim();
  const clock = (value: number) =>
    new Date(value).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const date = (value: number) =>
    new Date(value).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short' });
  const [show, setShow] = useState(false);
  const summary = (row: (typeof rows)[number]) => {
    if (row.prefix === JAPAM_ALARM_IDENTIFIER_PREFIX && japam.permissionStatus !== 'granted')
      return t(activeAlarms.length ? 'denied' : 'off');
    if (blocked) return t(undecided ? 'off' : 'blocked');
    if (!row.enabled && !row.count) return t('off');
    if (row.failed) return t('failed');
    if (!row.count) {
      const off = (row.prefix === 'daily-verse' && !daily) || (row.prefix === 'festive-reminder' && !festive);
      return t(off ? 'off' : 'empty');
    }
    if (!row.first) return t('unknown');
    const display = show ? format : date;
    const range = display(row.first) + (row.last > row.first ? ' → ' + display(row.last) : '');
    return row.count + ' · ' + range + (row.unknown ? ' · ' + t('unknown') : '');
  };
  const status = (...prefixes: string[]) => {
    const group = rows.filter((r) => prefixes.includes(r.prefix) && r.enabled);
    const isAlarm = prefixes.includes(JAPAM_ALARM_IDENTIFIER_PREFIX);
    if (loading || (isAlarm && japam.isLoading)) return '…';
    if (isAlarm && activeAlarms.length && japam.permissionStatus !== 'granted') return t('denied');
    if (!group.length) return t('off');
    // AlarmKit has a separate grant. Its saved schedule is not proof of a
    // queued notification and can stay enabled with notifications blocked.
    if (!isAlarm && blocked) return t('denied');
    if (group.some((r) => r.failed)) return t('retry');
    if (group.every((r) => r.first)) return t('queued');
    return t('on');
  };
  const errors = rows.filter((r) => r.failed);
  const retryAll = () => {
    retry();
    refreshSchedules();
    refresh();
  };
  const state = loading
    ? '…'
    : blocked
      ? t(undecided ? 'off' : 'blocked')
      : requests === undefined
        ? '…'
        : requests === null
          ? t('unknown')
          : next
            ? clock(next.first)
            : rows.some((r) => r.enabled && r.count)
              ? t('unknown')
              : t('empty');
  const verified = !blocked && !loading && !!next;
  const practiceStatus =
    routine.listStatus === 'error' || routine.invalidRoutineList
      ? t('unknown')
      : routine.listStatus === 'loading' || sadhana.isLoading
        ? '…'
        : status('routine-reminder', 'sadhana-reminder');
  return (
    <View style={{ gap: 10 }}>
      <View testID="reminder-summary">
        <Panel selected>
          <View
            testID="reminder-headline"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 84 }}
          >
            <CardIcon name="bell" size={64} />
            <View style={{ flex: 1 }}>
              <Label accent>{blocked ? t('notifications') : t('next')}</Label>
              {verified ? (
                <Text
                  testID="next-alert-time"
                  style={{
                    ...typography.screenTitle,
                    fontFamily: fontFamilies.interSemiBold,
                    color: colors.saffronDeep,
                  }}
                >
                  {state}
                </Text>
              ) : (
                <Text
                  style={{
                    ...typography.practiceHeroTitle,
                    fontFamily: typography.readerTitle.fontFamily,
                    color: colors.saffronDeep,
                  }}
                >
                  {state}
                </Text>
              )}
              {verified && (
                <Label>
                  {next.label} · {date(next.first)}
                </Label>
              )}
              {verified && !!title && title.toLowerCase() !== next.label.toLowerCase() && (
                <Label muted>{title}</Label>
              )}
            </View>
          </View>
          <Pressable
            testID="show-queue"
            accessibilityRole="button"
            accessibilityState={{ expanded: show }}
            onPress={blocked ? edit : () => setShow(!show)}
            style={{
              borderTopWidth: 1,
              borderColor: colors.divider,
              minHeight: 44,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <AppIcon
              name={blocked ? 'settings' : verified && !next.failed ? 'verified' : 'info'}
              size={18}
              color={colors.saffronDeep}
            />
            <View style={{ flex: 1 }}>
              <Label muted>
                {blocked
                  ? t('alarm')
                  : verified && !show && !next.failed
                    ? !next.unknown && next.last > next.first
                      ? t('through').replace('{name}', next.label).replace('{date}', date(next.last))
                      : summary(next)
                    : t('queue')}
              </Label>
            </View>
            <AppIcon
              name={blocked ? 'next' : show ? 'caretUp' : 'caretDown'}
              size={15}
              color={colors.saffronDeep}
            />
          </Pressable>
          {!blocked &&
            show &&
            requests &&
            rows.map((r) => (
              <View key={r.prefix}>
                <Label>{r.label}</Label>
                <Label muted>{summary(r)}</Label>
              </View>
            ))}
          {!blocked &&
            !loading &&
            !errors.length &&
            (show || requests === null || (!next && rows.some((r) => r.enabled && enabled[r.prefix]))) && (
              <Action icon="retry" onPress={retryAll}>
                {t('refresh')}
              </Action>
            )}
        </Panel>
      </View>
      {!blocked && errors.length > 0 && (
        <>
          <Label heading accent>
            {t('attention')} · {errors.length}
          </Label>
          <Panel selected>
            {errors.map((r) => (
              <CardRow
                first
                key={r.prefix}
                icon={r.prefix === 'vrat-reminder' ? 'vrat' : 'bell'}
                title={r.label}
                detail={t('scheduleError')}
              />
            ))}
            <Action primary icon="retry" onPress={retryAll}>
              {t('retrySchedule')}
            </Action>
          </Panel>
        </>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Label heading accent>
          {t('allReminders')}
        </Label>
        <Action quiet onPress={edit}>
          {t('manage')}
        </Action>
      </View>
      <Panel rows>
        <CardRow
          testID="reminder-daily"
          first
          icon="granth"
          title={t('days')}
          detail={dailyTimes.length ? t('everyDay') + ' · ' + dailyTimes.join(', ') : t('notSet')}
          value={status('daily-verse')}
          onPress={edit}
        />
        <CardRow
          testID="reminder-japam"
          icon="alarm"
          title={t('alarmList')}
          detail={
            alarmTimes.length
              ? (displayedAlarms.length === 1
                  ? repeatSummary(displayedAlarms[0].repeatDays, lang)
                  : t('alarmCount').replace('{n}', String(displayedAlarms.length))) +
                ' · ' +
                alarmTimes.join(', ')
              : t('notSet')
          }
          value={status(JAPAM_ALARM_IDENTIFIER_PREFIX)}
          onPress={alarms}
        />
        <CardRow
          testID="reminder-festivals"
          icon="city"
          title={t('festive')}
          detail={
            t('occasions').replace('{n}', String(FESTIVE_REMINDERS.length)) +
            ' · ' +
            formatTimeLabel({ hour: FESTIVE_HOUR, minute: FESTIVE_MINUTE }) +
            ' IST'
          }
          value={status('festive-reminder')}
          onPress={editFestive}
        />
        <CardRow
          testID="reminder-practice"
          icon="practice"
          title={t('programs')}
          detail={practiceTimes.join(', ') || t('notSet')}
          value={practiceStatus}
          expanded={expandPractice}
          onPress={() => togglePractice(!expandPractice)}
        />
        {expandPractice && (
          <>
            <Action quiet onPress={() => practice('RoutineList')}>
              {t('routines') + ' · ' + routines.length}
            </Action>
            <Action quiet onPress={() => practice('SadhanaPrograms')}>
              {t('sankalps') + ' · ' + programs.length}
            </Action>
          </>
        )}
      </Panel>
    </View>
  );
}
