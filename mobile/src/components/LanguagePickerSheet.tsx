import { CardRow } from './study/CardRow';
import React from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { LANGUAGES, useGitaLanguage, type Lang, type ReadingOptions } from '@/data/gita/language';
import { getGitaChapter } from '@/data/gita';
import { verseLinesByLang } from '@/utils/localize';
import { verseToken, meaningToken, titleFontByLang } from '@/utils/langType';
import { Action, Label, Panel, Sheet, useCopy } from './study/Panel';
import { readingFor } from './study/reading';

type Field = 'app' | 'script' | 'meaning' | 'fallback';
const name = (lang: Lang) => LANGUAGES.find((x) => x.value === lang)?.nativeLabel;
const scriptName = (lang: Lang) =>
  lang === 'hi' || lang === 'mr' ? 'देवनागरी' : lang === 'en' ? 'Latin' : name(lang);
export default function LanguagePickerSheet({
  visible,
  onClose,
  readerOnly = false,
}: {
  visible: boolean;
  onClose: () => void;
  readerOnly?: boolean;
}) {
  const { colors, typography } = useTheme();
  const { fontScale } = useWindowDimensions();
  // Give the checkmark and native name room to grow together. At accessibility
  // sizes the options wrap to a single column within the scrolling panel.
  const optionWidth = Math.ceil(5 * typography.meaning.fontSize * Math.max(1, fontScale));
  const { lang, setLang, reading, setReading } = useGitaLanguage();
  const [selection, setApp] = React.useState<Lang>();
  const app = selection ?? lang;
  const [draft, setDraft] = React.useState<ReadingOptions | undefined>(reading);
  const [editing, edit] = React.useState<Field | undefined>(readerOnly ? undefined : 'app');
  const t = useCopy();
  const values = {
    app,
    script: draft?.script ?? app,
    meaning: draft?.meaning ?? app,
    fallback: draft?.fallback ?? (app === 'en' ? 'en' : 'hi'),
  };
  const verse = React.useMemo(() => getGitaChapter(2).verses.find((v) => v.number === 47), []);
  if (!visible) return null;
  const example = verse && readingFor(verse, app, draft);
  function choose(field: Field, value: Lang) {
    // Keep the one-tap menu language picker. Only custom script / meaning
    // choices need a separate preview and Save.
    if (field === 'app' && draft === reading) {
      setLang(value);
      onClose();
      return;
    }
    if (field === 'app') setApp(value);
    else
      setDraft({ script: values.script, meaning: values.meaning, fallback: values.fallback, [field]: value });
    edit(undefined);
  }
  return (
    <Sheet
      title={t('languages')}
      close={onClose}
      footer={
        <Action
          primary
          testID="save-language"
          onPress={() => {
            if (!readerOnly && app !== lang) setLang(app);
            if (draft !== reading) setReading(draft);
            onClose();
          }}
        >
          {t('save')}
        </Action>
      }
    >
      <Panel rows>
        {(['app', 'script', 'meaning', 'fallback'] as const)
          .filter((field) => !readerOnly || field !== 'app')
          .map((field) => (
            <React.Fragment key={field}>
              <CardRow
                first={field === (readerOnly ? 'script' : 'app')}
                testID={'choose-' + field}
                icon={
                  field === 'app'
                    ? 'language'
                    : field === 'script'
                      ? 'granth'
                      : field === 'meaning'
                        ? 'textSize'
                        : 'info'
                }
                title={t(field)}
                value={field === 'script' ? scriptName(values.script) : name(values[field])}
                expanded={editing === field}
                onPress={() => edit(editing === field ? undefined : field)}
              />
              {editing === field && (
                <View
                  accessibilityRole="radiogroup"
                  style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
                >
                  {LANGUAGES.filter((o) =>
                    field === 'fallback'
                      ? o.value === 'hi' || o.value === 'en'
                      : field !== 'script' || o.value !== 'mr',
                  ).map((o) => {
                    const selected =
                      field === 'script'
                        ? scriptName(o.value) === scriptName(values.script)
                        : o.value === values[field];
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        key={o.value}
                        testID={`language-option-${field}-${o.a11yLabel}`}
                        accessibilityLabel={o.a11yLabel}
                        onPress={() => choose(field, o.value)}
                        style={{
                          minHeight: 44,
                          flexBasis: optionWidth,
                          maxWidth: '100%',
                          flexGrow: 1,
                          alignItems: 'center',
                          paddingHorizontal: 4,
                          justifyContent: 'center',
                          borderRadius: 10,
                          backgroundColor: selected ? colors.goldTint : colors.parchmentSoft,
                        }}
                      >
                        <Text
                          style={{
                            ...typography.meaning,
                            fontFamily: titleFontByLang(o.value),
                            color: selected ? colors.saffronDeep : colors.ink,
                          }}
                        >
                          {selected ? '✓  ' : ''}
                          {field === 'script' ? scriptName(o.value) : o.nativeLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </React.Fragment>
          ))}
      </Panel>
      {draft && <Action onPress={() => setDraft(undefined)}>{t('linked')}</Action>}
      {verse && example && (
        <Panel selected>
          <Label accent>{t('sample')} · 2.47</Label>
          <Text style={{ ...verseToken(example.script, typography), color: colors.saffronDeep }}>
            {verseLinesByLang(example.script, verse.sanskrit, verse.transliteration, '2.47').join('\n')}
          </Text>
          <Label muted>
            {t('meaning')} · {name(example.actual)}
          </Label>
          <Text style={{ ...meaningToken(example.actual, typography), color: colors.ink }}>
            {example.meaning}
          </Text>
        </Panel>
      )}
    </Sheet>
  );
}
