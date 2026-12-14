import React, { useEffect, useState } from 'react';
import { useTheme } from '@/theme/ThemeContext';
import AppIcon from '../AppIcon';
import { AppState, View, Text } from 'react-native';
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
}: {
  blocked: boolean;
  undecided?: boolean;
  daily: boolean;
  festive: boolean;
  retry: () => void;
  alarms: () => void;
  edit: () => void;
}) {
  const [requests, set] = useState<NotificationRequest[] | null>();
  const { lang } = useGitaLanguage();
  const t = useCopy();
  const { colors, typography } = useTheme();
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
    void read();
    const minute = setInterval(read, 60000);
    return () => {
      active = false;
      clearInterval(minute);
      clearTimeout(timer);
      app.remove();
      unsubscribe();
    };
  }, []);
  const name = (hi: string, en: string) => contentByLang(lang, hi, en);
  const families = [
    ['daily-verse', t('days')],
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
  const rows = families.map(([prefix, label]) => ({
    label,
    prefix,
    ...queuedTimes(requests ?? [], prefix, Date.now()),
    failed: failedSchedule(prefix),
  }));
  const next = rows.filter((r) => r.first).sort((a, b) => a.first - b.first)[0];
  const format = (v: number) =>
    new Date(v).toLocaleString(lang, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  const nextAlert =
    next && requests?.find((request) => queuedTimes([request], next.prefix, Date.now()).first === next.first);
  const title = nextAlert?.content.title?.trim();
  const clock = (value: number) =>
    new Date(value).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const date = (value: number) =>
    new Date(value).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
  const [show, setShow] = useState(false);
  const summary = (row: (typeof rows)[number]) => {
    if (blocked) return t(undecided ? 'off' : 'blocked');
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
  return (
    <Panel selected>
      <Label heading>
        {blocked
          ? undecided
            ? t('off')
            : t('blocked')
          : !requests
            ? requests === null
              ? t('unknown')
              : '…'
            : next
              ? t('next')
              : rows.some((r) => r.count)
                ? t('unknown')
                : t('empty')}
      </Label>
      {!blocked && next && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AppIcon name="bell" size={36} color={colors.saffronDeep} />
            <View style={{ flex: 1 }}>
              <Text
                testID="next-alert-time"
                style={{ ...typography.readerTitle, fontSize: 30, lineHeight: 42, color: colors.ink }}
              >
                {clock(next.first)}
              </Text>
              <Label>
                {next.label} · {date(next.first)}
              </Label>
            </View>
          </View>
          {!!title && title.toLowerCase() !== next.label.toLowerCase() && <Label muted>{title}</Label>}
        </>
      )}
      {!blocked && next && !show && !next.failed && next.count > 1 && <Label muted>{summary(next)}</Label>}
      {!blocked && requests && (
        <Action testID="show-queue" onPress={() => setShow(!show)}>
          {t('queue') + (show ? ' −' : ' +')}
        </Action>
      )}
      {!blocked &&
        rows
          .filter((r) => r.failed || (requests && (show || (r.count > 0 && r !== next))))
          .map((r) => (
            <View
              key={r.prefix}
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 4,
                borderTopWidth: 1,
                borderColor: colors.divider,
                paddingVertical: 6,
              }}
            >
              <Label>{r.label}</Label>
              <Label muted>{summary(r)}</Label>
            </View>
          ))}
      {!blocked && (show || !next || rows.some((r) => r.failed)) && (
        <Action
          primary
          onPress={() => {
            retry();
            refreshSchedules();
          }}
        >
          {t('refresh')}
        </Action>
      )}
      {show && <Action onPress={edit}>{t('days')}</Action>}
      {show && <Action onPress={alarms}>{t('alarmList')}</Action>}
    </Panel>
  );
}
