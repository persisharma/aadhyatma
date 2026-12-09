/**
 * Per-mantra japam audio recordings.
 *
 * Drop an mp3/m4a/wav file next to this file named `<mantra-id>.mp3`
 * (matching the `id` in `mobile/src/data/japam/japam.json`), then register
 * it below with `require('./<mantra-id>.mp3')`.
 *
 * A recording may also be shared with the Audio ("Bhajan") library rather than
 * duplicated: when the same take already ships in `assets/audio-library/`,
 * point the japam id at that file with a relative `require('../audio-library/…')`
 * so the mp3 is bundled once. The mahamantra take (`hare-rama.mp3`) covers the
 * full Hare Krishna / Hare Rama mahamantra, so it backs `hare-krishna-mahamantra`.
 *
 * ── Bead counting ────────────────────────────────────────────────────────
 * The JapamCounter loops the file and advances the bead count as it plays. A
 * plain single-recitation clip chants the mantra ONCE per playback, so one full
 * loop = one bead (the default when `repetitions` is omitted). A musical
 * rendition chants the mantra MANY times within one file, so it must declare
 * how many repetitions the recording contains — the player then advances one
 * bead per repetition (spread evenly across the clip) instead of a single bead
 * per multi-minute loop.
 *
 * `repetitions` is an estimate derived from the recording's length and chant
 * cadence; tune it against the actual audio if a round drifts from 108 beads.
 */
import japamManifestJson from '@/data/japamAudioAssetManifest.json';
import { assetBaseUrl, remoteAssetRequest, type RemoteAssetManifest } from '@/data/assetManifest';
import type { CachedAssetRequest } from '@/utils/assetCache';

const japamManifest = japamManifestJson as RemoteAssetManifest;

export type JapamAudioClip = {
  /** Bundled asset handle (`require(...)`) for the recording. */
  source?: number;
  /**
   * CDN-served recording: the manifest stem in `japamAudioAssetManifest.json`
   * (not bundled). Resolved to a download request via `getJapamAudioRemote`.
   * Used for the longer melodic naam loops so they stay out of the app bundle.
   */
  remoteStem?: string;
  /**
   * How many times the mantra is chanted in one full playback of the file.
   * Omit (or `1`) for a single-recitation clip. Musical renditions that repeat
   * the mantra set this so the bead counter tracks the chanting, not the file.
   */
  repetitions?: number;
};

const japamAudio: Record<string, JapamAudioClip> = {
  // Single recitation — one loop is one bead.
  'om-namah-shivaya': { source: require('./om-namah-shivaya.mp3') },
  // Musical mahamantra rendition (~2:14): chants the mahamantra ~4 times.
  'hare-krishna-mahamantra': {
    source: require('../audio-library/hare-rama.mp3'),
    repetitions: 4,
  },
  // Melodic Gayatri rendition (~3 min): repeats the mantra several times.
  'gayatri-mantra': {
    source: require('../audio-library/gayatri-mantra.mp3'),
    repetitions: 6,
  },
  // CDN-served melodic naam loops (seam-matched to an integer name count, so
  // one loop = `repetitions` beads with a gapless wrap). Not bundled — the
  // player downloads the file once, then loops the local copy.
  'radha-naam': { remoteStem: 'radha-naam', repetitions: 83 },
  'sita-ram-naam': { remoteStem: 'sita-ram-naam', repetitions: 32 },
  'jai-jai-ram-sitaram': { remoteStem: 'jai-jai-ram-sitaram', repetitions: 4 },
  // 'om-namo-bhagavate-vasudevaya': { source: require('./om-namo-bhagavate-vasudevaya.mp3') },
};

export function getJapamAudioSource(mantraId: string): number | null {
  return japamAudio[mantraId]?.source ?? null;
}

/**
 * The CDN download request for a mantra served off-bundle, or null when it is
 * bundled / has no audio. Mirrors `audioRemoteRequest` for the Bhajan library.
 */
export function getJapamAudioRemote(mantraId: string): CachedAssetRequest | null {
  const stem = japamAudio[mantraId]?.remoteStem;
  if (!stem) return null;
  return remoteAssetRequest(japamManifest, stem, assetBaseUrl());
}

/** True when a mantra has playable audio (bundled or CDN). */
export function hasJapamAudio(mantraId: string): boolean {
  const clip = japamAudio[mantraId];
  return clip != null && (clip.source != null || clip.remoteStem != null);
}

/**
 * Mantra repetitions contained in one full playback of the recording — the
 * number of beads a single loop should register. Defaults to 1 (single
 * recitation) for clips without an explicit count.
 */
export function getJapamAudioRepetitions(mantraId: string): number {
  const reps = japamAudio[mantraId]?.repetitions;
  return reps != null && reps > 0 ? reps : 1;
}
