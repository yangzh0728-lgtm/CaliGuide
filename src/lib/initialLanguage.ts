import { isLanguageCode, type LanguageCode } from '../i18n/translations';

export function getInitialLanguage(stored: string | null, browserLanguages: readonly string[], requested?: string | null): LanguageCode {
  if (isLanguageCode(requested ?? null)) return requested as LanguageCode;
  if (isLanguageCode(stored)) return stored;
  for (const tag of browserLanguages) {
    const locale = tag.toLowerCase();
    if (/^(yue|zh-(?:(?:hans|hant)-)?(?:hk|mo)(?:-|$))/.test(locale)) return 'yue';
    if (/^zh-(tw|hant)/.test(locale)) return 'zh-TW';
    if (/^zh(?:-|$)/.test(locale)) return 'zh-CN';
    if (/^es(?:-|$)/.test(locale)) return 'es';
    if (/^en(?:-|$)/.test(locale)) return 'en';
  }
  return 'en';
}
