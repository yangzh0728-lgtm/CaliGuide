import type {ResourceRecord} from './model';
import {isDailyVisible, parseDailySnapshot, safeDailyUrl, type DailyResource, type DailySnapshot} from '../../src/lib/dailyResources';
const allowedSources=new Set(['westside-food','second-harvest-food','la-garden','sf-compost-events','berkeley-compost','garrod-compost','grocery-outlet-coupons','amazon-prime-uber','la-household-benefits','lapl-culture-passes','berkeley-tool-lending','chase-doordash','walmart-burger-king','dashpass-lyft','review-instacart-paypal','review-instacart-mastercard','review-doordash-catering','review-doordash-giftcards','review-doordash-upgrade','review-cashapp-doordash']);
const text=(v:unknown)=>typeof v==='string' && v.trim() ? v.trim():null;
for(const id of ['fleet-events','lacma-events','sfmoma-events','descanso-events','gggp-events','laphil-neighborhood-events','asian-art-events','skirball-events','curiodyssey-events','getty-family-events','lawrence-events','chabot-events','arboretum-events','lacounty-events','presidio-events','hammer-events','omca-events','lapl-events','ebparks-events','nhm-events','oakland-events','kidspace-events','calacademy-events','discovery-museum-events'])allowedSources.add(id);
for(const id of ['ccfm-events', 'claremont-market-events', 'foodwise-market-events', 'sd-market-events', 'usab-junior-events', 'abwr-events', 'brazen-events', 'sdrc-events', 'review-yonex-la-finals-2026'])allowedSources.add(id);
for(const team of ['lakers','clippers','warriors','kings','sharks','gulls','rams','chargers','niners'])allowedSources.add('pro-'+team+'-events');
allowedSources.add('filoli-holiday-events');
allowedSources.add('petersen-events');allowedSources.add('sfpl-events');
for(const id of ['review-instacart-peacock','review-walmart-expedia','review-bofa-museums','review-verizon-netflix-max','review-target-birthday','review-nike-birthday','review-amtrak-student','review-amtrak-senior','review-amc-weekdays','review-metrolink-kids'])allowedSources.add(id);
for(const id of ['review-sd-food-bank','review-sd-discover-go','review-sd-miramar'])allowedSources.add(id);
for(const id of ['review-rei-alltrails','review-rei-holiday'])allowedSources.add(id);
allowedSources.add('review-walmart-streaming');
allowedSources.add('review-walmart-exxon-mobil');
allowedSources.add('review-walmart-assist');
allowedSources.add('review-marriott-uber-rides');
allowedSources.add('review-uber-one-marriott-silver');
allowedSources.add('review-la-metro-bikeshare');
allowedSources.add('review-bay-bikeshare-for-all');
allowedSources.add('review-aaa-napa-online');
allowedSources.add('review-aarp-dennys');
allowedSources.add('review-aarp-exxon-points');
allowedSources.add('review-amex-walmart-monthly');
allowedSources.add('review-isic-hard-rock');
allowedSources.add('review-ybca-parol-2026');
allowedSources.add('review-lapl-tech2go-tools');
allowedSources.add('review-oakland-tool-library');
allowedSources.add('review-costco-instacart');
allowedSources.add('review-chase-lyft-credit');
allowedSources.add('review-chase-stubhub');
allowedSources.add('review-costco-shutterfly');
allowedSources.add('review-aaa-shell');
allowedSources.add('review-aaa-lenscrafters');
allowedSources.add('review-aaa-ups-packing');
allowedSources.add('review-spotify-hulu-student');
allowedSources.add('review-aaa-hertz-young');
allowedSources.add('review-aaa-hertz-child-seat');
allowedSources.add('review-delta-uber-rides');
allowedSources.add('review-delta-starbucks-travel-day');
allowedSources.add('review-mastercard-peacock');
allowedSources.add('review-aarp-consumer-cellular');
allowedSources.add('review-aaa-penske');
allowedSources.add('review-lapl-kanopy');
allowedSources.add('review-sfpl-kanopy');
allowedSources.add('review-lapl-nyt');
allowedSources.add('review-sfpl-nyt');
allowedSources.add('review-lapl-freegal');
allowedSources.add('review-sfpl-bay-beats');
allowedSources.add('review-arboretum-ebt');
allowedSources.add('review-exploratorium-for-all');
allowedSources.add('review-hilton-lyft-points');
allowedSources.add('review-mint-new-6gb');
allowedSources.add('review-metro-life');
allowedSources.add('review-clipper-start');
allowedSources.add('review-apple-music-student-tv');
allowedSources.add('review-aaa-ups-shipping');
allowedSources.add('review-rei-machine-wax-manhattan-beach');
allowedSources.add('review-rei-machine-wax-san-francisco');
allowedSources.add('review-lapl-linkedin-learning');
allowedSources.add('review-sfpl-linkedin-learning');
allowedSources.add('review-lyft-atmos');
allowedSources.add('review-prime-woot-shipping');
allowedSources.add('review-prime-uber-delivery');
function conditions(r:ResourceRecord):string[]{
 const lines=[r.conditions];
 if(r.promotion) lines.push(`$${r.promotion.discountPerOrder} off each of ${r.promotion.maximumUses} qualifying orders of $${r.promotion.minimumSpend}+; ${r.promotion.membership}. Order using ${r.promotion.redemptionChannel}.`);
 if(r.partnerOffer) {
  const o=r.partnerOffer;
  if(o.kind==='amount_off') lines.push(`$${o.discountAmount} discount; ${o.usesPerPeriod} use(s) per ${o.period}.`);
  if(o.kind==='percent_off') lines.push(`${o.percentOff}% discount; ${o.usesPerPeriod} use(s) per ${o.period}.`);
  if(o.kind==='gift_with_purchase') lines.push('Gift requires a separate qualifying purchase.');
  if(o.code) lines.push(`Code: ${o.code}`);
 }
 return lines.flatMap(v=>v?.split('\n').filter(Boolean)??[]);
}
function schedule(r:ResourceRecord,now:Date):string[]{
 const s=r.schedule;
 if(!s)return [];
 const lines=['days','hours','replenishment','firstVisit','subsequentVisits'].map(k=>text(s[k])).filter((x):x is string=>Boolean(x));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const events=(r.events??[]).filter(e=>e.status==='Active' && e.date>=today).slice(0,3);
 if(events.length)lines.push(...events.map(e=>[e.date,e.time].filter(Boolean).join(' · ')));
 else if(Array.isArray(s.recurrences)) for(const rec of s.recurrences){
  // Do not convert Salesforce time-only Z fields into UTC instants.
  const v=rec as Record<string,unknown>;
  if(text(v.endDate) && String(v.endDate)<today)continue;
  lines.push(['frequency','occurrence','days','details'].map(k=>text(v[k])).filter(Boolean).join(' · '));
 }
 return lines.filter(Boolean);
}
export function buildDailySnapshot(records:ResourceRecord[],now=new Date(),lastCrawledAt?:string):DailySnapshot{
 const rows:DailyResource[]=[];
 for(const r of records){
  if(!allowedSources.has(r.sourceId) || r.event?.status==='cancelled' || ['expired','unavailable'].includes(r.availability)
    || r.warnings.some(w=>['conflicting_event_details','conflicting_email_offer_amounts','inactive_program','not_seen_in_latest_fetch','source_reports_unavailable'].includes(w)))continue;
  const manual=r.sourceId.startsWith('review-');
  const days=r.category==='events'?2:manual ? 7 : r.category==='coupons' ? 3 : r.category==='garden' ? 14 : 7;
  const checked=Date.parse(r.fetchedAt);if(!Number.isFinite(checked))continue;
  const at=r.exactEndAt??r.partnerOffer?.officialEndAt??null;
  const date=r.validTo??r.promotion?.estimatedEndDate??null;
  const redeem=r.redemptionUrl??r.promotion?.redeemUrl??r.partnerOffer?.redeemUrl??r.benefit?.redeemUrl??null;
  const eligibility=typeof r.eligibility==='string'?[r.eligibility]:r.eligibility?Object.entries(r.eligibility).flatMap(([k,v])=>v===null||v===''?[]:[`${k}: ${typeof v==='object'?JSON.stringify(v):String(v)}`]):[];
  const row:DailyResource={id:r.id,sourceId:r.sourceId,title:r.title,category:r.category,regions:r.regions,sourceUrl:r.sourceUrl,redeemUrl:safeDailyUrl(redeem)?redeem:null,address:r.address,
   eligibility,conditions:conditions(r),schedule:schedule(r,now),deadline:{date,at,basis:r.validTo||at?'official':date?'estimated':'not_stated'},startsOn:r.validFrom,checkedAt:r.fetchedAt,hideAfter:new Date(Math.min(checked+days*86400000,r.event?.league && r.event.startsAt ? Date.parse(r.event.startsAt) : Infinity)).toISOString(),
   confirmationRequired:r.warnings.length>0||r.availability==='needs_verification'||!r.eligibility,origin:manual?'source_review':'crawler',...(r.event?{event:r.event}:{})};
  if(isDailyVisible(row,now))rows.push(row);
 }
 return parseDailySnapshot({schemaVersion:1,generatedAt:now.toISOString(),lastCrawledAt,records:rows});
}
