import {expect,test} from 'bun:test';
import { buildDailySnapshot } from './publication';
import {finalize,type Resource} from './model';
const now=new Date('2026-11-11T20:00:00Z');
const raw:Resource={sourceId:'westside-food',sourceUrl:'https://www.wsfb.org/our-services/need-food-help/',sourceRecordId:'1',category:'food',regions:['los-angeles'],title:'Pantry',address:'123 Main St',schedule:{days:'Tuesday',hours:'1–3 pm'},eligibility:null,conditions:'Call first',validFrom:null,validTo:null,warnings:[],evidence:'Public pantry list'};
const record=(changes:Partial<Resource>={})=>finalize({...raw,...changes},{today:'2026-11-11',fetchedAt:now.toISOString()});
test('publication hides expired, missing, unavailable and conflicting records; unknown eligibility stays unknown',()=>{
 const records=[record(),record({sourceRecordId:'expired',validTo:'2026-11-10'}),record({sourceRecordId:'stock',warnings:['source_reports_unavailable']}),record({sourceRecordId:'conflict',warnings:['conflicting_email_offer_amounts']}),record({sourceRecordId:'missing',warnings:['not_seen_in_latest_fetch']})];
 const s=buildDailySnapshot(records,now);
 expect(s.records).toHaveLength(1);
 expect(s.records[0].eligibility).toEqual([]);
 expect(s.records[0].schedule).toEqual(['Tuesday','1–3 pm']);
});
test('estimated expiry remains estimated and records cannot be refreshed by publication alone',()=>{
 const r=record({category:'coupons',sourceId:'amazon-prime-uber',promotion:{discountPerOrder:20,minimumSpend:25,maximumUses:2,maximumTotalDiscount:40,currency:'USD',membership:'Prime',redemptionChannel:'Amazon',redeemUrl:'https://www.amazon.com/ubereats',durationDays:14,estimatedEndDate:'2026-11-18',expiryBasis:'inferred_from_launch_duration',officialEndAt:null,code:null}});
 const s=buildDailySnapshot([r],now);
 expect(s.records[0].deadline.basis).toBe('estimated');
 expect(buildDailySnapshot([r],new Date('2026-11-20T10:00:00Z')).records).toHaveLength(0);
 expect(s.records[0].checkedAt).toBe(r.fetchedAt);
});

test('reviewed San Diego sources publish with original verification time and retire after seven days',()=>{
 const ids=['review-sd-food-bank','review-sd-discover-go','review-sd-miramar'];
 const rows=ids.map(sourceId=>record({sourceId,regions:['san-diego']}));
 const published=buildDailySnapshot(rows,now);
 expect(published.records).toHaveLength(3);
 expect(published.records.every(r=>r.regions[0]==='san-diego'&&r.origin==='source_review'&&r.checkedAt===now.toISOString())).toBe(true);
 expect(buildDailySnapshot(rows,new Date('2026-11-19T20:00:00Z')).records).toHaveLength(0);
});
test('reviewed Costco member credit preserves restrictions and expires at its seven-day review boundary',()=>{
 const row=record({sourceId:'review-costco-instacart',category:'coupons',regions:['los-angeles','bay-area'],eligibility:'Active Costco Executive membership; linked account and delivery ZIP required.',conditions:'One $10 credit per membership per month on one $150+ eligible Costco order; shared across platforms; monthly credit expires without rollover.',warnings:['account_and_location_eligibility_required']});
 const [published]=buildDailySnapshot([row],now).records;
 expect(published).toBeDefined();expect(published.origin).toBe('source_review');expect(published.confirmationRequired).toBe(true);expect(published.eligibility).toContain(row.eligibility as string);expect(published.deadline.basis).toBe('not_stated');
 expect(buildDailySnapshot([row],new Date(now.getTime()+7*86400000-1)).records).toHaveLength(1);
 expect(buildDailySnapshot([row],new Date(now.getTime()+7*86400000)).records).toHaveLength(0);
});
