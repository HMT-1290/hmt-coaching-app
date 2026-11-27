import AsyncStorage from '@react-native-async-storage/async-storage';
import { Children, createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, Text as RNText, TextInput as RNTextInput } from 'react-native';
import { EN, EN_PATTERNS } from './en';

export type Lang = 'fr' | 'en';
const KEY = 'hmt-lang';

function deviceLang(): Lang {
  try {
    const l =
      Platform.OS === 'web' && typeof navigator !== 'undefined'
        ? navigator.language
        : Intl.DateTimeFormat().resolvedOptions().locale;
    return l?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  } catch {
    return 'fr';
  }
}

let current: Lang = deviceLang();
export const getLang = () => current;
/** Locale pour les dates et nombres. */
export const dl = () => (current === 'en' ? 'en-GB' : 'fr-CH');

const LOWER: Record<string, string> = {};
for (const k of Object.keys(EN)) LOWER[k.toLowerCase()] = EN[k];

function lookup(core: string): string | null {
  if (EN[core] != null) return EN[core];
  const low = LOWER[core.toLowerCase()];
  if (low != null) return core === core.toUpperCase() && /[A-ZÀ-Ý]/.test(core) ? low.toUpperCase() : low;
  for (const [re, rep] of EN_PATTERNS) {
    if (re.test(core)) return core.replace(re, rep as string);
  }
  return null;
}

/** Traduit une chaîne française vers la langue active (inchangée en français ou si inconnue). */
export function t(s: string): string {
  if (current === 'fr' || !s) return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
  const core = m[2];
  if (!core) return s;
  const r = lookup(core);
  return r == null ? s : m[1] + r + m[3];
}

function tr(children: ReactNode): ReactNode {
  if (current === 'fr') return children;
  const arr = Children.toArray(children);
  if (arr.length && arr.every((c) => typeof c === 'string' || typeof c === 'number')) {
    return t(arr.join(''));
  }
  return Children.map(children, (c) => (typeof c === 'string' ? t(c) : c));
}

/** Text qui traduit automatiquement ses enfants texte. */
export function Text(props: ComponentProps<typeof RNText>) {
  useLang();
  const label = typeof props.accessibilityLabel === 'string' ? t(props.accessibilityLabel) : props.accessibilityLabel;
  return <RNText {...props} accessibilityLabel={label}>{tr(props.children)}</RNText>;
}

/** TextInput qui traduit son placeholder. */
export function TextInput(props: ComponentProps<typeof RNTextInput>) {
  useLang();
  return (
    <RNTextInput
      {...props}
      placeholder={props.placeholder ? t(props.placeholder) : props.placeholder}
      accessibilityLabel={typeof props.accessibilityLabel === 'string' ? t(props.accessibilityLabel) : props.accessibilityLabel}
    />
  );
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} });
export const useLang = () => useContext(Ctx);

export function LanguageProvider({ children, profileLang, onChange }: { children: ReactNode; profileLang?: Lang | null; onChange?: (l: Lang) => void }) {
  const [lang, setState] = useState<Lang>(current);

  function apply(l: Lang) {
    current = l;
    setState(l);
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = l;
  }

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if ((v === 'fr' || v === 'en') && !profileLang) apply(v);
    });
  }, []);

  useEffect(() => {
    if (profileLang === 'fr' || profileLang === 'en') {
      apply(profileLang);
      AsyncStorage.setItem(KEY, profileLang);
    }
  }, [profileLang]);

  function setLang(l: Lang) {
    apply(l);
    AsyncStorage.setItem(KEY, l);
    onChange?.(l);
  }

  return (
    <Ctx.Provider value={{ lang, setLang }}>
      {/* La clé force un nouveau rendu complet au changement de langue. */}
      <Fragmentish key={lang}>{children}</Fragmentish>
    </Ctx.Provider>
  );
}

function Fragmentish({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** Nom d'exercice selon la langue. */
export function exName(e: { name_fr: string; name_en?: string | null } | null | undefined): string {
  if (!e) return '';
  return current === 'en' && e.name_en ? e.name_en : e.name_fr;
}
