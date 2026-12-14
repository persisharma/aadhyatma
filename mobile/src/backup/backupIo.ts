/**
 * The device side of backup & restore (PRD-06 Track C): read the registry's
 * keys out of AsyncStorage, hand the file to the OS share sheet (Files, iCloud
 * Drive, Gmail, AirDrop — the user's choice; Vedansh never sees the blob), and
 * on the way back let the OS document picker choose a file, validate it, and
 * write it in. No cloud, no upload target, no prompt.
 *
 * Kept apart from `envelope.ts` so the format stays RN-free and tsx-testable;
 * the screen mocks THIS module.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import * as Crypto from 'expo-crypto';
import { withoutFamily, validateSnapshot } from './restore';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  backupFilename,
  buildBackupEnvelope,
  parseBackupText,
  planRestoreWrites,
  type BackupEnvelope,
  type ParseResult,
} from './envelope';
import { BACKUP_KEYS } from './registry';
import { recordBackupExported } from './backupMeta';

/** Lazily read so `expo-constants` never enters the static module graph (Jest cannot parse it). */
function readAppVersion(): string {
  try {
    const Constants = require('expo-constants').default;
    return Constants?.expoConfig?.version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Snapshot every registry key that is set on this device. */
export async function readBackupEnvelope(now: Date = new Date()): Promise<BackupEnvelope> {
  const pairs = await AsyncStorage.multiGet(BACKUP_KEYS.map((entry) => entry.key));
  return buildBackupEnvelope(pairs, { now, appVersion: readAppVersion() });
}

export type ExportOutcome = 'shared' | 'unavailable';

/**
 * Write the envelope to the cache directory and open the share sheet. Returns
 * `unavailable` when the OS offers no share sheet; throws on a write failure.
 * The "last backed up" stamp is recorded only after the sheet was presented.
 */
export async function exportBackup(now: Date = new Date(), family = false): Promise<ExportOutcome> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) return 'unavailable';
  const envelope = withoutFamily(await readBackupEnvelope(now), family);
  const file = new File(Paths.cache, backupFilename(now));
  const payload = JSON.stringify(envelope);
  if (payload.length > MAX_BYTES || !validateSnapshot(envelope)) throw new Error('Unsupported backup');
  const checksum = await digest(payload);
  try {
    file.write(JSON.stringify({ ...envelope, checksum }));
    if (file.size > MAX_BYTES) throw new Error('Backup too large');
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Vedansh backup',
    });
    await recordBackupExported(now);
  } finally {
    if (file.exists) file.delete();
  }
  return 'shared';
}

export type PickOutcome = { picked: false } | { picked: true; result: ParseResult };

/**
 * Let the user choose a backup file and validate it. Nothing is written here —
 * the screen shows what the file holds and asks before `applyRestore`.
 */
export async function pickBackupFile(): Promise<PickOutcome> {
  let result;
  try {
    result = await File.pickFileAsync(undefined, 'application/json');
  } catch (e) {
    if (/cancel|dismiss/i.test(String(e))) return { picked: false };
    throw e;
  }
  const file = Array.isArray(result) ? result[0] : result;
  if (!file) return { picked: false };
  const corrupt: PickOutcome = { picked: true, result: { ok: false, reason: 'corrupt' } };
  if (file.size > MAX_BYTES) return corrupt;
  const text = await file.text();
  if (text.length > MAX_BYTES) return corrupt;
  const parsed = parseBackupText(text);
  if (!parsed.ok) return { picked: true, result: parsed };
  const { checksum, ...payload } = JSON.parse(text);
  if (
    typeof checksum !== 'string' ||
    checksum !== (await digest(JSON.stringify(payload))) ||
    !validateSnapshot(parsed.envelope)
  )
    return corrupt;
  return { picked: true, result: parsed };
}
const MAX_BYTES = 4 * 1024 * 1024;
const digest = (text: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

/** Write the envelope's stores in one `multiSet`. Throws on storage failure. */
export async function applyRestore(envelope: BackupEnvelope, expected: BackupEnvelope): Promise<number> {
  const writes = planRestoreWrites(envelope);
  if (!validateSnapshot(envelope) || !writes.length) throw new Error('Invalid backup');
  const before = await AsyncStorage.multiGet(writes.map(([k]) => k));
  const old = new Map(planRestoreWrites(expected));
  if (before.some(([k, v]) => (old.get(k) ?? null) !== v)) throw new Error('Data changed during preview');
  try {
    await AsyncStorage.multiSet(writes);
  } catch (e) {
    await AsyncStorage.multiSet(before.flatMap(([k, v]): [string, string][] => (v === null ? [] : [[k, v]])));
    await AsyncStorage.multiRemove(before.filter(([, v]) => v === null).map(([k]) => k));
    throw e;
  }
  return writes.length;
}

/**
 * Every context hydrates from AsyncStorage once, at mount — so after a restore
 * the JS tree must start over for the restored stores to be read. Returns
 * false when the runtime cannot reload (Expo Go / dev client, or a transient
 * native error); the screen then asks the user to restart the app.
 */
export async function reloadAfterRestore(): Promise<boolean> {
  try {
    // A restore must never activate a pending OTA as a side effect.
    await reloadAppAsync('Restore local Vedansh data');
    return true;
  } catch {
    return false;
  }
}
