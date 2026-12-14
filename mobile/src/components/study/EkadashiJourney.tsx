import React, { useState } from 'react';
import { View } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { useVratFollows } from '@/contexts/VratFollowContext';
import { stageFor, adjacent } from '@/panchang/vratJourney';
import { formatShortDate } from '@/panchang/muhuratFormat';
import { occasionRange } from '@/panchang/occasionTimingFormat';
import type { OccasionTiming } from '@/panchang/occasionTimings';
import type { ObservanceRule } from '@/panchang/types';
import { contentByLang } from '@/utils/localize';
import { spacing } from '@/theme/spacing';
import { Action, Panel, Label, useCopy } from './Panel';
import VratReminderSheet from '../VratReminderSheet';
import OccasionInlineArtwork from '../OccasionInlineArtwork';
export default function EkadashiJourney({
  rule,
  date,
  today,
  place,
  item,
  read,
  guide,
  enabled,
}: {
  rule: ObservanceRule;
  date: Date;
  today: Date;
  place: string;
  item: OccasionTiming;
  read?: () => void;
  guide?: () => void;
  enabled: boolean;
}) {
  const { lang } = useGitaLanguage();
  const t = useCopy();
  const [edit, setEdit] = useState(false);
  const { follows, reminderDefault, setReminder } = useVratFollows();
  const follow = follows.find((f) => f.ruleId === rule.id);
  const title = contentByLang(lang, rule.nameHi, rule.nameEn);
  const stage = stageFor(rule, date, today);
  return (
    <Panel>
      <OccasionInlineArtwork item={item} />
      <Label muted>
        {place} · {formatShortDate(date, lang)} · IST
      </Label>
      <Label heading>{title}</Label>
      {(['prepare', 'vrat', 'parana'] as const).map((step, j) => (
        <View key={step} style={{ gap: spacing.sm }}>
          <Label heading={stage === step} muted={stage !== step}>
            {formatShortDate(adjacent(date, j - 1), lang)} · {t(step)}
            {stage === step ? ' · ' + t('today') : ''}
          </Label>
          {step === 'prepare' && guide && <Action onPress={guide}>{t('guide')}</Action>}
          {step === 'vrat' && read && (
            <Action primary onPress={read}>
              {contentByLang(lang, 'कथा पढ़ें', 'Read katha')}
            </Action>
          )}
          {step === 'parana' &&
            item.windows.map((w, i) => <Label key={i}>{occasionRange(w, date, lang)}</Label>)}
        </View>
      ))}
      {item.noteHi && <Label muted>{contentByLang(lang, item.noteHi, item.noteEn ?? item.noteHi)}</Label>}
      {follow && (
        <Action onPress={() => setEdit(true)}>{t('alarm') + ' · ' + t(enabled ? 'on' : 'off')}</Action>
      )}
      {edit && follow && (
        <VratReminderSheet
          visible
          titleName={title}
          initial={follow.reminder ?? reminderDefault}
          onSave={(pref) => setReminder(rule.id, pref)}
          onClose={() => setEdit(false)}
        />
      )}
    </Panel>
  );
}
