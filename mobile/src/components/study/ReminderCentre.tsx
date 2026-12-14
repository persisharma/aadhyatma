import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';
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
  daily,
  festive,
  retry,
  alarms,
  edit,
}: {
  blocked: boolean;
  daily: boolean;
  festive: boolean;
  retry: () => void;
  alarms: () => void;
  edit: () => void;
}) {
  const [requests, set] = useState<NotificationRequest[] | null>();
  const { lang } = useGitaLanguage();
  const t = useCopy();
  useEffect(() => {
    let active = true,
      token = 0;
    const read = async () => {
      const current = ++token;
      try {
        const api = await import('expo-notifications');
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
  const [show, setShow] = useState(false);
  return (
    <Panel selected>
      <Label heading>
        {blocked
          ? t('blocked')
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
        <Label>
          {next.label} · {format(next.first)}
        </Label>
      )}
      {!blocked && nextAlert && <Label muted>{nextAlert.content.title}</Label>}
      {!blocked && next && next.last > next.first && (
        <Label muted>
          {t('queue')} · {next.count} → {format(next.last)}
        </Label>
      )}
      {rows
        .filter((r) => r.failed)
        .map((r) => (
          <Label key={r.prefix}>
            {r.label} · {t('failed')}
          </Label>
        ))}
      <Action onPress={() => setShow(!show)}>{t('queue') + (show ? ' −' : ' +')}</Action>
      {show &&
        rows.map((r) => (
          <Panel key={r.prefix}>
            <Label heading>{r.label}</Label>
            <Label>
              {blocked
                ? t('blocked')
                : !requests
                  ? t('unknown')
                  : r.count
                    ? String(r.count) +
                      ' · ' +
                      (r.first
                        ? format(r.first) + (r.last > r.first ? ' → ' + format(r.last) : '')
                        : t('unknown'))
                    : (r.prefix === 'daily-verse' && !daily) || (r.prefix === 'festive-reminder' && !festive)
                      ? t('off')
                      : t('empty')}
            </Label>
          </Panel>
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
