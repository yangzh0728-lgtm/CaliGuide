import { expect, test } from 'bun:test';
import { getEventTopics, isEventTopic } from './eventTopics';
import { filterDailyResources, type DailyResource } from './dailyResources';

test('groups common event titles without using a library venue as a learning signal', () => {
  expect(getEventTopics('STEM Night')).toEqual(['science']);
  expect(getEventTopics('Drop-In Computer Help')).toEqual(['science']);
  expect(getEventTopics('Stories and Crafts at the Venice Farmer’s Market')).toEqual(['markets', 'arts', 'learning']);
  expect(getEventTopics('Seated Yoga and Exercises')).toEqual(['sports']);
  expect(getEventTopics('Leona Canyon Native Plant Restoration')).toEqual(['outdoors']);
  expect(getEventTopics('English Conversation Class')).toEqual(['learning']);
  expect(getEventTopics('Q.Me Free Legal Clinic')).toEqual(['community']);
  expect(getEventTopics('Chess Club')).toEqual(['community']);
  expect(getEventTopics('系统维护说明')).toEqual(['other']);
  expect(getEventTopics('儿童科学实验与手工')).toEqual(['science', 'arts']);
  expect(getEventTopics('Artist Talk')).toEqual(['arts']);
  expect(getEventTopics('Candlelight Concerts · Tribute to Fleetwood Mac')).toEqual(['arts']);
  expect(getEventTopics('The Sky Tonight · Sky Tonight: Tidal Forces in Nature')).toContain('science');
  expect(isEventTopic('science')).toBe(true);
  expect(isEventTopic('invalid')).toBe(false);
});

test('event topics intersect with region, audience, price and search without filtering ordinary resources', () => {
  const row:DailyResource={id:'stem',sourceId:'test',title:'STEM Night',category:'events',regions:['san-diego'],sourceUrl:'https://example.org',redeemUrl:null,address:null,eligibility:[],conditions:[],schedule:[],deadline:{date:null,at:null,basis:'not_stated'},startsOn:null,checkedAt:'2026-11-13T10:00:00Z',hideAfter:'2026-11-15T10:00:00Z',confirmationRequired:false,origin:'crawler',event:{date:'2026-11-14',startsAt:null,endsAt:null,timeLabel:'',audiences:['children'],ageLabel:'',venue:'Main Library',priceKind:'free',priceLabel:'Free',booking:'unknown',status:'scheduled'}};
  const now=new Date('2026-11-13T18:00:00Z');
  const filters={region:'san-diego',category:'events',query:'STEM',audience:'children',freeOnly:true,eventTopic:'science'} as const;
  expect(filterDailyResources([row],filters,now)).toEqual([row]);
  expect(filterDailyResources([row],{...filters,eventTopic:'arts'},now)).toEqual([]);
  expect(filterDailyResources([row],{...filters,region:'bay-area'},now)).toEqual([]);
  expect(filterDailyResources([row],{...filters,audience:'adults'},now)).toEqual([]);
  expect(filterDailyResources([{...row,event:{...row.event!,priceKind:'paid'}}],filters,now)).toEqual([]);
  const food={...row,id:'food',category:'food',event:undefined} as DailyResource;
  expect(filterDailyResources([food],{...filters,category:'food',query:''},now)).toEqual([food]);
});
