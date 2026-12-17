import ko from './ko.json';
import en from './en.json';
import { useSettingsStore } from '../stores/useSettingsStore';

export type Language = 'ko' | 'en';

const dictionaries: Record<Language, Record<string, unknown>> = {
  ko,
  en,
};

function resolveKey(dict: Record<string, unknown>, key: string): string | undefined {
  const parts = key.split('.');
  let current: unknown = dict;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function t(
  lang: Language,
  key: string,
  params?: Record<string, string | number>,
): string {
  const template =
    resolveKey(dictionaries[lang], key) ??
    resolveKey(dictionaries.ko, key) ??
    key;

  if (!params) return template;

  return template.replace(/\{\{(\w+)\}\}/g, (_, token: string) =>
    token in params ? String(params[token]) : `{{${token}}}`,
  );
}

export function useI18n() {
  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);

  return {
    language,
    setLanguage,
    t: (key: string, params?: Record<string, string | number>) =>
      t(language, key, params),
  };
}
