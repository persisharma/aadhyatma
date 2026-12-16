import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The app-wide reading language. 'hi'/'en' render the authored bilingual fields;
 * 'gu'/'kn'/'te' derive their script from the Devanagari at runtime and 'mr' reads the
 * Devanagari directly (utils/localize.ts, utils/transliterate.ts). One shared context for every section — RULEBOOK §3.
 */
export type Lang = 'hi' | 'en' | 'gu' | 'kn' | 'mr' | 'te';
/** The user's chosen regional script — never 'en'. */
export type RegionalLang = Exclude<Lang, 'en'>;

/** Historic alias — the hook predates the multi-language model. */
export type GitaLang = Lang;

export type LangScript = 'devanagari' | 'latin' | 'gujarati' | 'kannada' | 'telugu';

export type LanguageMeta = {
  value: Lang;
  /** Full self-named label (settings radios). */
  nativeLabel: string;
  /** Compact label for the reader's segmented toggle. */
  shortLabel: string;
  /** English name, used for accessibility labels. */
  a11yLabel: string;
  script: LangScript;
};

/** Display metadata for every supported language, in toggle order. */
export const LANGUAGES: readonly LanguageMeta[] = [
  { value: 'hi', nativeLabel: 'हिन्दी', shortLabel: 'हिं', a11yLabel: 'Hindi', script: 'devanagari' },
  { value: 'en', nativeLabel: 'English', shortLabel: 'En', a11yLabel: 'English', script: 'latin' },
  { value: 'gu', nativeLabel: 'ગુજરાતી', shortLabel: 'ગુ', a11yLabel: 'Gujarati', script: 'gujarati' },
  { value: 'kn', nativeLabel: 'ಕನ್ನಡ', shortLabel: 'ಕನ', a11yLabel: 'Kannada', script: 'kannada' },
  { value: 'mr', nativeLabel: 'मराठी', shortLabel: 'मरा', a11yLabel: 'Marathi', script: 'devanagari' },
  { value: 'te', nativeLabel: 'తెలుగు', shortLabel: 'తె', a11yLabel: 'Telugu', script: 'telugu' },
];

export { LANG_VALUES } from './langValues';

export function scriptOf(lang: Lang): LangScript {
  return (LANGUAGES.find((l) => l.value === lang) as LanguageMeta).script;
}

function isLang(v: unknown): v is Lang {
  return LANGUAGES.some((l) => l.value === v);
}

export type ReadingOptions={script:Lang;meaning:Lang;fallback:'hi'|'en'};
const READING_OPTIONS_KEY='@vedansh/reading-options-v1';
type GitaLanguageContextValue = {
  reading?:ReadingOptions;
  setReading:(value?:ReadingOptions)=>void;
  lang: Lang;
  /** User's chosen regional language (any non-English). Used by the 2-segment reader toggle. */
  regionalLang: RegionalLang;
  /** True until the persisted app-wide language has been read. */
  isLoading: boolean;
  setLang: (next: Lang) => void;
};

const GitaLanguageContext = createContext<GitaLanguageContextValue | null>(null);

const LANG_STORAGE_KEY = '@vedansh/language';
const REGIONAL_LANG_STORAGE_KEY = '@vedansh/regionalLanguage';

function isRegionalLang(v: unknown): v is RegionalLang {
  return v !== 'en' && isLang(v);
}

type ProviderProps = {
  initialLang?: Lang;
  children: React.ReactNode;
};

export function GitaLanguageProvider({ initialLang, children }: ProviderProps) {
  const resolvedInitialLang = initialLang ?? 'hi';
  const [lang, setLangState] = useState<Lang>(resolvedInitialLang);
  const [regionalLang, setRegionalLangState] = useState<RegionalLang>(
    resolvedInitialLang !== 'en' ? resolvedInitialLang : 'hi'
  );
  const [reading,setOptions]=useState<ReadingOptions>();
  // A late disk read must not roll back an explicit selection or reset.
  const changed = useRef({ menu: false, regional: false, reading: false });
  function setReading(value?:ReadingOptions){
    changed.current.reading = true;
    setOptions(value);
    if(value)void AsyncStorage.setItem(READING_OPTIONS_KEY,JSON.stringify(value)).catch(()=>{});
    else void AsyncStorage.removeItem(READING_OPTIONS_KEY).catch(()=>{});
  }
  const [isLoading, setIsLoading] = useState(initialLang == null);

  useEffect(() => {
    // Tests, previews, and other explicit callers own their initial language;
    // do not let device storage override that deterministic input.
    if (initialLang != null) return undefined;

    let cancelled = false;
    const loadReading = AsyncStorage.getItem(READING_OPTIONS_KEY).then(raw=>{
      if (!raw || cancelled || changed.current.reading) return;
      const options=JSON.parse(raw);
      if(isLang(options?.script)&&isLang(options.meaning)&&(options.fallback==='hi'||options.fallback==='en'))setOptions(options);
    }).catch(()=>{});
    Promise.all([
      AsyncStorage.getItem(LANG_STORAGE_KEY),
      AsyncStorage.getItem(REGIONAL_LANG_STORAGE_KEY),
      loadReading,
    ])
      .then(([storedLang, storedRegional]) => {
        if (cancelled) return;
        if (!changed.current.menu && isLang(storedLang)) setLangState(storedLang);
        if (!changed.current.regional && isRegionalLang(storedRegional)) setRegionalLangState(storedRegional);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialLang]);

  const setLang = (next: Lang) => {
    changed.current.menu = true;
    setLangState(next);
    void AsyncStorage.setItem(LANG_STORAGE_KEY, next).catch(() => undefined);
    if (next !== 'en') {
      changed.current.regional = true;
      setRegionalLangState(next);
      void AsyncStorage.setItem(REGIONAL_LANG_STORAGE_KEY, next).catch(() => undefined);
    }
  };

  const value = useMemo<GitaLanguageContextValue>(
    () => ({ lang, regionalLang, isLoading, setLang,reading,setReading }),
    [lang, regionalLang, isLoading,reading]
  );
  return <GitaLanguageContext.Provider value={value}>{children}</GitaLanguageContext.Provider>;
}

/**
 * The language context, or null outside the provider — for the one surface that
 * must still render when the provider tree is what broke (the error fallback).
 * Everything else uses `useGitaLanguage`, which throws on a wiring mistake.
 */
export function useOptionalGitaLanguage(): GitaLanguageContextValue | null {
  return useContext(GitaLanguageContext);
}

export function useGitaLanguage(): GitaLanguageContextValue {
  const ctx = useContext(GitaLanguageContext);
  if (!ctx) {
    throw new Error(
      'useGitaLanguage must be used inside <GitaLanguageProvider>. Check App.tsx wiring.'
    );
  }
  return ctx;
}
