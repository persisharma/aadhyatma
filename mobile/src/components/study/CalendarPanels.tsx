import { CardRow } from './CardRow';
import React, { useState, useEffect } from 'react';
import { AppState, View, Platform } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import { contentByLang } from '@/utils/localize';
import { formatClock, formatEndInstant, formatShortDate } from '@/panchang/muhuratFormat';
import { civilDayStart, civilDateOf, isOnCivilDay } from '@/panchang/civilTime';
import { occasionAnchor, occasionReason } from '@/panchang/occasionSummary';
import { occasionRangeParts } from '@/panchang/occasionTimingFormat';
import type { OccasionTiming } from '@/panchang/occasionTimings';
import type { ObservanceRule, PanchangData } from '@/panchang/types';
import { Action, Label, Panel, Sheet, TimelineStep, ActionRow, useCopy } from './Panel';
import ObservanceArtwork from '../ObservanceArtwork';
import { spacing } from '@/theme/spacing';

// This describes the phone's time zone, never a GPS location.
function phoneZone(now: Date, fallback: string) {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IST';
    const short = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
      .formatToParts(now)
      .find((p) => p.type === 'timeZoneName')?.value;
    const city =
      zone && zone.includes('/') && !zone.startsWith('Etc/')
        ? zone.split('/').pop()?.replace(/_/g, ' ')
        : undefined;
    return [city, short].filter(Boolean).join(' · ') || fallback;
  } catch {
    return fallback;
  }
}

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
  const city = contentByLang(lang, location.labelHi, location.labelEn);
  const different = !isOnCivilDay(now, now);
  const [expanded, expand] = useState<'city' | 'phone'>();
  const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const midnight = civilDayStart(tomorrow);
  const phoneMidnight =
    pad(midnight.getHours()) + ':' + pad(midnight.getMinutes()) + ' · ' + formatShortDate(midnight, lang);
  const phoneDate = formatShortDate(now, lang) + ' ' + now.getFullYear();
  const cityDate = d.toLocaleDateString(lang === 'en' ? 'en-GB' : lang, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return (
    <Sheet
      title={t('city')}
      close={close}
      visible={!changing}
      onDismiss={() => {
        if (changing) change();
      }}
      footer={
        <ActionRow>
          <Action onPress={() => (Platform.OS === 'ios' ? setChanging(true) : change())}>
            {t('changeCity')}
          </Action>
          <Action primary onPress={close}>
            {t('done')}
          </Action>
        </ActionRow>
      }
    >
      <Label centered muted>
        {cityDate}
      </Label>
      <Panel selected rows>
        <CardRow
          first
          testID="city-clock"
          clock
          icon="city"
          title={city + ' · IST'}
          detail={t('selectedCity')}
          value={formatClock(now)}
        />
        <CardRow
          testID="phone-clock"
          clock
          icon="phone"
          title={phoneZone(now, t('phone'))}
          detail={t('phone') + (different ? ' · ' + phoneDate : '')}
          value={pad(now.getHours()) + ':' + pad(now.getMinutes())}
        />
      </Panel>
      <Label heading accent>
        {t('whichDay')}
      </Label>
      <Panel rows>
        <CardRow
          first
          icon="sunrise"
          title={t('cityDay')}
          detail={t('followsCity').replace('{city}', city)}
          expanded={expanded === 'city'}
          onPress={() => expand(expanded === 'city' ? undefined : 'city')}
        />
        {expanded === 'city' && (
          <Label muted>
            {t('local')} · {cityDate} · IST
          </Label>
        )}
        <CardRow
          icon="practice"
          title={t('practice')}
          detail={t('followsPhone')}
          expanded={expanded === 'phone'}
          onPress={() => expand(expanded === 'phone' ? undefined : 'phone')}
        />
        {expanded === 'phone' && (
          <Label muted>
            {t('days')} · {t('alarmList')} · {phoneDate}
          </Label>
        )}
      </Panel>
      {different ? (
        <Label accent>
          {t('different')} · {t('dateRule')}
        </Label>
      ) : (
        now.getTimezoneOffset() !== -330 && (
          <Label muted>
            {t('midnight')
              .replace('{city}', city)
              .replace('{date}', formatShortDate(tomorrow, lang))
              .replace('{phone}', phoneMidnight)}
          </Label>
        )
      )}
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
  const [detailsOpen, setDetailsOpen] = useState(false);

  const info = occasionAnchor(rule, p);
  if (!info) return null;
  const { anchor, tithi } = info;
  const text = (hi: string, en: string) => contentByLang(lang, hi, en);
  const events = item.windows.map((w) => {
    const { startText, endText } = occasionRangeParts(w, item.date, lang);
    return {
      at: +w.start,
      when: startText,
      deciding: false,
      what: text(w.labelHi, w.labelEn),
      detail: endText ? startText + ' – ' + endText + ' IST' : undefined,
    };
  });
  events.push({
    at: +anchor,
    when: formatEndInstant(anchor, p.date, lang),
    deciding: true,
    detail: t('deciding'),
    what: text(tithi.nameHi, tithi.nameEn),
  });
  if (tithi.endTime)
    events.push({
      at: +tithi.endTime,
      when: formatEndInstant(tithi.endTime, p.date, lang),
      deciding: false,
      detail: undefined,
      what: text(tithi.nameHi + ' समाप्त', tithi.nameEn + ' ends'),
    });
  return (
    <Sheet
      title={text('यह दिन क्यों?', 'Why this date?')}
      close={close}
      footer={
        <Action primary icon="forward" onPress={open}>
          {label}
        </Action>
      }
    >
      <Label muted centered>
        {place} · {formatShortDate(item.date, lang)} · IST
      </Label>
      <Panel selected>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <ObservanceArtwork rule={rule} size={78} variant="today" />
          <View style={{ flex: 1 }}>
            <Label heading>{text(rule.nameHi, rule.nameEn)}</Label>
            <Label muted>{occasionReason(rule, p, lang)}</Label>
          </View>
        </View>
      </Panel>

      <View>
        {events
          .sort((a, b) => a.at - b.at)
          .map((e, j) => (
            <TimelineStep time={e.when} key={j} selected={e.deciding} last={j === events.length - 1}>
              <Label heading accent={e.deciding}>
                {e.what}
              </Label>
              {e.detail && <Label muted>{e.detail}</Label>}
            </TimelineStep>
          ))}
      </View>
      <Panel rows>
        <CardRow
          first
          icon="book"
          title={t('rule')}
          detail={'Vedansh Panchang · ' + place}
          expanded={detailsOpen}
          onPress={() => setDetailsOpen(!detailsOpen)}
        />
      </Panel>
      {detailsOpen && (
        <Panel>
          <Label>
            {text('सूर्योदय', 'Sunrise')} {formatClock(p.sunrise)} · {text('सूर्यास्त', 'Sunset')}{' '}
            {formatClock(p.sunset)}
          </Label>
          <Label muted>{t('dateRule')}</Label>
        </Panel>
      )}
    </Sheet>
  );
}
