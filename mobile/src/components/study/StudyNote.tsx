import React from 'react';
import { TextInput } from 'react-native';
import { useBookmarks, type BookmarkRef } from '@/contexts/BookmarksContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang } from '@/utils/localize';
import { Action, Choices, Sheet, Label, Panel, useCopy } from './Panel';
import { localStore } from './localStore';

type Note = { text?: string; collection?: string; related?: string; opened?: number };
export const notes = localStore<Note>(
  '@vedansh/private-study-v1',
  (v) =>
    [v.text, v.collection, v.related].every((x) => x === undefined || typeof x === 'string') &&
    (v.opened === undefined || Number.isFinite(v.opened)),
);
export function StudyNote({
  bookmark,
  close,
  open,
}: {
  bookmark: BookmarkRef;
  close: () => void;
  open?: (bm: BookmarkRef) => void;
}) {
  const { value, failed } = notes.useData();
  const t = useCopy();
  if (!value) return <Label>{failed ? t('failed') : '…'}</Label>;
  const collections = Array.from(
    new Set(Object.values(value).flatMap((v) => (v.collection ? [v.collection] : []))),
  );
  return (
    <Editor
      collections={collections}
      bookmark={bookmark}
      initial={value[bookmark.id]}
      close={close}
      open={open}
    />
  );
}
function Editor({
  collections,
  bookmark,
  initial,
  close,
  open,
}: {
  bookmark: BookmarkRef;
  collections: string[];
  initial?: Note;
  close: () => void;
  open?: (bm: BookmarkRef) => void;
}) {
  const { bookmarks, isBookmarked, addBookmark, isLoading, readFailed } = useBookmarks();
  const { lang } = useGitaLanguage();
  const { colors, typography, spacing, radii } = useTheme();
  const t = useCopy();
  const [text, setText] = React.useState(initial?.text ?? '');
  const [collection, setCollection] = React.useState(initial?.collection ?? '');
  const [related, setRelated] = React.useState(initial?.related);
  const [pick, setPick] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [limit, setLimit] = React.useState(8);
  const others = bookmarks.filter((b) => b.id !== bookmark.id);
  const linked = others.find((b) => b.id === related);
  const label = (b: BookmarkRef) => contentByLang(lang, b.previewHi, b.previewEn).slice(0, 95);
  const style = {
    ...typography.meaning,
    color: colors.ink,
    borderColor: colors.gold,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    minHeight: 48,
  };
  async function save() {
    setBusy(true);
    try {
      await notes.change(bookmark.id, (old) => ({
        opened: old?.opened,
        text: text.trim(),
        collection: collection.trim(),
        related,
      }));
      if (!isBookmarked(bookmark.id)) addBookmark(bookmark);
      close();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <>
      <Panel>
        <Label>{label(bookmark)}</Label>
      </Panel>
      <Label heading>{t('private')}</Label>
      <TextInput
        testID="private-text"
        accessibilityLabel={t('private')}
        multiline
        maxLength={2400}
        value={text}
        onChangeText={setText}
        style={{ ...style, minHeight: 110, textAlignVertical: 'top' }}
      />
      <Label>{t('collection')}</Label>
      <TextInput
        accessibilityLabel={t('collection')}
        testID="private-collection"
        value={collection}
        maxLength={48}
        onChangeText={setCollection}
        style={style}
      />
      {!!collections.length && (
        <Choices
          items={collections}
          selected={collections.indexOf(collection)}
          choose={(i) => setCollection(collections[i])}
        />
      )}
      {linked && open && (
        <Action
          onPress={() => {
            close();
            open(linked);
          }}
        >
          {label(linked)}
        </Action>
      )}
      {!!others.length && (
        <Action onPress={() => setPick(!pick)}>
          {t('related') + (linked ? ' · ' + label(linked) : '  +')}
        </Action>
      )}
      {pick && (
        <Panel>
          {linked && (
            <Action
              onPress={() => {
                setRelated(undefined);
                setPick(false);
              }}
            >
              {'× ' + t('related')}
            </Action>
          )}
          {others.slice(0, limit).map((b) => (
            <Action
              key={b.id}
              onPress={() => {
                setRelated(b.id);
                setPick(false);
              }}
            >
              {label(b)}
            </Action>
          ))}
          {limit < others.length && <Action onPress={() => setLimit((n) => n + 8)}>{'…'}</Action>}
        </Panel>
      )}
      <Label muted>{t('device')}</Label>
      {(failed || readFailed) && <Label>{t('failed')}</Label>}
      <Action
        primary
        testID="save-private-note"
        disabled={busy || readFailed || isLoading}
        onPress={() => void save()}
      >
        {t('save')}
      </Action>
    </>
  );
}

// A collection starts with a real bookmark. No empty folders or copied verse data.
export function NewCollection({
  items,
  close,
  created,
}: {
  items: BookmarkRef[];
  close: () => void;
  created: (name: string) => void;
}) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const t = useCopy();
  const [name, setName] = React.useState('');
  const [id, select] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(false);
  const current = items.find((b) => b.id === id);
  async function save() {
    if (!current || !name.trim() || busy) return;
    setBusy(true);
    try {
      await notes.change(current.id, (old) => ({ ...old, collection: name.trim() }));
      created(name.trim());
    } catch {
      setBusy(false);
      setError(true);
    }
  }
  return (
    <Sheet
      title={t('newCollection')}
      close={() => {
        if (!busy) close();
      }}
      footer={
        <Action
          primary
          testID="create-collection"
          disabled={!current || !name.trim() || busy}
          onPress={() => void save()}
        >
          {t('save')}
        </Action>
      }
    >
      <TextInput
        testID="collection-name"
        accessibilityLabel={t('collection')}
        placeholder={t('collection')}
        placeholderTextColor={colors.inkMuted}
        value={name}
        editable={!busy}
        onChangeText={setName}
        maxLength={48}
        style={{
          ...typography.meaning,
          color: colors.ink,
          padding: 10,
          minHeight: 48,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.gold,
        }}
      />
      <Label heading>{t('firstVerse')}</Label>
      {error && <Label>{t('failed')}</Label>}
      {items.map((b) => (
        <Action
          testID={'collect-' + b.id}
          key={b.id}
          disabled={busy}
          primary={id === b.id}
          onPress={() => select(b.id)}
        >
          {contentByLang(lang, b.previewHi, b.previewEn).slice(0, 95)}
        </Action>
      ))}
    </Sheet>
  );
}
