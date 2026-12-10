import RoutineStorageBoundary from '@/components/RoutineStorageBoundary';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { pillTextStyle, scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { useRoutines } from '@/contexts/RoutineContext';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { resolveRoutineItem } from '@/data/routine/units';
import { WEEKDAY_LABELS, deityLabelForWeekday, weekdayShort } from '@/data/routine/vaar';
import TextField from '@/components/TextField';
import { navigateToRoutineItem } from '@/navigation/entryRoutes';
import { RoutineShell, RoutineButton } from '@/components/RoutineShell';
import ConfirmDialog from '@/components/ConfirmDialog';
import TimeStepper from '@/components/TimeStepper';
import type { HomeStackParamList } from '@/navigation/types';

/** Default reminder time when the toggle first turns on — the daily-verse
 * default. A routine time is user-chosen, so a collision with another family
 * is the user's own schedule: no offset games (PRD-07 P3 §5.1). */
const DEFAULT_REMINDER = { hour: 7, minute: 0 };

type Props = NativeStackScreenProps<HomeStackParamList, 'RoutineDetail'>;

export default function RoutineDetailScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { listStatus, routines, removeItem, deleteRoutine, setReminder, renameRoutine, moveItem } = useRoutines();
  // Rename (W16): null = closed; a string = the draft being edited.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const { permissionStatus, canAskAgain, requestPermission } = useNotificationPreferences();

  const routine = routines.find((r) => r.id === route.params.routineId);
  // Delete and remove lose saved practice, so each asks first (design.md §12).
  const [pendingRemoval, setPendingRemoval] = useState<{ itemId: string; label: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isFocused = useIsFocused();

  // Missing routine — either a stale deep-link or, more commonly, the routine
  // we just deleted. Pop back exactly once, from an effect, and only while
  // focused. Calling goBack() during render fired "Cannot update a component
  // during render" and, stacked on the delete handler's own goBack() plus the
  // sibling RoutineAddItems guard, double-popped past My Routines to the empty
  // Today screen. The focus + effect guard makes delete a single, clean pop.
  useEffect(() => {
    if (isFocused && listStatus === 'ready' && !routine) {
      navigation.goBack();
    }
  }, [isFocused, listStatus, routine, navigation]);

  if (!routine) {
    return <RoutineShell titleHi="साधना" titleEn="Routine" onBack={() => navigation.goBack()}>
      <RoutineStorageBoundary>{null}</RoutineStorageBoundary>
    </RoutineShell>;
  }
  const isWeekday = routine.mode === 'weekday';

  // ---- स्मरण / Reminder (PRD-07 P3) ----
  const reminderOn = Boolean(routine.reminder);
  // The OS will not prompt again → the toggle row becomes the shared
  // settings-path banner (as on ReminderSettingsScreen); Settings is the only
  // path left.
  const permissionHardBlocked = permissionStatus === 'denied' && !canAskAgain;
  // Union of the routine's item weekdays — a weekday routine's real schedule.
  const dayUnion = isWeekday
    ? [...new Set(routine.items.flatMap((i) => i.weekdays ?? []))].sort((a, b) => a - b)
    : [];

  const onToggleReminder = async (next: boolean) => {
    if (!next) {
      // Off is a plain clear; the field's absence is the switch.
      setReminder(routine.id, undefined);
      return;
    }
    // Turning ON is the permission moment — the headless scheduler never
    // prompts. Persist only after a grant (the Pitru-Smaran honesty pattern):
    // a refusal leaves the routine saved with the toggle honestly off.
    let status = permissionStatus;
    if (status !== 'granted') {
      status = await requestPermission();
    }
    if (status === 'granted') {
      setReminder(routine.id, DEFAULT_REMINDER);
    }
  };

  // The name on screen is the one for the reading language; a rename edits that side,
  // and carries the other side along while the two were still the same name.
  const shownName = contentByLang(lang, routine.nameHi || routine.nameEn, routine.nameEn || routine.nameHi);
  const saveName = () => {
    const next = (nameDraft ?? '').trim();
    if (!next) return;
    const mirrored = !routine.nameHi || !routine.nameEn || routine.nameHi === routine.nameEn;
    if (lang === 'en') renameRoutine(routine.id, mirrored ? next : routine.nameHi, next);
    else renameRoutine(routine.id, next, mirrored ? next : routine.nameEn);
    setNameDraft(null);
  };

  const reminderCaption = !isWeekday
    ? contentByLang(lang, 'प्रतिदिन इसी समय', 'Every day at this time')
    : dayUnion.length === 0
      ? contentByLang(lang, 'कोई दिन निर्धारित नहीं — पहले सामग्री जोड़ें', 'No days scheduled — add content first')
      : contentByLang(
          lang,
          `केवल ${dayUnion.map((d) => WEEKDAY_LABELS[d].shortHi).join(' · ')} — इस साधना के दिनों पर`,
          `Only ${dayUnion.map((d) => WEEKDAY_LABELS[d].short).join(' · ')} — this sadhana's days`
        );

  return (
    <RoutineShell
      titleHi={routine.nameHi || routine.nameEn}
      titleEn={routine.nameEn || routine.nameHi}
      onBack={() => navigation.goBack()}
      right={
        <Pressable
          onPress={() => navigation.navigate('RoutineAddItems', { routineId: routine.id })}
          accessibilityRole="button"
          accessibilityLabel={pick(lang, { hi: 'जोड़ें', en: 'Add', gu: 'ઉમેરો', kn: 'ಸೇರಿಸಿ', mr: 'जोडा', te: 'జోడించండి' })}
          hitSlop={12}
        >
          <Text style={{ color: colors.saffron, fontSize: 24 }}>＋</Text>
        </Pressable>
      }
    >
      <RoutineStorageBoundary>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.xxl, paddingTop: 8, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {isWeekday && (
          <View style={{ marginBottom: spacing.md }}>
            <Text style={{ ...pillTextStyle(lang, typography.sectionLabel), color: colors.inkMuted, marginBottom: 8 }}>
              {pick(lang, { hi: 'वार · देव', en: 'Weekday · deity', gu: 'વાર · દેવ', kn: 'ವಾರ · ದೇವ', mr: 'वार · देव', te: 'వారం · దేవుడు' })}
            </Text>
            <View style={styles.dayStrip}>
              {WEEKDAY_LABELS.map((w, i) => (
                <View
                  key={w.short}
                  style={{
                    flex: 1,
                    paddingVertical: 6,
                    paddingHorizontal: 2,
                    borderRadius: radii.sm,
                    borderWidth: 1,
                    borderColor: colors.divider,
                    backgroundColor: colors.parchmentSoft,
                    alignItems: 'center',
                  }}
                >
                  <Text numberOfLines={1} style={{ fontFamily: scriptTitleFont(lang, typography.cardLatin.fontFamily), fontSize: 10, color: colors.inkMuted }}>
                    {weekdayShort(i, lang)}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={{ fontFamily: typography.cardHindi.fontFamily, fontSize: 10, color: colors.saffronDeep, marginTop: 2, textAlign: 'center' }}
                  >
                    {deityLabelForWeekday(i, lang)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {nameDraft === null ? (
          <Pressable
            onPress={() => setNameDraft(shownName)}
            accessibilityRole="button"
            testID="routine-rename"
            accessibilityLabel={pick(lang, { hi: 'साधना का नाम बदलें', en: 'Rename this routine', gu: 'સાધનાનું નામ બદલો', kn: 'ಸಾಧನೆಯ ಹೆಸರು ಬದಲಿಸಿ', mr: 'साधनेचे नाव बदला', te: 'సాధన పేరు మార్చండి' })}
            style={({ pressed }) => [styles.renameLink, pressed && { opacity: 0.6 }]}
          >
            <Text style={{ fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily), fontSize: 14, color: colors.saffronDeep }}>
              {`✎  ${pick(lang, { hi: 'नाम बदलें', en: 'Rename', gu: 'નામ બદલો', kn: 'ಹೆಸರು ಬದಲಿಸಿ', mr: 'नाव बदला', te: 'పేరు మార్చండి' })}`}
            </Text>
          </Pressable>
        ) : (
          <View style={{ marginBottom: spacing.md }}>
            <TextField
              value={nameDraft}
              onChangeText={setNameDraft}
              autoFocus
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={saveName}
              testID="routine-rename-input"
              accessibilityLabel={pick(lang, { hi: 'साधना का नाम', en: 'Routine name', gu: 'સાધનાનું નામ', kn: 'ಸಾಧನೆಯ ಹೆಸರು', mr: 'साधनेचे नाव', te: 'సాధన పేరు' })}
            />
            <View style={styles.renameActions}>
              <Pressable onPress={() => setNameDraft(null)} accessibilityRole="button" testID="routine-rename-cancel" style={styles.renameBtn}>
                <Text style={{ fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily), fontSize: 14, color: colors.inkMuted }}>
                  {pick(lang, { hi: 'रहने दें', en: 'Cancel', gu: 'રહેવા દો', kn: 'ರದ್ದುಮಾಡಿ', mr: 'राहू द्या', te: 'రద్దు చేయండి' })}
                </Text>
              </Pressable>
              <Pressable
                onPress={saveName}
                disabled={!nameDraft.trim()}
                accessibilityRole="button"
                accessibilityState={{ disabled: !nameDraft.trim() }}
                testID="routine-rename-save"
                style={[styles.renameBtn, { borderWidth: 1, borderColor: colors.cardActiveBorder, borderRadius: radii.pill, opacity: nameDraft.trim() ? 1 : 0.4 }]}
              >
                <Text style={{ fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily), fontSize: 14, color: colors.saffronDeep }}>
                  {pick(lang, { hi: 'नाम सहेजें', en: 'Save name', gu: 'નામ સાચવો', kn: 'ಹೆಸರು ಉಳಿಸಿ', mr: 'नाव जतन करा', te: 'పేరు సేవ్ చేయండి' })}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={{ marginBottom: spacing.md }}>
          <Text style={{ ...pillTextStyle(lang, typography.sectionLabel), color: colors.inkMuted, marginBottom: 8 }}>
            {pick(lang, { hi: 'स्मरण', en: 'Reminder', gu: 'સ્મરણ', kn: 'ಸ್ಮರಣ', mr: 'स्मरणपत्र', te: 'రిమైండర్' })}
          </Text>
          <View
            style={{
              backgroundColor: colors.parchmentSoft,
              borderColor: colors.goldTint,
              borderWidth: 1,
              borderRadius: radii.lg,
              padding: spacing.md,
            }}
          >
            {permissionHardBlocked ? (
              <Pressable
                onPress={() => Linking.openSettings().catch(() => undefined)}
                accessibilityRole="button"
                accessibilityLabel="Open system settings"
              >
                <Text style={{ fontFamily: typography.meaning.fontFamily, fontSize: 13, lineHeight: 20, color: colors.inkSoft }}>
                  {contentByLang(lang, 'सूचनाएँ बंद हैं — Settings में सक्षम करें', 'Notifications are disabled. Tap to open Settings.')}
                </Text>
              </Pressable>
            ) : (
              <>
                <View style={styles.reminderRow}>
                  <View style={{ flex: 1, paddingRight: spacing.md }}>
                    <Text style={{ fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily), fontSize: typography.cardHindi.fontSize, color: colors.ink }}>
                      {isWeekday
                        ? contentByLang(lang, 'साप्ताहिक स्मरण', 'Weekly reminder')
                        : contentByLang(lang, 'दैनिक स्मरण', 'Daily reminder')}
                    </Text>
                    <Text style={{ fontFamily: lang === 'en' ? typography.cardMeta.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: typography.cardMeta.fontSize, color: colors.inkMuted, marginTop: 2 }}>
                      {reminderOn
                        ? contentByLang(lang, 'इस साधना के लिए सूचना', 'A nudge for this sadhana')
                        : contentByLang(lang, 'बंद — चालू करने पर समय चुनें', 'Off by default — turn on to pick a time')}
                    </Text>
                  </View>
                  <Switch
                    value={reminderOn}
                    onValueChange={onToggleReminder}
                    trackColor={{ true: colors.saffron, false: colors.divider }}
                    thumbColor={colors.onPrimary}
                    ios_backgroundColor={colors.divider}
                    accessibilityLabel={pick(lang, { hi: 'साधना स्मरण चालू / बंद', en: 'Toggle routine reminder', gu: 'સાધના સ્મરણ ચાલુ / બંધ', kn: 'ಸಾಧನಾ ಸ್ಮರಣ ಆನ್ / ಆಫ್', mr: 'साधना स्मरणपत्र चालू / बंद', te: 'సాధన రిమైండర్ ఆన్ / ఆఫ్' })}
                  />
                </View>
                {routine.reminder && (
                  <View style={[styles.reminderTimeWrap, { borderTopColor: colors.divider }]}>
                    <View style={{ alignItems: 'center' }}>
                      <TimeStepper
                        value={routine.reminder}
                        onChange={(next) => setReminder(routine.id, next)}
                      />
                    </View>
                    {/* Weekday-aware caption: the fire days, or the empty-union
                        warning under which nothing is scheduled (§5.1). */}
                    <Text style={{ fontFamily: lang === 'en' ? typography.cardMeta.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted, marginTop: spacing.sm, textAlign: 'center' }}>
                      {reminderCaption}
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {routine.items.length === 0 && (
          <Text style={{ fontFamily: typography.meaning.fontFamily, fontSize: 14, color: colors.inkMuted, textAlign: 'center', marginVertical: 32 }}>
            {pick(lang, { hi: 'कोई वस्तु नहीं जोड़ी गई', en: 'No items added yet', gu: 'કોઈ વસ્તુ ઉમેરી નથી', kn: 'ಯಾವುದೇ ವಸ್ತು ಸೇರಿಸಿಲ್ಲ', mr: 'अद्याप काहीही जोडलेले नाही', te: 'ఇంకా ఏదీ జోడించలేదు' })}
          </Text>
        )}

        {routine.items.map((item, index) => {
          const d = resolveRoutineItem(item);
          const days = isWeekday
            ? (item.weekdays ?? []).map((wd) => weekdayShort(wd, lang)).join(' ')
            : '';
          return (
            <View key={item.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
              {routine.items.length > 1 ? (
                <View style={styles.order}>
                  {([-1, 1] as const).map((direction) => {
                    const blocked = direction < 0 ? index === 0 : index === routine.items.length - 1;
                    return (
                      <Pressable
                        key={direction}
                        onPress={() => moveItem(routine.id, item.id, direction)}
                        disabled={blocked}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: blocked }}
                        testID={`routine-move-${direction < 0 ? 'up' : 'down'}-${index}`}
                        accessibilityLabel={[
                          direction < 0
                            ? pick(lang, { hi: 'ऊपर ले जाएँ', en: 'Move up', gu: 'ઉપર ખસેડો', kn: 'ಮೇಲಕ್ಕೆ ಸರಿಸಿ', mr: 'वर हलवा', te: 'పైకి జరపండి' })
                            : pick(lang, { hi: 'नीचे ले जाएँ', en: 'Move down', gu: 'નીચે ખસેડો', kn: 'ಕೆಳಕ್ಕೆ ಸರಿಸಿ', mr: 'खाली हलवा', te: 'కిందికి జరపండి' }),
                          contentByLang(lang, d.titleHi, d.titleEn),
                        ].join(': ')}
                        hitSlop={{ left: 10, right: 10, top: direction < 0 ? 10 : 0, bottom: direction < 0 ? 0 : 10 }}
                        style={[styles.orderBtn, blocked && { opacity: 0.25 }]}
                      >
                        <Text style={{ color: colors.saffronDeep, fontSize: 13, lineHeight: 16 }}>{direction < 0 ? '▲' : '▼'}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              <Pressable style={styles.info} onPress={() => navigateToRoutineItem(navigation, item)}>
                <Text style={{ fontFamily: typography.cardHindi.fontFamily, fontSize: 15, color: colors.ink }}>
                  {contentByLang(lang, d.titleHi, d.titleEn)}
                </Text>
                <Text style={{ fontFamily: typography.cardLatin.fontFamily, fontSize: 12, color: colors.inkMuted, marginTop: 1 }}>
                  {contentByLang(lang, d.subHi, d.subEn)}
                  {days ? ` · ${days}` : ''}
                </Text>
              </Pressable>
              <Pressable
                testID={`routine-remove-${item.id}`}
                onPress={() => setPendingRemoval({ itemId: item.id, label: contentByLang(lang, d.titleHi, d.titleEn) })}
                accessibilityRole="button"
                accessibilityLabel={pick(lang, { hi: 'हटाएँ', en: 'Remove', gu: 'દૂર કરો', kn: 'ತೆಗೆದುಹಾಕಿ', mr: 'काढा', te: 'తీసివేయండి' })}
                hitSlop={10}
              >
                <Text style={{ color: colors.inkMuted, fontSize: 20 }}>×</Text>
              </Pressable>
            </View>
          );
        })}

        <RoutineButton
          label={pick(lang, { hi: 'इस साधना को हटाएँ', en: 'Delete this routine', gu: 'આ સાધના કાઢી નાખો', kn: 'ಈ ಸಾಧನೆ ಅಳಿಸಿ', mr: 'ही साधना हटवा', te: 'ఈ సాధనను తొలగించండి' })}
          variant="ghost"
          testID="routine-delete"
          onPress={() => setConfirmDelete(true)}
        />
      </ScrollView>
      <ConfirmDialog
        visible={pendingRemoval !== null}
        testID="routine-remove-item"
        title={pick(lang, { hi: 'इसे साधना से हटाएँ?', en: 'Remove this from the routine?', gu: 'આને સાધનામાંથી દૂર કરવું?', kn: 'ಇದನ್ನು ಸಾಧನೆಯಿಂದ ತೆಗೆದುಹಾಕಬೇಕೇ?', mr: 'हे साधनेतून काढायचे?', te: 'దీన్ని సాధన నుండి తీసివేయాలా?' })}
        subject={pendingRemoval?.label}
        message={pick(lang, {
          hi: 'यह पाठ इस साधना से हट जाएगा। आपकी पढ़ने की प्रगति बनी रहेगी।',
          en: 'It leaves this routine. Your reading progress stays.',
          gu: 'તે આ સાધનામાંથી દૂર થશે. તમારી વાંચનની પ્રગતિ રહેશે.',
          kn: 'ಇದು ಈ ಸಾಧನೆಯಿಂದ ಹೊರಗುಳಿಯುತ್ತದೆ. ನಿಮ್ಮ ಓದಿನ ಪ್ರಗತಿ ಉಳಿಯುತ್ತದೆ.',
          mr: 'हे या साधनेतून निघेल. तुमची वाचनाची प्रगती राहील.',
          te: 'ఇది ఈ సాధన నుండి తొలగిపోతుంది. మీ పఠన పురోగతి ఉంటుంది.',
        })}
        confirmLabel={pick(lang, { hi: 'हटाएँ', en: 'Remove', gu: 'દૂર કરો', kn: 'ತೆಗೆದುಹಾಕಿ', mr: 'काढा', te: 'తీసివేయండి' })}
        cancelLabel={pick(lang, { hi: 'रहने दें', en: 'Keep it', gu: 'રહેવા દો', kn: 'ಹಾಗೆಯೇ ಇರಲಿ', mr: 'राहू द्या', te: 'ఉంచండి' })}
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => {
          const pending = pendingRemoval;
          setPendingRemoval(null);
          if (pending) removeItem(routine.id, pending.itemId);
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        testID="routine-delete"
        title={pick(lang, { hi: 'यह साधना हटाएँ?', en: 'Delete this routine?', gu: 'આ સાધના કાઢી નાખવી?', kn: 'ಈ ಸಾಧನೆಯನ್ನು ಅಳಿಸಬೇಕೇ?', mr: 'ही साधना हटवायची?', te: 'ఈ సాధనను తొలగించాలా?' })}
        subject={routine.nameHi || routine.nameEn ? contentByLang(lang, routine.nameHi || routine.nameEn, routine.nameEn || routine.nameHi) : undefined}
        message={pick(lang, {
          hi: 'इसकी सूची और स्मरण हट जाएँगे। इसे वापस लाने का विकल्प नहीं है। आपकी पढ़ने की प्रगति बनी रहेगी।',
          en: 'Its list and reminder will be removed. There is no undo. Your reading progress stays.',
          gu: 'તેની યાદી અને સ્મરણ દૂર થશે. તેને પાછું લાવવાનો વિકલ્પ નથી. તમારી વાંચનની પ્રગતિ રહેશે.',
          kn: 'ಇದರ ಪಟ್ಟಿ ಮತ್ತು ಸ್ಮರಣ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ. ಹಿಂದಿರುಗಿಸುವ ಆಯ್ಕೆ ಇಲ್ಲ. ನಿಮ್ಮ ಓದಿನ ಪ್ರಗತಿ ಉಳಿಯುತ್ತದೆ.',
          mr: 'तिची यादी आणि स्मरण काढले जाईल. ती परत आणण्याचा पर्याय नाही. तुमची वाचनाची प्रगती राहील.',
          te: 'దీని జాబితా, రిమైండర్ తొలగిపోతాయి. తిరిగి తెచ్చే అవకాశం లేదు. మీ పఠన పురోగతి ఉంటుంది.',
        })}
        confirmLabel={pick(lang, { hi: 'हटाएँ', en: 'Delete', gu: 'કાઢી નાખો', kn: 'ಅಳಿಸಿ', mr: 'हटवा', te: 'తొలగించండి' })}
        cancelLabel={pick(lang, { hi: 'रहने दें', en: 'Keep it', gu: 'રહેવા દો', kn: 'ಹಾಗೆಯೇ ಇರಲಿ', mr: 'राहू द्या', te: 'ఉంచండి' })}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          // Don't goBack() here: deleting drops `routine` to undefined, and the
          // effect above pops once to My Routines. A goBack() here would pop a
          // second time, landing on the empty Today screen.
          deleteRoutine(routine.id);
        }}
      />
      </RoutineStorageBoundary>
    </RoutineShell>
  );
}

const styles = StyleSheet.create({
  dayStrip: { flexDirection: 'row', gap: 4 },
  reminderRow: { flexDirection: 'row', alignItems: 'center' },
  reminderTimeWrap: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1 },
  info: { flex: 1, minWidth: 0 },
  renameLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: 4 },
  renameActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 8 },
  renameBtn: { minHeight: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  // Two 24pt-wide, 22pt-tall arrows stacked; hitSlop gives each a 44×32 target that
  // does not overlap its twin (design.md §12).
  order: { gap: 0 },
  orderBtn: { width: 24, height: 22, alignItems: 'center', justifyContent: 'center' },
});
