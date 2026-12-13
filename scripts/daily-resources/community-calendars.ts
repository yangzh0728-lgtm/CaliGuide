import type {Resource} from './model';
import {audience,losAngelesTime,resource,type EventContext} from './events';
import {plainText,clean} from './html';
import type {DailyEvent} from '../../src/lib/dailyResources';
export const communityUrls={laCounty:'https://visit.lacountylibrary.org/events',presidio:'https://presidio.gov/explore/events'};
// External JSON is validated at each field boundary; never execute its scripts.
type Json=Record<string,any>;
function date(value:string):string {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Community event date invalid');return value;
}
function localStamp(value:string):string {
 const m=typeof value==='string'&&value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2}):00$/);
 if(!m||+m[2]>23||+m[3]>59)throw new Error('Community event local time invalid');return losAngelesTime(date(m[1]),`${m[2]}:${m[3]}`);
}
function official(value:string,base:string,path:RegExp):string {
 const u=new URL(value,base);if(u.origin!==new URL(base).origin||u.username||u.password||u.port||!path.test(u.pathname)||u.hash||u.search)throw new Error('Unexpected community event URL');return u.href;
}
function booking(text:string):DailyEvent['booking'] {
 text=text.replace(/\s+/g,' ');
 if(/no (?:reservation or )?registration (?:is |are )?required|no reservations? (?:is |are )?required/i.test(text))return 'not_required';
 if(/(?:registration|reservation|RSVP) (?:is |are )?required|must register/i.test(text))return 'required';
 return 'unknown';
}
function status(text:string):DailyEvent['status'] {
 return /^(?:cancelled|canceled)\b|\b(?:event|program) (?:is|has been) cancel[le]+d/i.test(text)?'cancelled':/\bsold out\b|\b(?:event|program) is full\b/i.test(text)?'sold_out':/registration (?:is |has )?closed/i.test(text)?'registration_closed':'scheduled';
}
function price(e:DailyEvent,label:string) {
 e.priceLabel=label||'来源未注明活动费用，请查看官方详情';
 e.priceKind=/^free[.!]?$/i.test(label.trim())?'free':/\$\s*\d/.test(label)?(/free|member/i.test(label)?'mixed':'paid'):'unknown';
}
function base(day:string,venue:string):DailyEvent {
 return {date:date(day),startsAt:null,endsAt:null,timeLabel:'请查看官方时间',audiences:['unspecified'],ageLabel:'来源未注明适合年龄',venue,priceKind:'unknown',priceLabel:'来源未注明活动费用',booking:'unknown',status:'scheduled'};
}
function terms(text:string):string {
 return text.split('\n').filter(p=>/age|adult|child|parent|caregiver|guardian|consent|agreement|register|registration|reserv|RSVP|limit|bring|fee|cost|free|paid|parking|weather|rain|cancel|location|waitlist|ticket|accessib|sign|group|minute/i.test(p)).join('\n');
}
function numeric(value:unknown):number|null {return typeof value==='number'&&Number.isFinite(value)?value:typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value)?Number(value):null;}
export async function parseLaCountyData(body:string,now=new Date()):Promise<Resource[]> {
 const data:Json[]=JSON.parse(body);if(!Array.isArray(data)||data.length>1500)throw new Error('LA County public calendar structure or bound changed');
 const rows:Resource[]=[];
 for(const r of data){
  if(!r||typeof r!=='object')throw new Error('LA County event malformed');
  // The official frontend shows these as old rescheduled entries; do not publish the old slot.
  if(String(r.private_event)!=='0'||r.event_type!=='INPERSON'||['2','3'].includes(String(r.changed)))continue;
  if(r.venue_type==='external')continue; // External addresses require separate regional validation.
  if(!/^\d+$/.test(String(r.id))||!r.title||!r.library||!Array.isArray(r.agesArray))throw new Error('LA County event identity missing');
  const url=official(r.url,communityUrls.laCounty,/^\/event\/\d+$/);if(!url.endsWith('/'+r.id))throw new Error('LA County event ID conflict');
  const start=localStamp(r.event_start),end=localStamp(r.event_end);
  if(Date.parse(end)<=Date.parse(start))throw new Error('LA County reversed times');
  const description=plainText(r.description??''),details=plainText(r.long_description??'');
  const text=description+'\n'+details;
  if(/virtual program/i.test(r.library)||/\bvirtual\b/i.test(r.title)||/\b(?:join us|meet|meeting) on zoom\b/i.test(description))continue;
  const e=base(start.slice(0,10),`LA County Library · ${clean(r.library)}${r.venues?' · '+clean(r.venues):''}`);
  e.startsAt=start;e.endsAt=end;e.endDate=end.slice(0,10);e.timeLabel=`${e.date} ${r.time_string||start.slice(11,16)+' – '+end.slice(11,16)} (America/Los_Angeles)`;
  const ageTerms=description.match(/(?:for (?:children|babies|ages)|ages?)\s+[^.!\n]+/i)?.[0];
  e.ageLabel=[...r.agesArray,ageTerms].filter(Boolean).join(' · ');e.audiences=audience(r.agesArray.join(' '));
  // Numeric eligibility in the event's own description overrides a broad calendar tag.
  const ages=description.match(/(?:ages?|children)\s+(\d+)\s*[-–]\s*(\d+)\b\s*(months?|years?)?/i);
  const minAge=description.match(/(?:ages?\s+)?(\d+)\s*(months?|years?)?\s*(?:and (?:older|up)|\+)/i);
  if(ages){const unit=/month/i.test(ages[3]??'')?12:1;const lo=+ages[1]/unit,hi=+ages[2]/unit;if(lo>hi)throw new Error('LA County reversed age range');e.audiences=[];if(lo<13)e.audiences.push('children');if(lo<=17&&hi>=13)e.audiences.push('teens');if(hi>=18)e.audiences.push('adults');}
  else if(minAge&&e.audiences.includes('all-ages')){const lo=/month/i.test(minAge[2]??'')?+minAge[1]/12:+minAge[1];e.audiences=lo>=18?['adults','seniors']:lo>=13?['teens','adults','seniors']:['children','teens','adults','seniors'];}
  e.booking=booking(text);if(e.booking==='unknown'&&String(r.allow_reg)==='1')e.booking='recommended';
  e.status=String(r.changed)==='1'?'cancelled':status(r.title+'\n'+text);
  if(String(r.allow_reg)==='1'&&String(r.third_party_reg)==='0'&&e.status==='scheduled'){
   if(r.close_registration&&Date.parse(localStamp(r.close_registration))<=now.getTime())e.status='registration_closed';
   const cap=numeric(r.max_attendee),used=numeric(r.total_registrants);
   if(cap!==null&&cap>0&&used!==null&&used>=cap)e.status='sold_out';
   if(r.ticketInfo){const info=r.ticketInfo;const available=info.typeId===-1?numeric(info.available):Array.isArray(info.ticketData)?info.ticketData.reduce((n:number,t:Json)=>n+(numeric(t.available)??0),0):null;if(available!==null&&available<=0)e.status='sold_out';}
  }
  if(String(r.enable_billing)==='1'&&Number(r.registration_cost)>0)price(e,`$${r.registration_cost} registration; additional charges require confirmation`);
  else if(/\bfree (?:event|program|admission|class|workshop)\b|\b(?:event|program|admission) is free\b/i.test(description))price(e,'Free');
  const row=resource('lacounty-events',url,clean(r.title),e,'los-angeles');row.sourceRecordId=`${r.id}#${start}`;
  row.conditions+='\n'+description+'\n'+terms(details);
  if(String(r.allow_reg)==='1')row.conditions+='\n请在官方页面确认报名及余位；候补名单不代表仍有名额。';
  if(String(r.staff_only_registration)==='1')row.conditions+='\nPlease contact the library to register for this event.';
  rows.push(row);
 }
 return rows;
}
export async function parseLaCountyEvents(body:string,context?:EventContext):Promise<Resource[]> {
 if(!context||!body.includes("client: 'lacountylibrary'")||!body.includes("timezone:'America/Los_Angeles'"))throw new Error('LA County calendar configuration changed');
 const day=body.match(/gridDate:\s*'(\d{4}-\d{2}-\d{2})'/)?.[1];if(!day)throw new Error('LA County calendar anchor missing');date(day);
 // Public GET endpoint and request shape are linked by /js/am-events-listings.js.
 const req={date:day,days:7,locations:[],ages:[],types:[],search:'',private:false};
 const url=new URL('/eeventcaldata',communityUrls.laCounty);url.searchParams.set('event_type','0');url.searchParams.set('req',JSON.stringify(req));
 return parseLaCountyData((await context.get(url.href)).body);
}
function page(body:string):Json {
 const raw=body.match(/<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
 if(!raw)throw new Error('Presidio public page data missing');const p=JSON.parse(raw)?.props?.pageProps?.pageData;if(!p||!p.block)throw new Error('Presidio page structure changed');return p;
}
function blocks(p:Json):Json[]{return Array.isArray(p.block)?p.block:Object.values(p.block);}
function time12(value:string):string {
 const m=value.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);if(!m||+m[1]<1||+m[1]>12||+m[2]>59)throw new Error('Presidio time invalid');return `${String(+m[1]%12+(m[3].toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${m[2]}:00`;
}
const presidioPath=/^\/explore\/events\/[a-z0-9-]+(?:\/\d{4}-\d{2}-\d{2}(?:\/[1-9]\d*)?)?\/?$/;
export async function parsePresidioDetail(body:string,url:string):Promise<Resource[]> {
 official(url,communityUrls.presidio,presidioPath);
 const p=page(body),t=p.tribe_events,s=p.schema?.event?.eventSchedule;
 if(!t?.heading||!s||official(p.url,communityUrls.presidio,presidioPath)!==url||p.schema.event.name!==t.heading)throw new Error('Presidio detail identity conflict');
 const day=date(s.startDate),endDay=date(s.endDate),urlDay=new URL(url).pathname.match(/\/(\d{4}-\d{2}-\d{2})(?:\/[1-9]\d*)?\/?$/)?.[1];
 if(urlDay&&urlDay!==day)throw new Error('Presidio occurrence date conflict');
 const start=localStamp(day+' '+s.startTime),end=localStamp(endDay+' '+s.endTime);
 if(Date.parse(end)<=Date.parse(start)||time12(t.event_start_time)!==s.startTime||time12(t.event_end_time)!==s.endTime)throw new Error('Presidio detail time conflict');
 const descriptions=blocks(p).filter(b=>b.acf_fc_layout==='long_description').map(b=>b.data.long_description.long_desc??'');
 const description=descriptions.map(plainText).join('\n');
 const parking=blocks(p).filter(b=>b.acf_fc_layout==='shuttle_routes_maps').flatMap(b=>b.data.shuttle_routes_maps.content_block??[]).filter(b=>b.content_block_heading==='Parking').map(b=>plainText(b.content_block_body??'')).join('\n');
 const e=base(day,`Presidio, San Francisco · ${plainText(t.event_location??'')||'具体集合地点请查看主办方说明'}`);
 e.startsAt=start;e.endsAt=end;e.endDate=endDay;e.timeLabel=`${day} ${t.event_start_time} – ${t.event_end_time} (America/Los_Angeles)`;
 const volunteerAge=description.match(/^All ages are welcome at this volunteer program[!.]/im)?.[0];
 e.ageLabel=plainText(t.event_age_guidance??'')||volunteerAge||'来源未注明适合年龄';e.audiences=/all ages/i.test(e.ageLabel)?['all-ages']:audience(e.ageLabel);
 // Never interpret "all experience levels" as all ages.
 const publicAdmission=/^This event is free and open to the public(?:, but registration is required)?[.!]/im.test(description);
 price(e,plainText(t.event_price??'')||(publicAdmission?'Free':''));
 e.booking=booking(description);if(e.booking==='unknown'&&/register|tickets/i.test(t.register_cta_title??''))e.booking='recommended';e.status=status(t.heading+'\n'+description);
 let sessions=[e];
 if(p.same_day_recurring){
  const repeat=p.same_day_recurring,duration=description.match(/\b(\d+)-minute (?:talk|program|tour)/i);
  if(!Array.isArray(repeat)||!repeat.length||repeat.length>12||!duration)throw new Error('Presidio multiple-session duration requires review');
  sessions=repeat.map((r:Json)=>{const at=localStamp(day+' '+time12(r.time)),finish=new Date(Date.parse(at)+Number(duration[1])*60000);if(finish.getTime()>Date.parse(end)||Date.parse(at)<Date.parse(start))throw new Error('Presidio session outside listed range');
   const endsAt=losAngelesTime(day,new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',hour:'2-digit',minute:'2-digit',hour12:false}).format(finish));
   return {...e,startsAt:at,endsAt,timeLabel:`${day} ${r.time} · ${duration[1]} minutes (America/Los_Angeles)`};});
 }
 return sessions.map(event=>{const row=resource('presidio-events',url,clean(t.heading),event,'bay-area');row.sourceRecordId=`${url}#${event.startsAt}`;
  row.conditions+='\n'+terms(description)+'\n'+parking;
  const supplies=[...descriptions.join('\n').matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m=>plainText(m[1]));
  if(supplies.length)row.conditions+='\n'+[...new Set(supplies)].join('\n');
  // Reviewed mismatch: November occurrences still reuse the October Fleet Week cleanup copy.
  // Keep the dated archive but withhold publication until the organizer confirms the occurrence.
  if(new URL(url).pathname.includes('/litter-pickup-on-the-presidio-tunnel-tops/')&&/Fleet Week/i.test(description)){row.warnings.push('conflicting_event_details');row.conditions+='\n场次日期与沿用的 Fleet Week 说明需主办方确认，暂不公开。';}
  for(const h of descriptions.join('\n').matchAll(/href="([^"]+)"/g))if(/presidio\.gov\/support\/volunteer\//.test(h[1]))row.conditions+='\nVolunteer agreement and group requirements: '+h[1];
  return row;});
}
function eventCards(p:Json,featured:boolean):Json[] {
 const out:Json[]=[];
 for(const b of blocks(p)){
  if(featured&&b.acf_fc_layout==='featured_cards'&&b.data?.featured_cards?.select_content_type==='tribe_events')out.push(...(b.data.featured_cards.select_card??[]));
  // The event page's public "More Events like This" cards carry dated occurrences.
  if(!featured&&Array.isArray(b.data?.card_carousel?.select_card_tags))out.push(...b.data.card_carousel.select_card_tags);
 }
 return out;
}
export async function parsePresidioEvents(body:string,context?:EventContext):Promise<Resource[]> {
 if(!context)throw new Error('Presidio detail context required');
 const featured=eventCards(page(body),true);if(!featured.length||featured.length>12)throw new Error('Presidio featured calendar structure changed');
 const queue:Json[]=[],seen=new Set<string>(),seenSeries=new Set<string>();
 function enqueue(cards:Json[]){
  for(const c of cards){
   const url=official(c.card_url,communityUrls.presidio,presidioPath);localStamp(c.cal_event_start_date);
   // Page generation has second precision; event slots remain minute precision.
   if(typeof c.current_wp_time!=='string'||!/:([0-5]\d)$/.test(c.current_wp_time))throw new Error('Presidio calendar clock invalid');
   localStamp(c.current_wp_time.slice(0,-2)+'00');
   if(c.cal_event_start_date.slice(0,10)<c.current_wp_time.slice(0,10)||seen.has(url))continue;
   const series=clean(c.Heading);if(seenSeries.has(series))continue;seen.add(url);seenSeries.add(series);queue.push({...c,url});
  }
 }
 enqueue(featured);const seedCount=queue.length;const rows:Resource[]=[];
 for(let i=0;i<queue.length&&i<12;i++){
  const c=queue[i],html=(await context.get(c.url)).body,parsed=await parsePresidioDetail(html,c.url);
  if(parsed[0].title!==clean(c.Heading)||parsed[0].event?.startsAt!==localStamp(c.cal_event_start_date))throw new Error('Presidio calendar/detail date or title conflict');
  rows.push(...parsed);if(i<seedCount)enqueue(eventCards(page(html),false));
 }
 return rows;
}
