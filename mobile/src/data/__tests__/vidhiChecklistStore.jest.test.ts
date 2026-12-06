import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  saveSamagriChecked, saveConductStep, clearConductStep, loadVidhiState,
  samagriCheckedFor, conductStepFor,
} from '../vidhi/checklistStore';

const day = '2026-12-06';
const tomorrow = '2026-12-07';

beforeEach(async () => { await AsyncStorage.clear(); });

test('launch and immediate focus retain the last checklist and the initial step', async () => {
  await saveSamagriChecked('puja', day, ['cloth']);
  const writes = [
    saveSamagriChecked('puja', day, ['cloth', 'picture']),
    saveConductStep('puja', day, 0),
  ];
  const focus = loadVidhiState();
  await Promise.all(writes);
  const state = await focus;
  expect(samagriCheckedFor(state, 'puja', day)).toEqual(['cloth', 'picture']);
  expect(conductStepFor(state, 'puja', day)).toBe(0);
});

test('completion and immediate reopen preserve the checklist and other puja resume', async () => {
  await Promise.all([
    saveSamagriChecked('puja', day, ['cloth']),
    saveConductStep('other', day, 4),
    saveConductStep('puja', day, 3),
  ]);
  expect(conductStepFor(await loadVidhiState(), 'puja', day)).toBe(3);
  await clearConductStep('puja', tomorrow);
  expect(conductStepFor(await loadVidhiState(), 'puja', day)).toBe(3);
  const done = clearConductStep('puja', day);
  const reopened = await loadVidhiState();
  await done;
  expect(conductStepFor(reopened, 'puja', day)).toBeNull();
  expect(conductStepFor(reopened, 'other', day)).toBe(4);
  expect(conductStepFor(reopened, 'other', tomorrow)).toBeNull();
  expect(samagriCheckedFor(reopened, 'puja', day)).toEqual(['cloth']);
  expect(samagriCheckedFor(reopened, 'puja', tomorrow)).toEqual([]);
});

test('a failed write leaves prior data intact and the next mutation runs', async () => {
  await saveConductStep('other', day, 2);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));
  await Promise.all([saveConductStep('other', day, 7), saveConductStep('puja', day, 1)]);
  const state = await loadVidhiState();
  expect(conductStepFor(state, 'other', day)).toBe(2);
  expect(conductStepFor(state, 'puja', day)).toBe(1);
});
