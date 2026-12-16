import { readValmikiAsset } from './readPartAsset';

// Plain asset delivery for existing runtimes and iOS.
export function readValmikiPart(source: number, _id?: string): Promise<string> {
  return readValmikiAsset(source);
}
