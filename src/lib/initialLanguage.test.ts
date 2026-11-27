import { expect, test } from 'bun:test';
import { getInitialLanguage } from './initialLanguage';
test('explicit choices override browser detection and supported regional locales are selected', () => {
  for (const [input, output] of [['zh-HK', 'yue'], ['zh-Hant-HK', 'yue'], ['yue-Hant-HK', 'yue'], ['zh-TW', 'zh-TW'], ['zh-Hant', 'zh-TW'], ['zh-CN', 'zh-CN'], ['es-MX', 'es'], ['en-US', 'en']] as const) expect(getInitialLanguage(null, [input])).toBe(output);
  expect(getInitialLanguage('es', ['zh-TW'])).toBe('es');
  expect(getInitialLanguage('es', ['zh-TW'], 'zh-CN')).toBe('zh-CN');
  expect(getInitialLanguage('invalid', ['fr-FR', 'es-MX'])).toBe('es');
  expect(getInitialLanguage(null, [])).toBe('en');
});
