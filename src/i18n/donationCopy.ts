import type { LanguageCode } from './translations';

export const supportStatus = 'Coming soon';

export const donationCopy: Record<LanguageCode, { entry: string; back: string }> = {
  en: { entry: 'Support CaliGuide', back: 'Back to home' },
  'zh-CN': { entry: '支持 CaliGuide', back: '返回首页' },
  'zh-TW': { entry: '支持 CaliGuide', back: '返回首頁' },
  yue: { entry: '支持 CaliGuide', back: '返回首頁' },
  es: { entry: 'Apoya a CaliGuide', back: 'Volver al inicio' },
};
