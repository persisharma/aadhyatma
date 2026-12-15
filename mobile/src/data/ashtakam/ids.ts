// Navigation needs the IDs at startup. Keep reader payloads out of this module.
export const ashtakamIds = [
  'lingashtakam',
  'madhurashtakam',
  'achyutashtakam',
  'mahalakshmi-ashtakam',
  'surya-ashtakam',
  'radhashtakam',
  'subrahmanya-ashtakam',
  'gangashtakam',
  'bhavani-ashtakam',
  'narasimha-ashtakam',
  'datta-ashtakam',
  'shani-ashtakam',
  'kalika-ashtakam',
  'rudrashtakam',
  'kalabhairav-ashtakam',
] as const;

export type AshtakamId = (typeof ashtakamIds)[number];
