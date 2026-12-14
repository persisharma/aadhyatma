import React, { useState, useEffect } from 'react';
import { AppState, View, Platform } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import { contentByLang } from '@/utils/localize';
import { formatClock, formatEndInstant, formatShortDate } from '@/panchang/muhuratFormat';
import { civilDateOf, isOnCivilDay } from '@/panchang/civilTime';
import { occasionAnchor, occasionReason } from '@/panchang/occasionSummary';
import { occasionRange } from '@/panchang/occasionTimingFormat';
import type { OccasionTiming } from '@/panchang/occasionTimings';
import type { ObservanceRule, PanchangData } from '@/panchang/types';
import { Action, Label, Panel, Sheet, TimelineStep, ActionRow, useCopy } from './Panel';
import ObservanceArtwork from '../ObservanceArtwork';
import { spacing } from '@/theme/spacing';

export function CityTime({ close, change }: { close: () => void; change: () => void }) {
  const t = useCopy();
  const { lang } = useGitaLanguage();
  const { location } = usePanchangLocation();
  const [changing, setChanging] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 10000);
    const sub = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  const d = civilDateOf(now);
  const pad = (v: number) => String(v).padStart(2, '0');
  return (
    <Sheet
      title={t('city')}
      close={close}
      visible={!changing}
      onDismiss={() => {
        if (changing) change();
      }}
    >
      {!isOnCivilDay(now, now) && (
        <Panel selected>
          <Label heading>{t('different')}</Label>
          <Label>{t('dateRule')}</Label>
        </Panel>
      )}
      <Panel selected>
        <Label heading>{contentByLang(lang, location.labelHi, location.labelEn)} · IST</Label>
        <Label>
          {formatShortDate(d, lang)} {d.getFullYear()} · {formatClock(now)}
        </Label>
        <Label muted>{t('local')}</Label>
      </Panel>
      <Panel>
        <Label heading>{t('phone')}</Label>
        <Label>
          {formatShortDate(now, lang)} {now.getFullYear()} · {pad(now.getHours())}:{pad(now.getMinutes())}
        </Label>
        <Label muted>{t('practice')}</Label>
      </Panel>
      <ActionRow>
        <Action onPress={close}>{t('close')}</Action>
        <Action primary onPress={() => (Platform.OS === 'ios' ? setChanging(true) : change())}>
          {t('changeCity')}
        </Action>
      </ActionRow>
    </Sheet>
  );
}

export function DateExplanation({
  rule,
  item,
  p,
  place,
  close,
  open,
  label,
}: {
  rule: ObservanceRule;
  item: OccasionTiming;
  p: PanchangData;
  place: string;
  close: () => void;
  open: () => void;
  label: string;
}) {
  const { lang } = useGitaLanguage();
  const t = useCopy();
  const [sources, setSources] = useState(false);

  const info = occasionAnchor(rule, p);
  if (!info) return null;
  const { anchor, tithi } = info;
  const text = (hi: string, en: string) => contentByLang(lang, hi, en);
  const events = item.windows.map((w) => ({
    at: +w.start,
    when: occasionRange(w, item.date, lang),
    deciding: false,
    what: text(w.labelHi, w.labelEn),
  }));
  events.push({
    at: +anchor,
    when: formatEndInstant(anchor, p.date, lang),
    deciding: true,
    what: text(tithi.nameHi, tithi.nameEn),
  });
  if (tithi.endTime)
    events.push({
      at: +tithi.endTime,
      when: formatEndInstant(tithi.endTime, p.date, lang),
      deciding: false,
      what: text(tithi.nameHi + ' समाप्त', tithi.nameEn + ' ends'),
    });
  return (
    <Sheet title={text('यह दिन क्यों?', 'Why this date?')} close={close}>
      <Label muted>
        {place} · {formatShortDate(item.date, lang)} · IST
      </Label>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <ObservanceArtwork rule={rule} size={78} variant="today" />
        <Label heading>{text(rule.nameHi, rule.nameEn)}</Label>
      </View>

      <View>
        {events
          .sort((a, b) => a.at - b.at)
          .map((e, j) => (
            <TimelineStep time={e.when} key={j} selected={e.deciding} last={j === events.length - 1}>
              <Label heading={e.deciding}>{e.what}</Label>
              {e.deciding && <Label muted>{t('deciding')}</Label>}
            </TimelineStep>
          ))}
      </View>
      <Action onPress={() => setSources(!sources)}>{t('rule')}</Action>
      {sources && (
        <Panel>
          <Label>
            {text('सूर्योदय', 'Sunrise')} {formatClock(p.sunrise)} · {text('सूर्यास्त', 'Sunset')}{' '}
            {formatClock(p.sunset)}
          </Label>
          <Label>{occasionReason(rule, p, lang)}</Label>
          <Label muted>Vedansh Panchang · {place}</Label>
        </Panel>
      )}
      <Action primary onPress={open}>
        {label}
      </Action>
    </Sheet>
  );
}
