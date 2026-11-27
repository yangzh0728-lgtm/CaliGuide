import type {LanguageCode} from '../i18n/translations';
import {knownTranslation} from './dailyTranslation';
import {getGoogleTranslatorConfig, translateGoogleTexts} from './googleTranslator';

// Only published snapshot strings reach the provider. Share repeated text across cards.
async function googleTranslate(texts: string[], language: LanguageCode) {
  const config = getGoogleTranslatorConfig(process.env);
  if (!config) throw new Error('Translation unavailable');
  return translateGoogleTexts(texts, language, config);
}

export function createDailyTranslator(provider = googleTranslate) {
  const cache = new Map<string, Promise<string>>();
  let workers = 0;
  const queue: Array<() => void> = [];
  async function translate(texts: string[], language: LanguageCode) {
    if (workers >= 4) {
      if (queue.length >= 100) throw new Error('Translation busy');
      await new Promise<void>(resolve => queue.push(resolve));
    } else workers++;
    try {
      return await provider(texts, language);
    } finally {
      const next = queue.shift();
      if (next) next(); else workers--;
    }
  }
  return async (texts: string[], language: LanguageCode) => {
    const key = (text: string) => language + '\0' + text;
    const missing = texts.filter(text => !knownTranslation(text, language) && !cache.has(key(text)));
    if (missing.length) {
      const batch = translate(missing, language);
      missing.forEach((text, index) => {
        const promise = batch.then(values => values[index]);
        cache.set(key(text), promise);
        void promise.catch(() => { if (cache.get(key(text)) === promise) cache.delete(key(text)); });
      });
    }
    const entries = await Promise.all(texts.map(async text =>
      [text, knownTranslation(text, language) ?? await cache.get(key(text))] as const));
    while (cache.size > 12000) cache.delete(cache.keys().next().value!);
    return Object.fromEntries(entries);
  };
}
