import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { useVratFollows } from '@/contexts/VratFollowContext';
import { stageFor, adjacent } from '@/panchang/vratJourney';
import { formatShortDate } from '@/panchang/muhuratFormat';
import { occasionRange } from '@/panchang/occasionTimingFormat';
import type { OccasionTiming } from '@/panchang/occasionTimings';
import type { ObservanceRule } from '@/panchang/types';
import { contentByLang } from '@/utils/localize';
import { useVratReminderEditor } from '../useVratReminderAction';
import VratReminderPermissionNotice from '../VratReminderPermissionNotice';
import { useTheme } from '@/theme/ThemeContext';
import { scriptTitleFont } from '@/utils/langType';
import { Action, ActionRow, TimelineStep, Panel, Label, useCopy } from './Panel';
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
  const { follows, reminderDefault } = useVratFollows();
  const follow = follows.find((f) => f.ruleId === rule.id);
  const editor = useVratReminderEditor();
  const { colors, typography } = useTheme();
  const title = contentByLang(lang, rule.nameHi, rule.nameEn);
  const stage = stageFor(rule, date, today);
  return (
    <Panel>
      <OccasionInlineArtwork item={item} />
      <Label muted>
        {place} · {formatShortDate(date, lang)} · IST
      </Label>
      <Text
        accessibilityRole="header"
        style={{
          ...typography.readerTitle,
          fontSize: 23,
          lineHeight: 34,
          fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
          color: colors.ink,
        }}
      >
        {title}
      </Text>
      <View testID="ekadashi-timeline">
        {(['prepare', 'vrat', 'parana'] as const).map((step, j) => {
          const day = adjacent(date, j - 1);
          return (
            <TimelineStep
              key={step}
              time={formatShortDate(day, lang)}
              selected={stage === step}
              last={j === 2}
            >
              <Label heading={stage === step}>
                {t(step)}
                {stage === step ? ' · ' + t('today') : ''}
              </Label>
              {step === 'parana' &&
                item.windows.map((w, i) => (
                  <Label muted key={i}>
                    {occasionRange(w, day, lang)} · IST
                  </Label>
                ))}
            </TimelineStep>
          );
        })}
      </View>
      {(guide || read) && (
        <ActionRow>
          {guide && <Action onPress={guide}>{t('guide')}</Action>}
          {read && (
            <Action primary onPress={read}>
              {contentByLang(lang, 'कथा पढ़ें', 'Read katha')}
            </Action>
          )}
        </ActionRow>
      )}
      {item.noteHi && <Label muted>{contentByLang(lang, item.noteHi, item.noteEn ?? item.noteHi)}</Label>}
      {follow && (
        <Action onPress={() => setEdit(true)}>
          {t('alarm') + ' · ' + t(!enabled ? 'off' : editor.allowed ? 'on' : 'blocked')}
        </Action>
      )}
      {follow && enabled && !editor.allowed && <VratReminderPermissionNotice />}
      {edit && follow && (
        <VratReminderSheet
          visible
          titleName={title}
          initial={follow.reminder ?? reminderDefault}
          onSave={(pref) => editor.save(rule.id, pref)}
          onClose={() => setEdit(false)}
        />
      )}
    </Panel>
  );
}
