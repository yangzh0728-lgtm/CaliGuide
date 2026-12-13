import {cards,resource,audience,losAngelesTime,type EventContext} from './events';
import {select,clean} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';
export const scienceNatureUrls={chabot:'https://chabotspace.org/events/',arboretum:'https://arboretum.org/calendar/'};
const compact=(s:string)=>clean(s).replace(/\s+/g,' ').trim();
function date(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new Error('Invalid science/nature event date');return s;}
function official(value:string,host:string,path:string){const u=new URL(value,`https://${host}`);if(u.origin!==`https://${host}`||u.username||u.password||u.port||!u.pathname.startsWith(path))throw new Error('Unexpected science/nature event URL');return u.href;}
function iso(s:string){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00-0[78]:00$/.test(s)||s!==losAngelesTime(date(s.slice(0,10)),s.slice(11,16)))throw new Error('Invalid science/nature event time');return s;}
function clocks(label:string,day:string,endDay=day):[string,string]{
 const m=label.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
 if(!m)throw new Error('Science/nature event time missing');
 const c=(h:string,min:string|undefined,ap:string,d:string)=>{if(+h<1||+h>12||+(min??0)>59)throw new Error('Invalid science/nature event time');return losAngelesTime(d,`${String(+h%12+(ap.toUpperCase()==='PM'?12:0)).padStart(2,'0')}:${min??'00'}`)};
 return [c(m[1],m[2],m[3],day),c(m[4],m[5],m[6],endDay)];
}
const humanDate=(day:string,year=true)=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',day:'numeric',...(year?{year:'numeric' as const}:{})}).format(new Date(`${day}T12:00:00Z`));
function base(day:string,venue:string):DailyEvent{return {date:day,startsAt:null,endsAt:null,timeLabel:'',venue,audiences:['unspecified'],ageLabel:'来源未注明适合年龄',priceKind:'unknown',priceLabel:'活动及入馆费用请查看官方详情',booking:'unknown',status:'scheduled'};}
function age(e:DailyEvent,copy:string){
 const range=copy.match(/(?:ages?\s+|children\s+)(\d{1,2})\s*[-–]\s*(\d{1,2})(?:\s+years? old)?/i);
 const minimum=copy.match(/(?:(?:recommended|intended) for\s+)?(?:ages?\s+)?(\d{1,2})(?:\+|\s+(?:and up|and over))/i);
 const grade=copy.match(/(?:grades?\s+9\s*[-–]\s*12|9th\s*[-–]\s*12th Grade)/i);
 if(range||minimum){const min=+(range?.[1]??minimum![1]);const max=range?+range[2]:Infinity;if(min>max)throw new Error('Reversed event ages');e.ageLabel=(range??minimum)![0];e.audiences=[];if(min<13)e.audiences.push('children');if(min<=17&&max>=13)e.audiences.push('teens');if(max>=18)e.audiences.push('adults');return;}
 if(grade){e.ageLabel=grade[0];e.audiences=['teens'];return;}
 const labels=copy.match(/all ages|family-friendly|for families|for children|for kids|for teens|for adults|for seniors/gi);
 if(labels){e.ageLabel=[...new Set(labels)].join(' · ');e.audiences=/all ages/i.test(e.ageLabel)?['all-ages']:audience(e.ageLabel);}
}
function terms(e:DailyEvent,copy:string,title:string,price:string){
 if(/\b(?:cancelled|canceled)\b/i.test(title)||/(?:this (?:event|program|class)|the event) (?:is|has been) cancel(?:led|ed)/i.test(copy))e.status='cancelled';
 else if(/sold out|fully booked/i.test(title)||/(?:tickets|this event|this class) (?:are|is) sold out|fully booked/i.test(copy))e.status='sold_out';
 else if(/registration (?:is )?closed/i.test(copy))e.status='registration_closed';
 if(/no (?:registration|reservation) (?:is )?required/i.test(copy))e.booking='not_required';
 else if(/(?:pre-?registration|registration|reservation) (?:is )?required|must (?:RSVP|register)/i.test(copy))e.booking='required';
 else if(/Buy Tickets|Register Now|reservations? (?:are )?encouraged|reserve today/i.test(copy))e.booking='recommended';
 if(price){e.priceLabel=compact(price);if(/\$\s*\d/.test(price))e.priceKind=/\bfree\b/i.test(price.replace(/feel free/gi,''))?'mixed':'paid';else if(/free/i.test(price))e.priceKind=/members|admission|purchase|ticket/i.test(price)?'mixed':'free';}
 if(/^Member\b|members only/i.test(title)&&e.priceKind==='free')e.priceKind='mixed';
}
function notes(row:Resource,copy:string){
 const memberRestriction=compact(copy).match(/\b(?:this|the) (?:event|class|program|walk) is (?:open to|for) [^.!?]{0,160}\bmembers only\b/i)?.[0];
 if(memberRestriction){
  row.eligibility+='；'+memberRestriction;
  if(row.event?.priceKind==='free')row.event.priceKind='mixed';
 }
 // Retain brief participation facts, not entire descriptive articles or refund boilerplate.
 const facts=[...new Set(copy.split(/\n|(?<=[.!?])\s+/).map(compact).filter(s=>s.length&&s.length<=600&&!/refund|Your registration confirms|donation to the garden/i.test(s)&&/\b(?:admission|tickets? (?:are |is )?(?:sold separately|include)|\d+-week|parent\/child|older siblings|accompanied|caregiver|guardian|Garden Sustainers|weather permitting|closed December|registration|required|must RSVP)\b/i.test(s)))].slice(0,8);
 row.conditions+='\n'+facts.join('\n');
 if(/\d+-week session/i.test(copy))row.conditions+='\n该课程按多周系列报名；展示价格请按整期核对，不代表单次票价。';
 if(/Garden Sustainers and above/i.test(copy))row.eligibility+='；仅限 Garden Sustainers 及以上会员';
 else if(/^Member\b|members only/i.test(row.title))row.eligibility+='；仅限符合主办方要求的有效会员';
 const siblings=copy.match(/older siblings[^.!?\n]*/i)?.[0];if(siblings)row.eligibility+=`；${siblings}`;
}
function distinct<T extends Record<string,string>>(rows:T[],key:(r:T)=>string){const map=new Map<string,T>();for(const r of rows){const k=key(r);const old=map.get(k);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw new Error('Conflicting duplicate science/nature event');map.set(k,r);}return [...map.values()];}
export async function parseChabotEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Chabot detail context required');
 const found=await cards(body,'article.chabot-event',{title:{selector:'.chabot-event__title'},url:{selector:'.chabot-event__title a',attr:'href'},start:{selector:'.chabot-event__time-hours time:first-child',attr:'datetime'},end:{selector:'.chabot-event__time-hours time:nth-child(2)',attr:'datetime'},price:{selector:'.chabot-event__price'}});
 if(!found.length||found.length>100)throw new Error('Chabot visible calendar structure changed');
 for(const r of found){r.url=official(r.url,'chabotspace.org','/calendar/');iso(r.start);iso(r.end);if(Date.parse(r.end)<=Date.parse(r.start))throw new Error('Chabot reversed time');}
 const listed=distinct(found,r=>r.url+'#'+r.start).filter(r=>Date.parse(r.end)>now.getTime()).slice(0,12);const rows:Resource[]=[];
 for(const r of listed){
  const html=(await context.get(r.url)).body;
  const get=async(s:string)=>compact((await select(html,s)).map(x=>x.text).join('\n'));
  const title=await get('.chabot-single__title'),days=await get('.chabot-single__date'),time=await get('.chabot-single__time'),price=await get('.chabot-single__price'),member=await get('.chabot-single__member');
  const startDay=r.start.slice(0,10),endDay=r.end.slice(0,10),expected=humanDate(startDay)+(startDay===endDay?'':`—${humanDate(endDay)}`);
  if(title!==r.title||days!==expected||price!==r.price)throw new Error('Chabot list/detail title, date or price conflict');
  const [start,end]=clocks(time,startDay,endDay);if(start!==r.start||end!==r.end)throw new Error('Chabot list/detail time conflict');
  if(!/Oakland,?\s+CA\s+94619/i.test((await select(html,'footer')).map(x=>x.text).join(' ')))throw new Error('Chabot venue requires review');
  const copy=(await select(html,'.chabot-single__content')).map(x=>x.text).join('\n');if(!copy)throw new Error('Chabot event details missing');
  if(/Location:\s*(?!Studio\b|Observatory\b|Observation Deck\b|Chabot\b)[A-Z]/i.test(copy))throw new Error('Chabot event venue requires review');
  const e=base(startDay,'Chabot Space & Science Center · 10000 Skyline Blvd, Oakland, CA 94619');e.startsAt=start;e.endsAt=end;e.timeLabel=time;e.endDate=endDay;
  age(e,copy+' '+(/\d\+|Grade/i.test(price)?price:''));terms(e,copy+' '+await get('.chabot-single__tickets, .chabot-single__ticket'),title,[price,member].filter(Boolean).join('；'));
  const row=resource('chabot-events',r.url,title,e,'bay-area');row.sourceRecordId=`${r.url}#${start}`;notes(row,copy);row.conditions+='\n天气、入场范围、工作坊另收费及会员优惠请查看原始活动页；未检查购票账户或余票。';rows.push(row);
 }
 return rows;
}
// Carry the actual calendar cell date to each child card without executing page scripts.
async function arboretumCards(body:string){
 type El={getAttribute(k:string):string|null;setAttribute(k:string,v:string):void;onEndTag(cb:()=>void):void};
 type RW={on(s:string,h:{element:(e:El)=>void}):RW;transform(r:Response):Response};
 const R=(globalThis as unknown as {HTMLRewriter:new()=>RW}).HTMLRewriter;let day='';
 const html=await new R().on('table.calendar td.day',{element(e){day=e.getAttribute('rel')??'';e.onEndTag(()=>{day=''});}}).on('table.calendar .event',{element(e){e.setAttribute('data-date',day);}}).transform(new Response(body)).text();
 const found=await cards(html,'table.calendar .event',{title:{selector:'h3'},url:{selector:'h3 a',attr:'href'},time:{selector:'.time'}});
 if(found.length>250)throw new Error('Arboretum calendar structure changed');
 for(const r of found){r.url=official(r.url,'arboretum.org','/events/');const d=date(r['data-date']);if(!new URL(r.url).pathname.endsWith('/'+d))throw new Error('Arboretum URL/cell date conflict');}
 return distinct(found,r=>r.url+'#'+r.time);
}
export async function parseArboretumEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Arboretum detail context required');
 const found=await arboretumCards(body),today=dailyLocalDate(now);
 if(!found.length)throw new Error('Arboretum calendar structure changed');
 const upcoming=found.filter(r=>r['data-date']>=today);
 if(upcoming.length<12){
  const links=await select(body,'a.cal-nav.cal-right');
  if(links.length){
   const [year,month]=today.split('-').map(Number);
   const next=new Date(Date.UTC(year,month,1));
   const url=official(links[0].attrs.href??'','arboretum.org','/calendar/');
   const target=new URL(url),monthPath=target.pathname.match(/^\/calendar\/(\d{4})\/(\d{1,2})\/?$/);
   if(links.length!==1||!monthPath||+monthPath[1]!==next.getUTCFullYear()||+monthPath[2]!==next.getUTCMonth()+1||target.search||target.hash)throw new Error('Unexpected Arboretum next month link');
   const more=await arboretumCards((await context.get(url)).body);
   if(!more.length||more.some(r=>!r['data-date'].startsWith(next.toISOString().slice(0,7))))throw new Error('Arboretum next month dates missing or inconsistent');
   upcoming.push(...more);
  }
 }
 const listed=distinct(upcoming,r=>r.url+'#'+r.time).slice(0,12),rows:Resource[]=[];
 for(const r of listed){
  const day=r['data-date'],[start,end]=clocks(r.time,day);const html=(await context.get(r.url)).body;
  const title=compact((await select(html,'#event-main-mobile-container h1')).map(x=>x.text).join(' '));const heading=compact((await select(html,'p.date')).map(x=>x.text).join(' '));
  if(title.replace(/[‘’]/g,"'")!==r.title.replace(/[‘’]/g,"'")||!heading.includes(humanDate(day,false)+';'))throw new Error('Arboretum list/detail title or date conflict');
  const [ds,de]=clocks(heading,day);if(ds!==start||de!==end)throw new Error('Arboretum list/detail time conflict');
  const weekday=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long'}).format(new Date(day+'T12:00:00Z'));if(!heading.startsWith(weekday+','))throw new Error('Arboretum weekday conflict');
  if(Date.parse(end)<=Date.parse(start)){
   console.warn(`Skipping Arboretum session with non-increasing official times: ${r.url} (${r.time})`);
   continue;
  }
  const content=(await select(html,'#event-detail-column')).map(x=>x.text).join('\n');if(!content)throw new Error('Arboretum event details missing');
  // A venue chosen later between Zoom and the garden cannot be presented as confirmed nearby.
  if(/\bZoom\b|online-only|virtual event/i.test(content))continue;
  if(/Location:\s*(?!Celebration Garden\b|Main Entrance\b|Arboretum\b|Los Angeles County Arboretum\b)[A-Z]/i.test(content))throw new Error('Arboretum event venue requires review');
  const items=await cards(html,'#event-info-column .event-info-item',{label:{selector:'h3'},text:{selector:'p'}});const cost=items.filter(i=>/^(Cost|Tickets)$/i.test(i.label)).map(i=>i.text).join('\n');
  const info=content+'\n'+items.filter(i=>/^(Cost|Tickets|More Information)$/i.test(i.label)).map(i=>i.text).join('\n');
  const e=base(day,'Los Angeles County Arboretum & Botanic Garden · 301 N Baldwin Ave, Arcadia');e.startsAt=start;e.endsAt=end;e.timeLabel=r.time.replace(/:$/,'');age(e,content);terms(e,info,title,cost);
  const row=resource('arboretum-events',r.url,title,e,'los-angeles');row.sourceRecordId=`${r.url}#${start}`;notes(row,info);row.conditions+='\n入园、课程材料、系列课报名及具体集合地点以主办方详情为准；未检查报名账户或余位。';rows.push(row);
 }
 return rows;
}
