import { expect, test } from 'bun:test';
import { filterDailyResources, isDailyVisible, parseDailySnapshot, type DailyResource } from './dailyResources';
const row: DailyResource={id:'example',sourceId:'example',title:'Prime offer',category:'coupons',regions:['los-angeles','bay-area'],sourceUrl:'https://example.org/offer',redeemUrl:null,address:null,eligibility:['Prime required'],conditions:['Order through Amazon'],schedule:[],deadline:{date:'2026-11-11',at:null,basis:'official'},startsOn:null,checkedAt:'2026-11-11T10:00:00Z',hideAfter:'2026-11-14T10:00:00Z',confirmationRequired:true,origin:'crawler'};
test('date-only cutoff includes the whole LA day, not the UTC day',()=>{
 expect(isDailyVisible(row,new Date('2026-11-12T07:59:59Z'))).toBe(true);
 expect(isDailyVisible(row,new Date('2026-11-12T08:00:00Z'))).toBe(false);
});
test('exact cutoff, conservative estimated cutoff and stale unknown dates retire without another crawl',()=>{
 expect(isDailyVisible({...row,deadline:{...row.deadline,at:'2026-11-11T23:59:00-08:00'}},new Date('2026-11-12T07:59:00Z'))).toBe(false);
 expect(isDailyVisible({...row,deadline:{date:'2026-11-10',at:null,basis:'estimated'}},new Date('2026-11-11T18:00:00Z'))).toBe(false);
 expect(isDailyVisible({...row,deadline:{date:null,at:null,basis:'not_stated'}},new Date('2026-11-15T18:00:00Z'))).toBe(false);
});
test('region and category filters intersect; nationwide offers appear in both regions only once',()=>{
 const now=new Date('2026-11-11T20:00:00Z');
 const food={...row,id:'food',category:'food' as const,regions:['bay-area'] as DailyResource['regions']};
 expect(filterDailyResources([row,food],{region:'los-angeles',category:'all',query:''},now)).toEqual([row]);
 expect(filterDailyResources([row,food],{region:'bay-area',category:'coupons',query:'amazon'},now)).toEqual([row]);
});
test('invalid schemas, links, dates and duplicate IDs cannot enter a published feed',()=>{
 const snapshot={schemaVersion:1,generatedAt:'2026-11-11T10:00:00Z',records:[row]};
 expect(parseDailySnapshot(snapshot).records).toHaveLength(1);
 expect(()=>parseDailySnapshot({...snapshot,records:[{...row,sourceUrl:'javascript:alert(1)'}]})).toThrow();
 expect(()=>parseDailySnapshot({...snapshot,records:[{...row,deadline:{date:'bad',at:null,basis:'official'}}]})).toThrow();
 expect(()=>parseDailySnapshot({...snapshot,records:[row,row]})).toThrow();
});

test('San Diego records survive validation and region/category filtering',()=>{
 const sd:DailyResource={...row,id:'sd-food',title:'San Diego food locator',category:'food',regions:['san-diego']};
 const snapshot=parseDailySnapshot({schemaVersion:1,generatedAt:row.checkedAt,records:[row,sd]});
 const now=new Date('2026-11-11T20:00:00Z');
 expect(filterDailyResources(snapshot.records,{region:'san-diego',category:'all',query:''},now)).toEqual([sd]);
 expect(filterDailyResources(snapshot.records,{region:'san-diego',category:'coupons',query:''},now)).toEqual([]);
 expect(filterDailyResources(snapshot.records,{region:'all',category:'all',query:''},now)).toHaveLength(2);
 expect(()=>parseDailySnapshot({...snapshot,records:[{...sd,regions:['unknown-city']}]})).toThrow();
});
