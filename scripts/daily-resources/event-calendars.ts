import {cards,audience,resource,losAngelesTime,type EventContext} from './events';
import {plainText,select,clean} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';
export const calendarUrls={lapl:'https://www.lapl.org/events/search',parks:'https://www.ebparks.org/calendar',nhm:'https://nhm.org/calendar',oakland:'https://oaklandlibrary.bibliocommons.com/v2/events'};
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
function dateParts(year:string,month:string,day:string){
 const d=`${year}-${month.padStart(2,'0')}-${day.padStart(2,'0')}`;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw new Error('Invalid calendar date');return d;
}
function clock(value:string,date:string){
 const m=value.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
 if(!m||Number(m[1])<1||Number(m[1])>12||Number(m[2]??0)>59)throw new Error('Invalid calendar time');
 return losAngelesTime(date,`${String(Number(m[1])%12+(m[3].toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${m[2]??'00'}`);
}
function range(value:string,date:string):[string|null,string|null]{
 const matches=(value??'').match(/\d{1,2}(?::\d{2})?\s*(?:am|pm)/gi)??[];
 if(!matches.length)return [null,null];
 return [clock(matches[0],date),matches.length===2&&/[–—-]/.test(value)?clock(matches[1],date):null];
}
function baseEvent(date:string):DailyEvent{return {date,startsAt:null,endsAt:null,timeLabel:'',audiences:['unspecified'],ageLabel:'来源未注明适合年龄',venue:'',priceKind:'unknown',priceLabel:'来源未注明费用，请查看官方详情',booking:'unknown',status:'scheduled'};}
function state(text:string):DailyEvent['status'] {return /cancelled|canceled/i.test(text)?'cancelled':/sold out|fully booked/i.test(text)?'sold_out':'scheduled';}
function booking(text:string):DailyEvent['booking']{
 if(/no (?:sign-up|registration|reservation) (?:is )?(?:required|needed)|drop-in program/i.test(text))return 'not_required';
 if(/(?:registration|reservation|sign-up) (?:is )?required/i.test(text))return 'required';
 return 'unknown';
}
// Decode only for path classification; return the unchanged URL for robots checks and fetching.
function officialUrl(value:string,base:string,path:string){
 const u=new URL(value,base);
 const laplEvent=base===calendarUrls.lapl&&(u.pathname==='/MonthlyMakerSpace'
  || /^\/event\/\d+$/.test(u.pathname) || /^\/es\/events\/[a-z0-9-]+\/?$/.test(u.pathname));
 if(u.origin!==new URL(base).origin||(!laplEvent&&!decodeURI(u.pathname).replace(/^\/index\.php\//i,'/').startsWith(path))||u.username||u.password||u.port)throw new Error(`Unexpected calendar event URL: ${u.origin}${u.pathname}`);return u.href;
}
function unique(rows:Resource[]){const result=new Map<string,Resource>();for(const r of rows){const k=r.sourceRecordId!;const old=result.get(k);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw new Error('Conflicting duplicate calendar occurrence');result.set(k,r);}return [...result.values()];}
async function laplPage(body:string){
 const found=await cards(body,'article.c-teaser-standard--event',{title:{selector:'.c-teaser-standard__heading'},url:{selector:'.c-teaser-standard__heading a',attr:'href'},description:{selector:'.c-teaser-standard__text'},date:{selector:'.c-teaser-standard__date'},time:{selector:'.c-teaser-standard__time'},venue:{selector:'.c-teaser-standard__location'},online:{selector:'.c-teaser-standard__online'}});
 if(!found.length)throw new Error('LAPL event card structure missing');
 const free=/The Library hosts free events every day\./.test(plainText(body));
 return found.map(r=>{
  const m=r.date.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);if(!m)throw new Error('LAPL calendar date missing');const date=dateParts(m[3],m[1],m[2]);
  const dates=[...r.date.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)];const last=dates.at(-1)!;const endDate=dateParts(last[3],last[1],last[2]);
  const e=baseEvent(date);if(endDate!==date)e.endDate=endDate;[e.startsAt,e.endsAt]=endDate===date?range(r.time,date):[null,null];e.timeLabel=r.time.replace(/^Time:\s*/i,'');e.venue=`LAPL · ${(r.venue??'').replace(/^Location:\s*/i,'')||'具体地点请查看官方详情'}`;
  // Use explicit audience phrases in the description, never the title alone.
  const ages=(r.description??'').match(/(?:for|intended for|recommended for)\s+(?:all ages|children|kids|families|teens|adults|seniors)\b/gi)?.join('; ')??'';
  if(ages){e.audiences=audience(ages);e.ageLabel=ages;}
  if(free){e.priceKind='free';e.priceLabel='免费（洛杉矶图书馆日历说明）';}e.booking=booking(r.description??'');e.status=state(r.title);
  return resource('lapl-events',officialUrl(r.url,calendarUrls.lapl,'/events/'),r.title,e,'los-angeles');
 });
}
export async function parseLaplEvents(body:string,context?:EventContext):Promise<Resource[]>{
 const rows=await laplPage(body);let current=body;
 // Bounded, same-host navigation: up to three actual pages, no guessed dates or private endpoints.
 if(context)for(let i=0;i<2;i++){
  const links=await select(current,'a[rel="next"]');if(!links.length)break;
  const next=new URL(links[0].attrs.href!,calendarUrls.lapl);if(next.origin!=='https://www.lapl.org'||next.pathname!=='/events/search')throw new Error('Unexpected LAPL next page');
  current=(await context.get(next.href)).body;rows.push(...await laplPage(current));
 }
 const aliases=rows.filter(r=>new URL(r.sourceUrl).pathname==='/MonthlyMakerSpace');
 if(aliases.length&&!context)throw new Error('LAPL MakerSpace detail required');
 const detailRows=[...aliases,...rows.filter(r=>!aliases.includes(r)&&r.event?.startsAt&&r.event.audiences.includes('unspecified'))].slice(0,12);
 if(context)for(const row of detailRows){
  const detail=(await context.get(row.sourceUrl)).body;
  if(aliases.includes(row)){
   const schedule=await cards(detail,'.c-schedule__item',{date:{selector:'.c-schedule__date'},time:{selector:'.c-schedule__time'},capacity:{selector:'.c-schedule__capacity'}});
   const occurrence=schedule.find(r=>{const m=r.date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return m&&dateParts(m[3],m[1],m[2])===row.event!.date});
   const title=(await select(detail,'h1'))[0]?.text;
   if(title!==row.title||!occurrence)throw new Error('LAPL MakerSpace detail date/title conflicts with calendar');
   const [start,end]=range(occurrence.time,row.event!.date);if(start!==row.event!.startsAt||end!==row.event!.endsAt)throw new Error('LAPL MakerSpace detail time conflicts with calendar');
   if((await select(detail,'.p-event__register')).some(r=>r.text.includes('Register for This Event'))){row.event!.booking='recommended';row.conditions+=' 官方详情提供报名入口；是否必须报名及余位请查看该入口，未执行报名。';}
   if(/^(?:full|sold out|0 spots left)$/i.test(occurrence.capacity))row.event!.status='sold_out';
   if(/registration closed/i.test(occurrence.capacity))row.event!.status='registration_closed';
  }
  const labels=await select(detail,'.p-event__tags__items a[href*="audience="]');
  if(labels.length){const label=labels.map(l=>l.text).join(' · ');row.event!.audiences=audience(label);row.event!.ageLabel=label;row.eligibility=label;}
 }
 return unique(rows);
}
export async function parseEastBayParks(body:string):Promise<Resource[]>{
 const found=await cards(body,'.collection-card--event',{title:{selector:'.collection-card__title'},url:{selector:'.collection-card__link',attr:'href'},start:{selector:'time',attr:'datetime'},time:{selector:'time'},venue:{selector:'.teaser__tag--related-park'},type:{selector:'.event-type-label'}});
 if(!found.length)throw new Error('East Bay Parks calendar structure missing');
 return unique(found.map(r=>{
  if(!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(r.start)||!Number.isFinite(Date.parse(r.start)))throw new Error('Invalid park event timestamp');
  const link=new URL(r.url,calendarUrls.parks);
  const registration=link.origin==='https://apm.activecommunities.com'&&link.pathname.startsWith('/ebparks/Activity_Search/');
  const activityDetail=link.origin==='https://anc.apm.activecommunities.com'&&/^\/ebparks\/activity\/search\/detail\/\d+\/?$/.test(link.pathname)&&!link.search&&!link.hash;
  if(link.username||link.password||!(registration||activityDetail||link.origin==='https://www.ebparks.org'))throw new Error('Unexpected park registration URL');
  const e=baseEvent(dailyLocalDate(new Date(r.start)));e.startsAt=r.start;e.timeLabel=r.time;e.venue=`East Bay Regional Parks · ${r.venue||'请查看活动详情'}`;e.booking=booking(r.type);e.status=state(r.title);e.priceLabel='活动费及停车／入园费用请查看官方报名页';
  const row=resource('ebparks-events',calendarUrls.parks,r.title,e,'bay-area');row.sourceRecordId=`${link.href}#${r.start}`;row.redemptionUrl=link.href;return row;
 }));
}
export async function parseNhmEvents(body:string):Promise<Resource[]>{
 const groups=body.split(/<div class="events-main-list-day">/).slice(1);if(!groups.length)throw new Error('NHM daily calendar structure missing');
 const rows:Resource[]=[];let headingMonth='';let year='';
 for(const group of groups){
  const heading=(await select(group,'.bc-f-month-heading'))[0]?.text;
  if(heading){const m=heading.match(/^([A-Za-z]+) (\d{4})$/);if(!m||!months.includes(m[1]))throw new Error('NHM calendar year missing');headingMonth=m[1];year=m[2];}
  const month=(await select(group,'.events-main-list-day__date [data-month]'))[0]?.text;
  const day=(await select(group,'.events-main-list-day__date .bc-f-display'))[0]?.text;
  if(!year||!day||month!==headingMonth)throw new Error('NHM calendar date context missing');const date=dateParts(year,String(months.indexOf(month)+1),day);
  const found=await cards(group,'.bc-c-callout-sm-horz--calendar',{title:{selector:'h3.bc-f-teaser-title'},url:{selector:'.bc-c-callout-sm-horz__block-link',attr:'href'},audience:{selector:'.bc-u-callout-label'},museum:{selector:'.bc-u-tag'},time:{selector:'.bc-time-lower--container li'},notes:{selector:'.bc-f-special-notes-description'}});
  if(!found.length)throw new Error('NHM event cards missing');
  for(const r of found){
   if(clean(r.museum).toLowerCase()!=='nhm')continue;
   const e=baseEvent(date);e.venue='Natural History Museum of Los Angeles County';e.audiences=audience(r.audience??'');e.ageLabel=r.audience||e.ageLabel;
   const hours=range(r.notes,date);[e.startsAt,e.endsAt]=hours[0]?hours:range((r.time??'').split('\n')[0]??'',date);e.timeLabel=[r.time,r.notes].filter(Boolean).join(' · ');e.status=state(r.title);e.priceLabel='入馆及特别展览／活动票价请查看官方详情';
   const row=resource('nhm-events',officialUrl(r.url,calendarUrls.nhm,'/'),r.title,e,'los-angeles');row.conditions+=' '+e.timeLabel;rows.push(row);
  }
 }
 return unique(rows);
}
interface OaklandEvent {id:string;indexStart:string;indexEnd:string;isFull:boolean;registrationClosed?:boolean;definition:{title:string;start:string;end:string;isCancelled:boolean;audienceIds:string[];branchLocationId:string|null;nonBranchLocationId?:string|null;registrationInfo?:{enabledMethods?:string[]}}}
interface OaklandState {events:{eventsSearch:{results:string[];featuredEvent?:string}};entities:{events:Record<string,OaklandEvent>;eventAudiences:Record<string,{name:string}>;locations:Record<string,{name:string;address?:{number?:string;street?:string;city?:string}}>}}
export async function parseOaklandEvents(body:string):Promise<Resource[]>{
 // Parse inert public hydration JSON, never execute site scripts or copy unrelated state.
 const scripts=[...body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>/type=["']application\/json["']/.test(m[1])&&/data-iso-key=["']_0["']/.test(m[1]));
 if(scripts.length!==1)throw new Error('Oakland public calendar JSON missing');
 const data=JSON.parse(scripts[0][2]) as OaklandState;
 const search=data.events?.eventsSearch;const entities=data.entities;if(!Array.isArray(search?.results)||!search.results.length||!entities?.events||!entities.eventAudiences||!entities.locations)throw new Error('Oakland calendar structure changed');
 const ids=[...new Set([...search.results,...(search.featuredEvent?[search.featuredEvent]:[])])];
 return ids.map(id=>{
  if(!/^[a-z0-9]+$/i.test(id))throw new Error('Invalid Oakland event ID');const r=entities.events[id];const d=r?.definition;
  if(!d||typeof d.start!=='string'||typeof d.end!=='string'||typeof d.isCancelled!=='boolean'||typeof r.isFull!=='boolean'||!Array.isArray(d.audienceIds))throw new Error('Oakland event fields missing');
  const date=d.start.slice(0,10);const [y,m,day]=date.split('-');dateParts(y,m,day);const e=baseEvent(date);
  if(d.start.length===10&&d.end.length===10)e.endDate=d.end;
  else {e.startsAt=r.indexStart;e.endsAt=r.indexEnd;if(!Number.isFinite(Date.parse(e.startsAt))||dailyLocalDate(new Date(e.startsAt))!==date)throw new Error('Oakland date conflict');}
  const labels=d.audienceIds.map(a=>{const v=entities.eventAudiences[a]?.name;if(!v)throw new Error('Oakland audience reference missing');return v;});
  e.ageLabel=labels.join(' · ')||e.ageLabel;e.audiences=audience(e.ageLabel);e.timeLabel=d.start.length===10?`${d.start} – ${d.end}`:`${d.start} – ${d.end}`;
  const location=d.branchLocationId?entities.locations[d.branchLocationId]:null;
  if(d.branchLocationId&&!location)throw new Error('Oakland branch reference missing');
  e.venue=location?`Oakland Public Library · ${location.name}${location.address?' · '+[location.address.number,location.address.street,location.address.city].filter(Boolean).join(' '):''}`:'Oakland Public Library · 外场或线上，具体地点请查看官方详情';
  e.status=d.isCancelled?'cancelled':r.isFull?'sold_out':r.registrationClosed?'registration_closed':'scheduled';
  const methods=d.registrationInfo?.enabledMethods;if(methods)e.booking=methods.length?'required':'not_required';
  return resource('oakland-events',`https://oaklandlibrary.bibliocommons.com/v2/events/${id}`,d.title,e,'bay-area');
 });
}
