import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import type { SocialPlatform } from '@/data/engagementPrompts';

// 'media' is the exact Instagram item; 'facebook_media' is the same item's Facebook button.
type Target = 'gallery' | SocialPlatform | 'media' | 'facebook_media';
type Surface = SocialPlatform | 'banner';
type Action = `${Surface}_view` | `${Target}_tap` | `${Target}_opened` | `${Target}_failed` | 'dismiss';
type Box = { y: number; height: number };

// Home's card is a direct child of the vertical scroll content. The buttons
// share a row whose y is relative to the card. Keep scrolling off React state.
export function createHomeSocialTracker(record: (action: Action) => void) {
  let top = 0;
  let height = 0;
  let card: Box | undefined;
  let footer: Box | undefined;
  let active = false;
  let platforms: readonly SocialPlatform[] = [];
  let key: string | undefined;
  const seen = new Set<Surface>();

  function view(surface: Surface) {
    if (seen.has(surface)) return;
    seen.add(surface);
    record(`${surface}_view`);
  }

  function visible(y: number, size: number) {
    return size > 0 && Math.min(top + height, y + size) - Math.max(top, y) >= size / 2;
  }

  function check() {
    if (!active || !card || height <= 0 || seen.size === 3) return;
    if (visible(card.y, card.height)) view('banner');
    if (footer && visible(card.y + footer.y, footer.height)) {
      view('banner');
      for (const platform of platforms) view(platform);
    }
  }

  return {
    onViewport({ nativeEvent }: LayoutChangeEvent) {
      height = nativeEvent.layout.height;
      check();
    },
    onScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
      top = nativeEvent.contentOffset.y;
      height = nativeEvent.layoutMeasurement.height;
      check();
    },
    onCard({ nativeEvent }: LayoutChangeEvent) {
      card = nativeEvent.layout;
      check();
    },
    onFooter({ nativeEvent }: LayoutChangeEvent) {
      footer = nativeEvent.layout;
      check();
    },
    update(itemKey: string | undefined, enabled: boolean, buttons: readonly SocialPlatform[]) {
      active = !!itemKey && enabled;
      if (!itemKey) card = undefined;
      if (!buttons.length || !itemKey) footer = undefined;
      if (itemKey && key !== itemKey) {
        key = itemKey; // Local deduplication only. Never sent to analytics.
        seen.clear();
      }
      platforms = buttons;
      check();
    },
    tap(target: Target | 'dismiss') {
      if (!active) return;
      // An accessibility activation or a quick tap can precede a layout event.
      view('banner');
      if (target === 'instagram' || target === 'facebook') view(target);
      record(target === 'dismiss' ? 'dismiss' : `${target}_tap`);
    },
    result(target: Target, opened: boolean) {
      record(opened ? `${target}_opened` : `${target}_failed`);
    },
  };
}

export type HomeSocialTracker = ReturnType<typeof createHomeSocialTracker>;
