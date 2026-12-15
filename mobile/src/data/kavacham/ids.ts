// Navigation needs the IDs at startup. Keep reader payloads out of this module.
export const kavachamIds = [
  'rama-raksha-stotra',
  'ganesha-kavacham',
  'shiva-kavacham',
  'durga-kavach',
  'durga-devi-kavacham',
] as const;

export type KavachamId = (typeof kavachamIds)[number];
