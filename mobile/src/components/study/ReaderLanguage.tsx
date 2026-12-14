import React from 'react';
import { Pressable, Text } from 'react-native';
import { LANGUAGES, useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import LanguagePickerSheet from '../LanguagePickerSheet';
import LanguageToggle from '../LanguageToggle';
import { useCopy } from './Panel';

/** A verse with pinned preferences ignores changes to the menu language.
 * Keep the familiar pill for linked languages and edit only the reading
 * preferences when a separate script or meaning has been chosen. */
export default function ReaderLanguage({
  compact,
  pause,
  onVisibilityChange,
}: {
  compact?: boolean;
  pause: () => void;
  onVisibilityChange?: (open: boolean) => void;
}) {
  const { reading } = useGitaLanguage();
  const { colors, typography, radii } = useTheme();
  const t = useCopy();
  const [open, setOpen] = React.useState(false);
  if (!reading) return <LanguageToggle compact={compact} />;
  const name = (lang: string) => LANGUAGES.find((l) => l.value === lang)?.nativeLabel;
  function change(next: boolean) {
    if (next) pause();
    onVisibilityChange?.(next);
    setOpen(next);
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('languages')}
        testID="reader-language"
        accessibilityValue={{
          text:
            t('script') + ' · ' + name(reading.script) + ', ' + t('meaning') + ' · ' + name(reading.meaning),
        }}
        style={{ minWidth: 48, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
        onPress={() => change(true)}
      >
        <Text
          style={{
            ...typography.catalogMeta,
            color: colors.saffronDeep,
            paddingHorizontal: 10,
            paddingVertical: 6,
            backgroundColor: colors.saffronTint,
            borderRadius: radii.pill,
          }}
        >
          {reading.script.toUpperCase()} · {reading.meaning.toUpperCase()}
        </Text>
      </Pressable>
      {open && <LanguagePickerSheet visible readerOnly onClose={() => change(false)} />}
    </>
  );
}
