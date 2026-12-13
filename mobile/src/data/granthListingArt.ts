import { granthArt } from '@assets/library-thumbnails';
import type { ImageSourcePropType } from 'react-native';
import type { ArtworkImage } from './artworkAsset';

// Use the established art cache for published scenes. Offline and during
// downloads the card always has a local painting and remains tappable.
export type GranthPainting = { local: ImageSourcePropType; scene?: ArtworkImage };
const extra = {
  forest: { local: granthArt.kathaAshram, scene: { kind: 'devotional-portrait', art: 'rama-sita-lakshmana' } },
  brothers: { local: granthArt.ramaDarbar, scene: { kind: 'devotional-portrait', art: 'rama-lakshmana' } },
  trio: { local: granthArt.ramaHanuman, scene: { kind: 'devotional-portrait', art: 'rama-lakshmana-hanuman' } },
  lanka: { local: granthArt.hanumanHymns, scene: { kind: 'reader-illustration', stem: 'hanuman-lankadahan' } },
  ocean: { local: granthArt.sundarkand, scene: { kind: 'devotional-portrait', art: 'hanuman-ocean' } },
  sita: { local: granthArt.hanumanSita, scene: { kind: 'devotional-portrait', art: 'sita-hanuman' } },
  rama: { local: granthArt.ramaDarbar, scene: { kind: 'devotional-portrait', art: 'rama' } },
  hanuman: { local: granthArt.hanumanHymns, scene: { kind: 'devotional-portrait', art: 'hanuman' } },
  surrender: { local: granthArt.kathaGitaConversation, scene: { kind: 'devotional-portrait', art: 'krishna-arjuna' } },
  gunas: { local: granthArt.gitaSaar, scene: { kind: 'reader-illustration', stem: 'gita-saar-story-guna' } },
  nature: { local: granthArt.gitaDialogue, scene: { kind: 'reader-illustration', stem: 'gita-saar-story-daivi' } },
  meditation: { local: granthArt.flute, scene: { kind: 'reader-illustration', stem: 'gita-saar-story-dhyan' } },
} as const satisfies Record<string, GranthPainting>;

export type GranthArtKey = keyof typeof extra | keyof typeof granthArt;
export function granthPainting(key: GranthArtKey): GranthPainting {
  return key in extra ? extra[key as keyof typeof extra] : { local: granthArt[key as keyof typeof granthArt] };
}
