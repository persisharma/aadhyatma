// Only resolved by the protected Android release graph. The cached .txt file
// is ciphertext on disk. Authenticate against the requested part, not its contents.
import { requireNativeModule } from 'expo-modules-core';
import { readValmikiAsset } from './readPartAsset';

const packs = requireNativeModule<{ openPart(id: string, bytes: string): Promise<string> }>(
  'VedanshContentPacks',
);

export async function readValmikiPart(source: number, id: string): Promise<string> {
  return packs.openPart(id, await readValmikiAsset(source));
}
