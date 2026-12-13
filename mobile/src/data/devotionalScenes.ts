import type { DevotionalArt } from '@/utils/devotionalShareLayout';

/** Scene masters are addressed by verse, never a random choice or a language match. */
export const devotionalSceneArt = {
  'gajendra': 'gajendra',
  'gauri': 'gauri',
  'govardhan': 'govardhan',
  'hanuman-ocean': 'hanuman-ocean',
  'krishna-arjuna': 'krishna-arjuna',
  'krishna-sudama': 'krishna-sudama',
  'lakshmi-narayana': 'lakshmi-narayana',
  'ram-darbar': 'ram-darbar',
  'rama-lakshmana': 'rama-lakshmana',
  'rama-lakshmana-hanuman': 'rama-lakshmana-hanuman',
  'rama-sita-lakshmana': 'rama-sita-lakshmana',
  'shiva-parvati': 'shiva-parvati',
  'sita-hanuman': 'sita-hanuman',
  'tirupati-namam': 'tirupati-namam',
  'vishvarupa': 'vishvarupa',
  'yashoda-damodara': 'yashoda-damodara',
} as const;

export type SceneRange = {
  chapter?: number;
  from: number;
  through: number;
  art: DevotionalArt;
};

// UniformVerse uses the reader's chapter and zero-based verseIndex. Flat prayers
// have no chapter. Valmiki indices refer to the full kanda, not the daily subset.
const scene = (art: DevotionalArt, from: number, through = from, chapter?: number): SceneRange =>
  ({ chapter, from, through, art });
const inChapter = (chapter: number, art: DevotionalArt, from: number, through = from) =>
  scene(art, from, through, chapter);

export const devotionalScenes: Readonly<Record<string, readonly SceneRange[]>> = {
  sundarkand: [
    inChapter(1, 'rama', 8, 12),
    inChapter(2, 'hanuman-ocean', 2, 12), inChapter(3, 'hanuman-ocean', 0, 2),
    inChapter(3, 'shiva-parvati', 4),
    // The ring and conversation in Ashoka Vatika, before Hanuman expands.
    inChapter(6, 'sita-hanuman', 16, 18), inChapter(7, 'sita-hanuman', 0, 11),
    inChapter(8, 'sita-hanuman', 0, 2), inChapter(8, 'sita-hanuman', 5, 9),
    inChapter(10, 'shiva-parvati', 9), inChapter(11, 'hanuman-ocean', 0),
    inChapter(11, 'rama-lakshmana-hanuman', 8, 26),
    inChapter(11, 'shiva-parvati', 27), inChapter(11, 'rama-lakshmana-hanuman', 28, 31),
    inChapter(12, 'rama-lakshmana-hanuman', 0), inChapter(12, 'shiva-parvati', 1),
    // Vibhishana seeking refuge must not be depicted as Hanuman.
    inChapter(13, 'rama', 2, 30), inChapter(14, 'rama', 0, 12),
    inChapter(14, 'rama-lakshmana', 13, 14), inChapter(16, 'rama-lakshmana', 7, 10),
    inChapter(16, 'rama', 13, 23),
  ],
  'valmiki-ramayan': [
    inChapter(2, 'rama-sita-lakshmana', 1631), inChapter(4, 'rama-lakshmana', 286),
    inChapter(5, 'hanuman', 615), inChapter(5, 'hanuman', 1813),
    inChapter(6, 'ram-darbar', 5667), inChapter(6, 'ram-darbar', 5672),
  ],
  ramcharitmanas: [
    inChapter(1, 'shiva-parvati', 1), inChapter(1, 'shiva', 2),
    inChapter(1, 'ganesha', 7), inChapter(1, 'vishnu', 9), inChapter(1, 'shiva', 10),
    inChapter(1, 'ram-darbar', 18),
  ],
  'rama-raksha-stotra': [
    scene('rama-sita-lakshmana', 1), scene('shiva', 14), scene('rama-lakshmana', 16, 21),
    scene('rama-sita-lakshmana', 25), scene('ram-darbar', 30), scene('hanuman', 32),
    scene('shiva-parvati', 37),
  ],
  'ram-stuti': [inChapter(1, 'gauri', 6, 8)],
  'bajrang-baan': [inChapter(1, 'hanuman-ocean', 2)],
  'hanuman-ashtak': [inChapter(1, 'sita-hanuman', 3)],
  'hanuman-bahuk': [
    scene('hanuman-ocean', 0), scene('hanuman-ocean', 5), scene('sita-hanuman', 7),
    scene('rama-sita-lakshmana', 22), scene('rama-lakshmana', 38),
  ],
  'bhagavad-gita': [
    inChapter(1, 'krishna-arjuna', 19, 46), inChapter(2, 'krishna-arjuna', 0, 71),
    inChapter(3, 'krishna-arjuna', 0, 8), inChapter(4, 'krishna-arjuna', 3, 5),
    inChapter(5, 'krishna-arjuna', 0, 5), inChapter(6, 'krishna-arjuna', 32, 39),
    inChapter(8, 'krishna-arjuna', 0, 4), inChapter(10, 'krishna-arjuna', 11, 18),
    inChapter(11, 'krishna-arjuna', 0, 7), inChapter(11, 'vishvarupa', 8, 48),
    inChapter(11, 'krishna-arjuna', 49, 54), inChapter(12, 'krishna-arjuna', 0, 4),
    inChapter(13, 'krishna-arjuna', 0, 2), inChapter(14, 'krishna-arjuna', 20, 25),
    inChapter(17, 'krishna-arjuna', 0, 3), inChapter(18, 'krishna-arjuna', 0, 5),
    inChapter(18, 'krishna-arjuna', 62, 75), inChapter(18, 'vishvarupa', 76),
    inChapter(18, 'krishna-arjuna', 77),
  ],
  'srimad-bhagavatam': [
    inChapter(1, 'yashoda-damodara', 0, 2), inChapter(2, 'govardhan', 0, 2),
    inChapter(3, 'krishna-sudama', 0, 2), inChapter(4, 'vishnu', 0, 2),
    inChapter(5, 'narasimha', 0, 2), inChapter(6, 'vishnu', 0, 1), inChapter(6, 'gajendra', 2),
  ],
  // Use the Tirumala motif for Vishnu with shankha and chakra, never by keyword alone.
  'vishnu-sahasranama': [inChapter(2, 'tirupati-namam', 7), inChapter(4, 'krishna-arjuna', 29)],
  achyutashtakam: [scene('tirupati-namam', 2), scene('rama-sita-lakshmana', 4)],
  'krishna-stuti': [scene('tirupati-namam', 2), scene('govardhan', 6), scene('yashoda-damodara', 9)],
  'gopala-stotram': [scene('govardhan', 11)],
  'shiva-strotam': [inChapter(2, 'shiva-parvati', 1), inChapter(4, 'shiva-parvati', 3)],
  'kanakadhara-stotram': [
    scene('lakshmi-narayana', 0, 4), scene('lakshmi-narayana', 8), scene('lakshmi-narayana', 13),
    scene('lakshmi-narayana', 16), scene('lakshmi-narayana', 19),
  ],
  'durga-stotram': [inChapter(1, 'lakshmi', 3)],
  'durga-saptashati-chapter-5': [scene('lakshmi', 55)],
  'durga-saptashati-chapter-11': [scene('gauri', 9)],
  'durga-stuti-arjuna': [scene('kali', 1)],
  'aditya-hridayam': [scene('rama', 0, 2), scene('rama', 27), scene('rama', 29)],
  'navagraha-stotram': [scene('surya', 0), scene('shani', 6)],
};
