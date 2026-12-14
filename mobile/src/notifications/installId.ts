/**
 * The one place this install's id is minted.
 *
 * Both the push registrar (`pushToken.ts`) and the daily heartbeat
 * (`deviceHeartbeat.ts`) need the same permission-free handle, and either can run
 * first (the heartbeat runs on devices that never granted notifications). They
 * used to mint it differently — a random UUID here, `Math.random` there; this
 * keeps one minting path with `Crypto.randomUUID()` as the entropy source.
 *
 * Resolution order (first hit wins), designed so the SAME physical device keeps
 * ONE id across both app updates and reinstalls:
 *   1. AsyncStorage — the fast path. Survives app *updates*, so existing and
 *      updating installs keep their current id unchanged (no churn, ever).
 *   2. iOS Keychain — our own UUID, persisted via SecureStore. Keychain outlives
 *      an uninstall, so a *reinstalled* iOS app recovers its original id.
 *   3. Android `ANDROID_ID` — a stable per-device seed, hashed into a `vd-d-…`
 *      id; the same device derives the same id after a reinstall.
 *   4. Mint a fresh random id (truly first open, or no durable source) and write
 *      it to AsyncStorage *and* the Keychain so the next reinstall recovers it.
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

/**
 * Our stable install id — the device id captured on open.
 *
 * Minted once (no permission, no push token required), persisted, then read back
 * forever. It is the permission-free handle a server joins the push token to
 * later, so it must exist on the very first open. `Crypto.randomUUID()` and the
 * durable OS fallbacks carry no contact PII; the device identifiers they use are
 * covered by the app's privacy / data-safety disclosure. A failure to read/write
 * storage only costs a redundant mint-and-register on the next open.
 *
 * `io` is injected so the suite can exercise every branch without native modules.
 */
export async function getInstallId(
  now: number = Date.now(),
  io: DurableInstallIdIO = defaultDurableInstallIdIO
): Promise<string> {
  // 1. Fast path: an id already on the device (survives app updates).
  let existing: string | null = null;
  try {
    existing = await AsyncStorage.getItem(INSTALL_ID_KEY);
  } catch {
    existing = null;
  }
  if (isUsableInstallId(existing)) {
    const id = existing.trim();
    // Backfill the Keychain so a future reinstall of this already-known install
    // can recover the same id (no-op on Android / if already present).
    void io.writeKeychain(id);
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
  void io.writeKeychain(minted);
  return minted;
}
