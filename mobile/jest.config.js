module.exports = {
  preset: 'react-native',
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|phosphor-react-native)/)'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Merged over the preset's transforms. The Valmiki corpus parts are Metro
  // assets with a `.txt` extension (metro.config.js); see the transformer.
  transform: {
    '[/\\\\]assets[/\\\\]valmiki-ramayan[/\\\\].+\\.txt$': '<rootDir>/jest/textAssetTransformer.js',
  },
  // Scoped to the dirs holding Jest-style suites. src/data/__tests__ and the
  // plain `*.test.ts` files in src/notifications/__tests__ are node:assert
  // scripts (run via tsx), NOT Jest tests — including them here makes Jest fail
  // with "zero tests" suites. Jest-style suites that must live next to a module
  // requiring RN/expo mocks (e.g. deepLink) use the `*.jest.test.{ts,tsx}`
  // suffix so they opt in here without dragging the tsx scripts along.
  testMatch: [
    '<rootDir>/src/screens/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/utils/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/contexts/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/components/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/navigation/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/theme/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/notifications/__tests__/**/*.jest.test.{ts,tsx}',
    // Panchang Jest suites live in the nested __tests__/jest/ dir: test:engine
    // globs __tests__/*.test.ts straight into `tsx --test`, which cannot run them.
    '<rootDir>/src/panchang/__tests__/**/*.jest.test.{ts,tsx}',
    '<rootDir>/src/audio/__tests__/**/*.jest.test.{ts,tsx}',
    // Analytics event bus: pure taxonomy helpers + the offline/batched bus.
    '<rootDir>/src/analytics/__tests__/**/*.jest.test.{ts,tsx}',
    // YouTube video fallback: pure id/html/registry helpers + the docked player
    // component. Neither src/video nor src/data/video holds tsx node:assert
    // scripts, so the plain suffix is safe here.
    '<rootDir>/src/video/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/data/video/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/components/video/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/data/__tests__/**/*.jest.test.{ts,tsx}',
    // src/readAloud holds no tsx scripts, so the plain suffix is safe here.
    '<rootDir>/src/readAloud/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/widgets/__tests__/**/*.jest.test.{ts,tsx}',
    // वास्तु दिशा (PRD-24): pure compass math + content registries — neither
    // dir holds tsx scripts, so the plain suffix is safe.
    '<rootDir>/src/vastu/__tests__/**/*.test.{ts,tsx}',
    '<rootDir>/src/data/vastu/__tests__/**/*.test.{ts,tsx}',
    // दान-पुण्य (PRD-26): content registries + pure ledger core — the dir
    // holds no tsx scripts, so the plain suffix is safe.
    '<rootDir>/src/data/daan/__tests__/**/*.test.{ts,tsx}',
    // पितृ पक्ष परिचय (PRD-44): content registries — no tsx scripts in the dir.
    '<rootDir>/src/data/pitru/__tests__/**/*.test.{ts,tsx}',
    // प्रथा और मान्यता (PRD-46): content registry — no tsx scripts in the dir.
    '<rootDir>/src/data/pratha/__tests__/**/*.test.{ts,tsx}',
    // गीता सार (RULEBOOK §29): content registry — no tsx scripts in the dir.
    '<rootDir>/src/data/gita-saar/__tests__/**/*.test.{ts,tsx}',
  ],
  moduleNameMapper: {
    // Audio assets aren't transformed by the RN preset — stub them so a
    // require('*.mp3') resolves to an asset handle instead of failing to parse.
    '\\.(mp3|wav|m4a)$': '<rootDir>/jest/audioAssetStub.js',
    // babel-preset-expo rewrites `process.env.EXPO_PUBLIC_*` reads into an
    // import of this virtual module, which is untranspiled ESM Jest cannot
    // parse. The real one only re-exports process.env, so the stub is faithful.
    '^expo/virtual/env$': '<rootDir>/jest/expoEnvStub.js',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@assets/(.*)$': '<rootDir>/assets/$1',
  },
};
