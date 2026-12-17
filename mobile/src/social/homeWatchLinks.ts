import { safeSocialUrl, socialPageUrl, socialPlatformName, type SocialPlatform } from '@/data/engagementPrompts';
import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';

// Load the card-only labels and destination with the optional Home card.
export const FACEBOOK_REELS_URL = 'https://www.facebook.com/profile.php?id=61594970420675&sk=reels_tab';

export function socialWatchLabel(lang: Lang, platform: SocialPlatform): string {
  const name = socialPlatformName(platform);
  return pick(lang, {
    hi: `${name} पर देखें`, en: `Watch on ${name}`, gu: `${name} પર જુઓ`,
    kn: `${name} ನಲ್ಲಿ ನೋಡಿ`, mr: `${name} वर पाहा`, te: `${name}లో చూడండి`,
  });
}

/** Where Home's card shows today's item on Facebook: a reel under the page's
 * Reels tab, a post on the page. Removing the page link removes the button. */
export function facebookWatchUrl(kind: 'post' | 'reel', reelsUrl: string | null = FACEBOOK_REELS_URL): string | null {
  const page = socialPageUrl('facebook');
  if (!page || kind === 'post') return page;
  return safeSocialUrl('facebook', reelsUrl) ?? page;
}
