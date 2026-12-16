/**
 * The one place this install's id is minted.
 *
 * Both the push registrar (`pushToken.ts`) and the daily heartbeat
 * (`deviceHeartbeat.ts`) need the same permission-free handle, and either can run
 * first (the heartbeat runs on devices that never granted notifications). They
 * used to mint it differently — a random UUID here, `Math.random` there; this
 * keeps one minting path with `Crypto.randomUUID()` as the entropy source.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {
  INSTALL_ID_KEY,
  deriveInstallIdFromSeed,
  isUsableInstallId,
  makeInstallId,
} from './pushTokenPure';
import {
  defaultDurableInstallIdIO,
  type DurableInstallIdIO,
} from './durableInstallId';

async function cacheInAsyncStorage(id: string): Promise<void> {
  try {
    await AsyncStorage.setItem(INSTALL_ID_KEY, id);
  } catch {
    // Non-fatal by design: next launch re-captures and re-uploads.
  }
}

let inFlight: Promise<string> | undefined;

export function getInstallId(
  now: number = Date.now(),
  io: DurableInstallIdIO = defaultDurableInstallIdIO
): Promise<string> {
  if (!inFlight) {
    inFlight = resolveInstallId(now, io).finally(() => {
      inFlight = undefined;
    });
  }
  return inFlight;
}

export function getAndroidAlias(
  installId: string,
  io: DurableInstallIdIO = defaultDurableInstallIdIO
): string | undefined {
  if (!installId.startsWith('vd-') || installId.startsWith('vd-d-')) return undefined;
  const seed = io.readAndroidSeed();
  return seed ? deriveInstallIdFromSeed(seed) : undefined;
}

async function resolveInstallId(now: number, io: DurableInstallIdIO): Promise<string> {
  // 1. Fast path: an id already on the device (survives app updates).
  const existing = await AsyncStorage.getItem(INSTALL_ID_KEY);
  if (isUsableInstallId(existing)) {
    const id = existing.trim();
    if ((await io.readKeychain()) !== id) await io.writeKeychain(id);
    return id;
  }

  // 2. Reinstall recovery (iOS): our UUID kept in the Keychain.
  const fromKeychain = await io.readKeychain();
  if (isUsableInstallId(fromKeychain)) {
    const id = fromKeychain.trim();
    await cacheInAsyncStorage(id);
    return id;
  }

  // 3. Reinstall recovery (Android): deterministic id from ANDROID_ID.
  const androidSeed = io.readAndroidSeed();
  if (androidSeed) {
    const id = deriveInstallIdFromSeed(androidSeed);
    await cacheInAsyncStorage(id);
    return id;
  }

  // 4. Truly fresh device (or no durable source): mint once, persist everywhere.
  const minted = makeInstallId(Crypto.randomUUID(), now);
  await cacheInAsyncStorage(minted);
  await io.writeKeychain(minted);
  return minted;
}
