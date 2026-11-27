import {expect, test} from 'bun:test';
import {dailyTexts, translateDailyRow} from './dailyTranslation';
import {createDailyTranslator} from './dailyTranslationServer';
import type {DailyResource} from './dailyResources';

test('arbitrary source descriptions use the selected language while original terms, times and addresses survive', () => {
  const source = {
    title:'Workshop', address:'123 Main St', eligibility:['Age 10+'], conditions:['Bring a hat'],
    schedule:['Every Friday'], sourceUrl:'https://example.com', event:{date:'2026-12-01',timeLabel:'After sunset',
      ageLabel:'Age 10+',priceLabel:'Members only',venue:'Main Library'},
  } as DailyResource;
  const keys = dailyTexts(source,true);
  expect(keys).toContain('Members only');
  expect(keys).not.toContain('123 Main St');
  const tr = translateDailyRow(source,'es',Object.fromEntries(keys.map(text=>[text,'ES '+text])));
  expect(tr.conditions).toEqual(['ES Bring a hat']);
  expect(tr.event?.priceLabel).toBe('ES Members only');
  expect(tr.address).toBe(source.address);
  expect(tr.event?.date).toBe(source.event?.date);
  expect(source.conditions).toEqual(['Bring a hat']);
});
test('repeated published phrases share a provider request and changed terms get a new translation', async () => {
  const calls: string[][]=[];
  const translate=createDailyTranslator(async (texts,language) => {
    calls.push(texts);
    return texts.map(text=>language+' '+text);
  });
  const [first,second]=await Promise.all([translate(['Test workshop'],'es'),translate(['Test workshop'],'es')]);
  expect(second).toEqual(first);
  expect(first['Test workshop']).toBe('es Test workshop');
  await translate(['Changed workshop'],'es');
  await translate(['Test workshop'],'zh-CN');
  expect(calls).toHaveLength(3);
});
