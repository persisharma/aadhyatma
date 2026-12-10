/**
 * W6 — destructive practice actions ask first; the sankalp reminder tells the
 * truth; a set-aside sankalp can be taken up again at its day.
 */
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Pressable as mockPressable, Switch, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { SadhanaProvider, useSadhana } from '@/contexts/SadhanaContext';
import { RoutineProvider, useRoutines } from '@/contexts/RoutineContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import SadhanaProgramDetailScreen from '@/screens/SadhanaProgramDetailScreen';
import RoutineDetailScreen from '@/screens/RoutineDetailScreen';

const mockSettings: {
  prefs: { times: { hour: number; minute: number }[] };
  permissionStatus: string;
  canAskAgain: boolean;
  requestPermission: jest.Mock;
} = { prefs: { times: [{ hour: 6, minute: 30 }] }, permissionStatus: 'granted', canAskAgain: true, requestPermission: jest.fn() };
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => mockSettings,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: React.PropsWithChildren) => children,
}));
jest.mock('@/components/BackgroundLayer', () => () => null);
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('@/navigation/entryRoutes', () => ({ navigateToRoutineItem: jest.fn() }));
jest.mock('@/data/routine/units', () => ({
  resolveRoutineItem: () => ({ titleHi: 'हनुमान चालीसा', titleEn: 'Hanuman Chalisa', subHi: 'पाठ', subEn: 'Reading' }),
}));
jest.mock('@/components/TimeStepper', () => () => null);
jest.mock('@/components/RoutineShell', () => ({
  RoutineShell: ({ children }: React.PropsWithChildren) => children,
  RoutineButton: (props: { testID?: string; label: string; onPress: () => void }) =>
    mockReact.createElement(mockPressable, { testID: props.testID, accessibilityLabel: props.label, onPress: props.onPress }),
}));

const programId = 'hanuman-41';
const ENROLLMENTS = '@vedansh/sadhana';
const REMINDERS = '@vedansh/sadhana-reminders';
let tree: TestRenderer.ReactTestRenderer | null = null;
let sadhana!: ReturnType<typeof useSadhana>;
let routinesApi!: ReturnType<typeof useRoutines>;
function SadhanaProbe() {
  sadhana = useSadhana();
  return null;
}
function RoutineProbe() {
  routinesApi = useRoutines();
  return null;
}

const host = (testID: string) =>
  tree!.root.findAll((n) => typeof n.type !== 'string' && n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const dialogs = (prefix: string) =>
  tree!.root.findAll((n) => typeof n.type === 'string' && n.props.testID === `${prefix}-dialog`);
const textOf = () => tree!.root.findAllByType(Text).map((n) => [n.props.children].flat(Infinity).join('')).join(' | ');

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSettings.permissionStatus = 'granted';
  mockSettings.canAskAgain = true;
  mockSettings.requestPermission = jest.fn(async () => 'granted');
});
afterEach(() => {
  if (tree) act(() => tree!.unmount());
  tree = null;
});

async function mountSankalp(enrollment: object, reminders: string[] = []) {
  await AsyncStorage.setItem(ENROLLMENTS, JSON.stringify([enrollment]));
  await AsyncStorage.setItem(REMINDERS, JSON.stringify(reminders));
  const navigation = { goBack: jest.fn(), navigate: jest.fn() };
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="en">
        <FontScaleProvider><ThemeProvider><SadhanaProvider>
          <SadhanaProbe />
          <SadhanaProgramDetailScreen navigation={navigation as never} route={{ key: 'd', name: 'SadhanaProgramDetail', params: { programId } } as never} />
        </SadhanaProvider></ThemeProvider></FontScaleProvider>
      </GitaLanguageProvider>
    );
  });
  await act(async () => {});
  return navigation;
}

const active = (completedDays: object = {}) => ({ programId, startedOn: '2026-12-01', status: 'active', completedDays });
const three = {
  1: { at: '2026-12-01', via: 'read-to-end' },
  2: { at: '2026-12-02', via: 'read-to-end' },
  3: { at: '2026-12-03', via: 'read-to-end' },
};

describe('setting a sankalp aside', () => {
  it('asks first; Keep this sankalp changes nothing', async () => {
    const navigation = await mountSankalp(active(three));
    act(() => host('sankalp-set-aside').props.onPress());
    expect(dialogs('sankalp-set-aside')).toHaveLength(1);
    expect(sadhana.enrollmentFor(programId)!.status).toBe('active');
    act(() => host('sankalp-set-aside-cancel').props.onPress());
    expect(dialogs('sankalp-set-aside')).toHaveLength(0);
    expect(sadhana.enrollmentFor(programId)!.status).toBe('active');
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it('confirming sets it aside with its completed days intact', async () => {
    const navigation = await mountSankalp(active(three));
    act(() => host('sankalp-set-aside').props.onPress());
    act(() => host('sankalp-set-aside-confirm').props.onPress());
    expect(sadhana.enrollmentFor(programId)!.status).toBe('abandoned');
    expect(Object.keys(sadhana.enrollmentFor(programId)!.completedDays)).toHaveLength(3);
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('a double tap on Confirm acts once (no second Back)', async () => {
    const navigation = await mountSankalp(active(three));
    act(() => host('sankalp-set-aside').props.onPress());
    const confirm = host('sankalp-set-aside-confirm');
    // Both taps land before the dialog has re-rendered away.
    act(() => {
      confirm.props.onPress();
      confirm.props.onPress();
    });
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(sadhana.enrollmentFor(programId)!.status).toBe('abandoned');
  });
});

describe('resuming a set-aside sankalp', () => {
  it('resumes at the next day; stored shape unchanged apart from status', async () => {
    const stored = { ...active(three), status: 'abandoned' };
    const navigation = await mountSankalp(stored);
    expect(textOf()).toContain('Set aside · Day 3 / 41 done');
    act(() => host('sankalp-resume').props.onPress());
    expect(sadhana.enrollmentFor(programId)).toEqual({ ...stored, status: 'active' });
    expect(navigation.navigate).toHaveBeenCalledWith('RoutineToday');
    expect(host('sankalp-resume')).toBeUndefined();
  });

  it('Begin again still starts a clean vow', async () => {
    await mountSankalp({ ...active(three), status: 'abandoned' });
    act(() => host('sankalp-begin-again').props.onPress());
    expect(sadhana.enrollmentFor(programId)!.status).toBe('active');
    expect(sadhana.enrollmentFor(programId)!.completedDays).toEqual({});
  });

  it('resume() only acts on a set-aside vow', async () => {
    await mountSankalp(active(three));
    act(() => sadhana.resume(programId));
    expect(sadhana.enrollmentFor(programId)!.status).toBe('active');
    act(() => sadhana.resume('no-such-program'));
    expect(sadhana.enrollments).toHaveLength(1);
  });

  it('a set-aside vow with nothing done offers only a fresh start', async () => {
    await mountSankalp({ ...active({}), status: 'abandoned' });
    expect(host('sankalp-resume')).toBeUndefined();
  });
});

describe('the sankalp reminder switch tells the truth', () => {
  const switchNode = () => tree!.root.findAllByType(Switch)[0];

  it('shows the actual reminder time', async () => {
    await mountSankalp(active());
    expect(textOf()).toContain('Every day at 06:30');
  });

  it('a saved preference without notification permission reads OFF', async () => {
    mockSettings.permissionStatus = 'denied';
    await mountSankalp(active(), [programId]);
    expect(switchNode().props.value).toBe(false);
  });

  it('turning it on asks for permission and stays off when refused', async () => {
    mockSettings.permissionStatus = 'undetermined';
    mockSettings.requestPermission = jest.fn(async () => 'denied');
    await mountSankalp(active());
    await act(async () => switchNode().props.onValueChange(true));
    expect(mockSettings.requestPermission).toHaveBeenCalledTimes(1);
    expect(sadhana.isReminderEnabled(programId)).toBe(false);
    expect(switchNode().props.value).toBe(false);
  });

  it('a refusal clears a choice saved earlier, so it cannot start by itself later', async () => {
    mockSettings.permissionStatus = 'undetermined';
    mockSettings.requestPermission = jest.fn(async () => 'denied');
    await mountSankalp(active(), [programId]);
    expect(sadhana.isReminderEnabled(programId)).toBe(true);
    expect(switchNode().props.value).toBe(false);
    await act(async () => switchNode().props.onValueChange(true));
    expect(sadhana.isReminderEnabled(programId)).toBe(false);
    expect(JSON.parse((await AsyncStorage.getItem(REMINDERS))!)).toEqual([]);
  });

  it('turning it on after a grant saves the reminder', async () => {
    mockSettings.permissionStatus = 'undetermined';
    mockSettings.requestPermission = jest.fn(async () => {
      mockSettings.permissionStatus = 'granted';
      return 'granted';
    });
    await mountSankalp(active());
    await act(async () => switchNode().props.onValueChange(true));
    expect(sadhana.isReminderEnabled(programId)).toBe(true);
  });

  it('when the OS will not ask again, the row opens Settings instead of a dead switch', async () => {
    mockSettings.permissionStatus = 'denied';
    mockSettings.canAskAgain = false;
    await mountSankalp(active(), [programId]);
    expect(tree!.root.findAllByType(Switch)).toHaveLength(0);
    expect(host('sankalp-reminder-settings')).toBeTruthy();
  });
});

describe('routine delete and remove ask first', () => {
  async function mountRoutine() {
    await AsyncStorage.setItem('@vedansh/routines', JSON.stringify([
      { id: 'r', nameHi: 'प्रातः', nameEn: 'Morning', mode: 'daily', items: [{ id: 'i1', kind: 'section', sourceId: 'hanuman-chalisa' }] },
    ]));
    const navigation = { goBack: jest.fn(), navigate: jest.fn() };
    await act(async () => {
      tree = TestRenderer.create(
        <GitaLanguageProvider initialLang="en">
          <FontScaleProvider><ThemeProvider><RoutineProvider>
            <RoutineProbe />
            <RoutineDetailScreen navigation={navigation as never} route={{ key: 'rd', name: 'RoutineDetail', params: { routineId: 'r' } } as never} />
          </RoutineProvider></ThemeProvider></FontScaleProvider>
        </GitaLanguageProvider>
      );
    });
    await act(async () => {});
    return navigation;
  }

  it('removing an item asks, names it, and cancel keeps it', async () => {
    await mountRoutine();
    act(() => host('routine-remove-i1').props.onPress());
    expect(dialogs('routine-remove-item')).toHaveLength(1);
    expect(textOf()).toContain('Hanuman Chalisa');
    act(() => host('routine-remove-item-cancel').props.onPress());
    expect(routinesApi.routines[0].items).toHaveLength(1);
    act(() => host('routine-remove-i1').props.onPress());
    await act(async () => host('routine-remove-item-confirm').props.onPress());
    expect(routinesApi.routines[0].items).toHaveLength(0);
  });

  it('deleting the routine asks; only Confirm deletes it', async () => {
    await mountRoutine();
    act(() => host('routine-delete').props.onPress());
    expect(dialogs('routine-delete')).toHaveLength(1);
    expect(routinesApi.routines).toHaveLength(1);
    act(() => host('routine-delete-cancel').props.onPress());
    expect(routinesApi.routines).toHaveLength(1);
    act(() => host('routine-delete').props.onPress());
    await act(async () => host('routine-delete-confirm').props.onPress());
    expect(routinesApi.routines).toHaveLength(0);
  });
});
