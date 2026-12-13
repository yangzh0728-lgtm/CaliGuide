import {gameTitle} from '../i18n/proSports';
import phrases from '../i18n/dailySourcePhrases.json';
import type {LanguageCode} from '../i18n/translations';
import type {DailyResource} from './dailyResources';

export type DailyDictionary = Record<string, string>;
const reviewed = new Map(Object.entries(phrases));

export function dailyTexts(row: DailyResource, details: boolean): string[] {
  const texts = [row.title];
  if (details) {
    texts.push(...row.conditions, ...row.eligibility, ...row.schedule);
    if (row.event) texts.push(row.event.timeLabel, row.event.ageLabel, row.event.priceLabel);
  }
  return [...new Set(texts.filter(text => /\p{L}/u.test(text)))];
}

export function knownTranslation(text: string, language: LanguageCode) {
  return reviewed.get(text)?.[language] ?? gameTitle(text,language);
}

export function translateDailyRow(source: DailyResource, language: LanguageCode, dictionary?: DailyDictionary): DailyResource {
  const tr = (text: string) => knownTranslation(text, language) ??
    (dictionary && Object.hasOwn(dictionary, text) ? dictionary[text] : text);
  return {
    ...source, title: tr(source.title), conditions: source.conditions.map(tr),
    eligibility: source.eligibility.map(tr), schedule: source.schedule.map(tr),
    event: source.event && {...source.event, timeLabel: tr(source.event.timeLabel),
      priceLabel: tr(source.event.priceLabel), ageLabel: tr(source.event.ageLabel)},
  };
}
