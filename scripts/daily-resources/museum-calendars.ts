import {cards,audience,resource,losAngelesTime,type EventContext} from './events';
import {clean,decode,plainText,select} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';
export const museumUrls={kidspace:'https://kidspacemuseum.org/calendar/',academy:'https://www.calacademy.org/daily-calendar',discovery:'https://bayareadiscoverymuseum.org/events/'};
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
function date(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Invalid museum calendar date');return value;
}
function official(value:string,base:string,path:string){
 const u=new URL(value,base);if(u.origin!==new URL(base).origin||u.username||u.password||!u.pathname.startsWith(path))throw new Error('Unexpected museum event URL');return u.href;
}
function base(dateValue:string,venue:string):DailyEvent{return {date:date(dateValue),startsAt:null,endsAt:null,timeLabel:'时间请查看官方详情',audiences:['unspecified'],ageLabel:'来源未注明适合年龄',venue,priceKind:'unknown',priceLabel:'入馆及活动票价请查看官方详情',booking:'unknown',status:'scheduled'};}
function titleStatus(title:string):DailyEvent['status']{return /cancelled|canceled/i.test(title)?'cancelled':/sold out|fully booked/i.test(title)?'sold_out':/registration closed/i.test(title)?'registration_closed':'scheduled';}
function unique(rows:Resource[]){
 const found=new Map<string,Resource>();for(const r of rows){const id=r.sourceRecordId!;const old=found.get(id);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw new Error('Conflicting museum event occurrence');found.set(id,r);}return [...found.values()];
}
interface SchemaEvent {['@type']:string;name:string;url:string;description?:string;startDate:string;endDate:string;eventStatus?:string;offers?:{availability?:string}|Array<{availability?:string}>;location:{name:string;address:{streetAddress?:string;addressLocality:string;addressRegion:string}}}
function timestamp(value:string){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(value)||!Number.isFinite(Date.parse(value)))throw new Error('Invalid museum timestamp');
 date(value.slice(0,10));if(dailyLocalDate(new Date(value))!==value.slice(0,10))throw new Error('Museum timestamp timezone conflict');return value;
}
export async function parseKidspace(body:string):Promise<Resource[]>{
 const entries:SchemaEvent[]=[];
 for(const match of body.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  const data=JSON.parse(match[1]);const nodes=Array.isArray(data)?data:data['@graph']??[data];
  entries.push(...nodes.filter((v:SchemaEvent)=>v['@type']==='Event'));
 }
 if(!entries.length)throw new Error('Kidspace dated event JSON missing');
 const rows:Resource[]=[];
 for(const r of entries){
  if(typeof r.name!=='string'||!r.name.trim())throw new Error('Kidspace title missing');
  // Operating notices and donation campaigns are not visitor activities.
  if(/^(?:Museum Closed|Open Monday|Giving Tuesday)$/i.test(r.name.trim()))continue;
  const url=official(r.url,museumUrls.kidspace,'/event/');const loc=r.location;
  if(loc?.address?.addressLocality!=='Pasadena'||loc.address.addressRegion!=='CA'||!loc.name)throw new Error('Kidspace venue changed');
  const start=timestamp(r.startDate),end=timestamp(r.endDate);if(Date.parse(end)<Date.parse(start))throw new Error('Kidspace reversed dates');
  const e=base(start.slice(0,10),`${loc.name} · ${loc.address.streetAddress??''}, Pasadena`);
  e.endDate=end.slice(0,10);
  if(start.includes('T00:00:00')&&end.includes('T23:59:59'))e.timeLabel='活动日期范围；每日开放及场次请查看官方详情';
  else {e.startsAt=start;e.endsAt=end;e.timeLabel=`${start.slice(11,16)} – ${end.slice(11,16)}`;}
  const description=plainText(decode(r.description??''));
  // Museum-wide access is not the age recommendation of a toddler program.
  const ageText=description.replace(/The museum is open for all ages\.?/gi,'');
  const ages=ageText.match(/(?:for (?:families(?: of all ages)?|all ages|children|kids|adults|teens)|toddlers?|littlest guests)/gi)?.join(' · ');
  if(ages){e.ageLabel=ages;e.audiences=audience(ages.replace(/littlest guests|\btoddler\b/gi,'toddlers'));}
  if(r.eventStatus==='https://schema.org/EventCancelled')e.status='cancelled';
  else if(r.eventStatus!=='https://schema.org/EventScheduled')throw new Error('Kidspace event status requires review');
  if(e.status==='scheduled')e.status=titleStatus(r.name);
  const offers=r.offers?(Array.isArray(r.offers)?r.offers:[r.offers]):[];
  if(e.status==='scheduled'&&offers.length&&offers.every(o=>o.availability==='https://schema.org/SoldOut'))e.status='sold_out';
  rows.push(resource('kidspace-events',url,clean(r.name),e,'los-angeles'));
 }
 return unique(rows);
}
function academyEventSchemas(detail:string){
 return [...detail.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m=>{const parsed=JSON.parse(m[1]);return Array.isArray(parsed)?parsed:parsed['@graph']??[parsed];}).filter(v=>v['@type']==='Event');
}

async function academyNightLife(url:string,title:string,day:string,start:string,context?:EventContext){
 if(!context)throw new Error('Academy NightLife detail required');
 const detail=(await context.get(url)).body;
 const schemas=academyEventSchemas(detail);
 const schema=schemas[0];
 const end=losAngelesTime(day,'22:00');
 const normalized=(value:string)=>value.replace(/\s+/g,' ').trim();
 const banner=(await select(detail,'.field-content')).some(v=>normalized(v.text).includes(title+' from 6 to 10 p.m. 21+; last entry 9 p.m.'));
 const visible=plainText(detail);
 if(schemas.length!==1||schema.name!==title||Date.parse(schema.startDate)!==Date.parse(start)||!start.includes('T18:00:00')||
    (schema.endDate && Date.parse(schema.endDate)!==Date.parse(end))||
    schema.location?.name!=='California Academy of Sciences'||schema.location?.address?.addressLocality!=='San Francisco'||
    schema.location?.address?.addressRegion!=='CA'||(await select(detail,'h1'))[0]?.text!==title||
    !banner||!visible.includes('Buy ahead to skip the line. 21+ only.')||!visible.includes('Valid, physical photo ID required.')){
  throw new Error('Academy NightLife date, venue or entry conditions changed');
 }
 const event=base(day,'California Academy of Sciences · San Francisco');
 event.startsAt=start;
 event.endsAt=end;
 event.timeLabel='18:00–22:00，最晚 21:00 入场';
 event.audiences=['adults'];
 event.ageLabel='仅限年满 21 岁的成人，须出示有效实体照片证件';
 event.booking='recommended';
 event.priceLabel='夜场单独售票，实际票价、会员价格及余票请查看官方购票页';
 event.status=titleStatus(visible);
 if(schema.eventStatus && schema.eventStatus!=='https://schema.org/EventScheduled'){
  if(schema.eventStatus!=='https://schema.org/EventCancelled')throw new Error('Academy NightLife status requires review');
  event.status='cancelled';
 }
 if(schema.offers && event.status==='scheduled'){
  const offers=Array.isArray(schema.offers)?schema.offers:[schema.offers];
  if(offers.length && offers.every((offer:{availability?:string})=>offer.availability?.endsWith('/SoldOut')))event.status='sold_out';
  else if(offers.some((offer:{availability?:string})=>offer.availability && !offer.availability.endsWith('/InStock')))throw new Error('Academy NightLife ticket availability requires review');
 }
 const row=resource('calacademy-events',url,title,event,'bay-area');
 row.sourceRecordId=url+'#'+start;
 row.exactEndAt=losAngelesTime(day,'21:00');
 return row;
}
async function academyPage(body:string,context?:EventContext){
 const dates=[...body.matchAll(/<h3\b[^>]*data-date=["'](\d{4}-\d{2}-\d{2})["']/g)];if(dates.length!==1)throw new Error('Academy explicit calendar date missing');const day=date(dates[0][1]);
 const rows:Resource[]=[];
 for(const tr of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  if(!tr[1].includes('events-container'))continue;
  const label=(await select(tr[1],'th'))[0]?.text;const m=label?.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.m\.$/i);
  if(!m||+m[1]<1||+m[1]>12||+(m[2]??0)>59)throw new Error('Academy calendar time changed');
  const start=losAngelesTime(day,`${String(+m[1]%12+(m[3]==='p'?12:0)).padStart(2,'0')}:${m[2]??'00'}`);
  const entries=await cards(tr[1],'.events-container > div:not(.museum-hours)',{title:{selector:'.event-title'},url:{selector:'.event-title a',attr:'href'},venue:{selector:'.location'},restriction:{selector:'.special-restriction'}});
  if(!entries.length){if((await select(tr[1],'.events-container > .museum-hours')).length)continue;throw new Error('Academy event card structure changed');}
  for(const r of entries){
   if(/^(Museum Opens|Museum Closes)$/.test(r.title))continue;
   const path=new URL(r.url,museumUrls.academy).pathname;
   if(/^\/nightlife\/nightlife-[a-z0-9-]+$/.test(path)&&r.title.startsWith('NightLife:')&&!r.restriction){
    rows.push(await academyNightLife(official(r.url,museumUrls.academy,'/nightlife/'),r.title,day,start,context));
    continue;
   }
   const url=official(r.url,museumUrls.academy,'/events/');
   const sensory=new URL(url).pathname==='/events/special-events/sensory-inclusive-science-morning';
   const memberPreview=new URL(url).pathname==='/events/special-events/wowsabout-first-look-first-wow';
   const memberBookTalk=path==='/events/special-events/book-talk-with-obi-kaufmann';
   if(!sensory&&!memberPreview&&!memberBookTalk&&!/^\/events\/(programs|planetarium-show)\//.test(new URL(url).pathname))throw new Error('Academy event category requires review');
   const e=base(day,`California Academy of Sciences · ${r.venue||'具体场地请查看详情'}`);e.startsAt=start;e.timeLabel=label!;e.status=titleStatus(r.title);
   if(/Unless otherwise noted, all events and programs below are included with admission\./.test(plainText(body)))e.priceLabel='需确认入馆门票；日历说明通常包含活动，另行收费项目以详情为准';
   if(sensory){
    if(!context)throw new Error('Academy sensory event detail required');
    const detail=plainText((await context.get(url)).body);
    const expectedDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(`${day}T12:00:00Z`));
    if(!detail.includes(expectedDate)||!detail.includes('Sensory Inclusive Science Morning')||!start.includes('T10:00:00')||!/10\s*[–—-]\s*11 a\.m\.:\s*Quiet hour, open to Academy members and event attendees/.test(detail)||!/11 a\.m\.\s*[–—-]\s*1 p\.m\.:\s*Open to the public/.test(detail)||!detail.includes('Daytime Admission or Academy membership are required for entry'))throw new Error('Academy sensory detail conflicts with calendar or restrictions');
    e.endsAt=losAngelesTime(day,'13:00');e.timeLabel='10:00–13:00；10:00–11:00 安静时段有参加条件';e.priceKind='mixed';e.priceLabel='须持日间入馆门票或有效科学馆会员资格；不等于无条件免费';
   }
   if(memberPreview || memberBookTalk){
    if(!context)throw new Error('Academy member event detail required');
    const detail=(await context.get(url)).body;
    const schemas=academyEventSchemas(detail);
    const schema=schemas[0],cta=(await select(detail,'.field-name-field-cta-buttons')).map(v=>v.text).join(' ');
    const expectedDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'long',month:'long',day:'numeric'}).format(new Date(`${day}T12:00:00Z`));
    if(schemas.length!==1||schema.name!==r.title||Date.parse(schema.startDate)!==Date.parse(start)||schema.location?.name!=='California Academy of Sciences'||schema.location?.address?.addressLocality!=='San Francisco'||schema.location?.address?.addressRegion!=='CA'||r.restriction!=='Member Event'||(await select(detail,'.field-name-field-special-restriction'))[0]?.text!=='Member Event'||(await select(detail,'h1'))[0]?.text!==r.title||!cta.includes(expectedDate))throw new Error('Academy member event detail conflicts with calendar or restrictions');
    e.status=titleStatus([r.title,cta,schema.eventStatus].join(' '));
    if(memberPreview){
     if(!start.includes('T18:00:00')||!/6\s*[–—-]\s*9 p\.m\./.test(cta)||!cta.includes('Membership will be confirmed at check-in')||!cta.includes('Reserve your tickets'))throw new Error('Academy member preview conflicts with published terms');
     e.endsAt=losAngelesTime(day,'21:00');e.timeLabel='18:00–21:00';e.booking='required';
    }else{
     if(r.venue!=='Boardroom'||!start.includes('T15:00:00')||!cta.includes(expectedDate+' | 3:00 p.m.')||!cta.includes('In-Person or online'))throw new Error('Academy book talk conflicts with time or participation format');
     if(e.status==='scheduled'&&!cta.includes('Reserve your free tickets'))throw new Error('Academy book talk ticket terms changed');
     e.booking='recommended';
    }
    e.priceKind='mixed';
   }
   const row=resource('calacademy-events',url,r.title,e,'bay-area');
   if(r.restriction){row.eligibility=`${row.eligibility} · ${r.restriction}`;row.conditions+=` 来源参加限制：${r.restriction}。`;if(/member/i.test(r.restriction)){e.priceKind='mixed';e.priceLabel='会员活动，需确认有效会员资格及额外费用';}}
   if(sensory){row.eligibility+='；10:00–11:00 仅 Academy 会员或该活动参加者';row.conditions+=' 10:00–11:00 安静时段仅会员或活动参加者；11:00–13:00 向公众开放，但仍须日间门票或有效会员资格。';}
   if(memberPreview){row.eligibility+='；入场核验会员资格';row.conditions+=' 须在官方页面预约门票，入场核验会员资格；餐饮和购物另付，不代表公众免费入馆。';}
   if(memberBookTalk){
    e.priceLabel='限科学馆会员，活动票免费';
    row.eligibility+='；需有效科学馆会员资格';
    row.conditions+=' 可选择馆内 Boardroom 或线上参加，官方提供会员免费票预约入口。可预约人数以主办方页面为准。';
   }
   row.sourceRecordId=`${url}#${start}`;
   row.conditions+=' 请确认该场次年龄限制及入场安排；天文馆等项目可能另有年龄要求。';rows.push(row);
  }
 }
 if(!rows.length)throw new Error('Academy dated activities missing');return {day,rows};
}
// The official current-day page is accessible. Its linked date-view endpoint returns 403;
// do not follow it, rewrite URLs or bypass that restriction.
export async function parseAcademy(body:string,context?:EventContext):Promise<Resource[]>{
 return unique((await academyPage(body,context)).rows);
}
function writtenDate(year:string,month:string,day:string){const index=months.indexOf(month);if(index<0)throw new Error('Unknown museum month');return date(`${year}-${String(index+1).padStart(2,'0')}-${day.padStart(2,'0')}`);}
function discoveryDates(label:string):[string,string]|null{
 if(!/\b20\d{2}\b/.test(label))return null;
 const text=label.replace(/([A-Za-z]+),\s*(\d)/g,'$1 $2');const names=`(${months.join('|')})`;
 const cross=text.match(new RegExp(`${names} (\\d{1,2}), (\\d{4})\\s*[–—-]\\s*${names} (\\d{1,2}), (\\d{4})`));
 if(cross)return [writtenDate(cross[3],cross[1],cross[2]),writtenDate(cross[6],cross[4],cross[5])];
 const range=text.match(new RegExp(`${names} (\\d{1,2})\\s*[–—-]\\s*(?:${names} )?(\\d{1,2}), (\\d{4})`));
 if(range)return [writtenDate(range[5],range[1],range[2]),writtenDate(range[5],range[3]??range[1],range[4])];
 const single=text.match(new RegExp(`${names} (\\d{1,2}), (\\d{4})`));if(single)return [writtenDate(single[3],single[1],single[2]),writtenDate(single[3],single[1],single[2])];
 throw new Error('Discovery Museum dated announcement format changed');
}
export async function parseDiscoveryMuseum(body:string):Promise<Resource[]>{
 const found=await cards(body,'.wp-block-column',{title:{selector:'h3'},text:{selector:'p'},url:{selector:'.wp-block-button__link',attr:'href'}});
 const rows:Resource[]=[];
 for(const r of found){
  if(!r.title)continue;const dates=discoveryDates(r.text??'');if(!dates)continue;
  if(dates[1]<dates[0])throw new Error('Discovery Museum reversed dates');
  const url=official(r.url,museumUrls.discovery,'/');if(!new URL(url).pathname.startsWith('/events/')&&new URL(url).pathname!=='/bubble-bash/')throw new Error('Unexpected Discovery event path');const e=base(dates[0],'Bay Area Discovery Museum · 557 McReynolds Rd, Sausalito, CA 94965');e.endDate=dates[1];
  const ages=(r.text??'').match(/whole family|families|all ages|adult-approved programming/gi)?.join(' · ');
  if(ages){e.ageLabel=ages;e.audiences=audience(ages.replace('adult-approved programming','adults'));}
  e.status=titleStatus(r.title);
  const row=resource('discovery-museum-events',museumUrls.discovery,r.title,e,'bay-area');row.sourceRecordId=`${url}#${e.date}`;
  // Announcement dates are sourced from the list; future detail/ticket pages may not be ready yet.
  delete row.redemptionUrl;
  if(/Weekends \+ Select Weekdays\./.test(r.text))row.conditions+=' Weekends + Select Weekdays. 日期范围内仅周末及部分工作日开放活动，请查看具体日期。';
  if(/Members get discounted tickets/i.test(r.text))row.conditions+=' 会员有票价优惠；不是免费活动，需确认票价。';
  rows.push(row);
 }
 if(!rows.length)throw new Error('Discovery Museum dated announcements missing');return unique(rows);
}
