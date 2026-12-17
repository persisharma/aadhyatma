import { INSTAGRAM_URL } from '@/data/shareLinks';
import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';

/** Owner controls. Change a campaign ID and deliver the bundle to re-arm it once.
 * Keep an ID stable between campaigns; never use an app version or a timestamp here.
 * Social resets preserve the review; review resets explicitly restart the review flow.
 */
export const ENGAGEMENT_PROMPTS = {
  reviewCampaignId: 'initial',
  socialCampaignId: 'initial',
  socialEnabled: true,
  instagramUrl: INSTAGRAM_URL,
  // Owner-supplied Facebook share link; retain its app/browser hand-off target.
  facebookUrl: 'https://www.facebook.com/share/18wwA4vHG4/?mibextid=wwXIfr' as string | null,
  // The same page's Reels tab, newest first. Home's card sends a reel here: the
  // Facebook copy is a separate upload, so there is no matching reel link to open.
  facebookReelsUrl: 'https://www.facebook.com/profile.php?id=61594970420675&sk=reels_tab' as string | null,
};

export type SocialPlatform = 'instagram' | 'facebook';
export const SOCIAL_PLATFORMS: readonly SocialPlatform[] = ['instagram', 'facebook'];

export function socialPlatformName(platform: SocialPlatform): string {
  return platform === 'instagram' ? 'Instagram' : 'Facebook';
}

export function socialFollowLabel(lang: Lang, platform: SocialPlatform): string {
  const name = socialPlatformName(platform);
  return pick(lang, {
    hi: `${name} पर फ़ॉलो करें`, en: `Follow on ${name}`, gu: `${name} પર ફૉલો કરો`,
    kn: `${name} ನಲ್ಲಿ ಫಾಲೋ ಮಾಡಿ`, mr: `${name} वर फॉलो करा`, te: `${name}లో ఫాలో చేయండి`,
  });
}

export function socialWatchLabel(lang: Lang, platform: SocialPlatform): string {
  const name = socialPlatformName(platform);
  return pick(lang, {
    hi: `${name} पर देखें`, en: `Watch on ${name}`, gu: `${name} પર જુઓ`,
    kn: `${name} ನಲ್ಲಿ ನೋಡಿ`, mr: `${name} वर पाहा`, te: `${name}లో చూడండి`,
  });
}

/** HTTPS opens the installed app or browser, without new native scheme queries. */
export function socialPageUrl(platform: SocialPlatform): string | null {
  return safeSocialUrl(platform, platform === 'instagram' ? ENGAGEMENT_PROMPTS.instagramUrl : ENGAGEMENT_PROMPTS.facebookUrl);
}

/** Where Home's card shows today's item on Facebook: a reel under the page's
 * Reels tab, a post on the page. Removing the page link removes the button. */
export function facebookWatchUrl(kind: 'post' | 'reel'): string | null {
  const page = socialPageUrl('facebook');
  if (!page || kind === 'post') return page;
  return safeSocialUrl('facebook', ENGAGEMENT_PROMPTS.facebookReelsUrl) ?? page;
}

function safeSocialUrl(platform: SocialPlatform, raw: string | null): string | null {
  if (!raw) return null;
  const hosts = platform === 'instagram' ? ['instagram.com', 'www.instagram.com']
    : ['facebook.com', 'www.facebook.com', 'm.facebook.com'];
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      hosts.includes(url.hostname) && url.pathname !== '/' ? raw : null;
  } catch {
    return null;
  }
}

export type SocialPromptState = {
  campaignId: string;
  askCount: number;
  lastAskedAt: number | null;
  confirmed: Partial<Record<SocialPlatform, boolean>>;
};

export function newSocialPromptState(): SocialPromptState {
  return { campaignId: ENGAGEMENT_PROMPTS.socialCampaignId, askCount: 0, lastAskedAt: null, confirmed: {} };
}

export function parseSocialPromptState(raw: unknown): SocialPromptState {
  const fresh = newSocialPromptState();
  if (!raw || typeof raw !== 'object') return fresh;
  const value = raw as Partial<SocialPromptState>;
  if (value.campaignId !== fresh.campaignId) return fresh;
  return {
    campaignId: fresh.campaignId,
    askCount: Number.isSafeInteger(value.askCount) && value.askCount! >= 0 ? value.askCount! : 0,
    lastAskedAt: typeof value.lastAskedAt === 'number' && Number.isFinite(value.lastAskedAt) && value.lastAskedAt > 0
      ? value.lastAskedAt : null,
    confirmed: Object.fromEntries(SOCIAL_PLATFORMS.filter((platform) => value.confirmed?.[platform] === true).map((platform) => [platform, true])),
  };
}

export function pendingSocialPlatforms(state: SocialPromptState): SocialPlatform[] {
  return SOCIAL_PLATFORMS.filter((platform) => socialPageUrl(platform) !== null && !state.confirmed[platform]);
}

/** A first social ask needs a new completed action, never the store-return event.
 * Thereafter reuse rating's two days OR next action cadence. Opening a page is
 * never treated as a confirmed follow; only the user's explicit confirmation is.
 */
export function isEligibleForSocialPrompt(state: SocialPromptState, hasReviewHandoff: boolean,
  completedAction: boolean, now: number): boolean {
  if (!ENGAGEMENT_PROMPTS.socialEnabled || !hasReviewHandoff || !pendingSocialPlatforms(state).length) return false;
  return completedAction || (state.lastAskedAt !== null && now - state.lastAskedAt >= 2 * 86400000);
}
