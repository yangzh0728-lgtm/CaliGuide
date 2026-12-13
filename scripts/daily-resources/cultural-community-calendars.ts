import {cards,resource,audience,losAngelesTime,type EventContext} from './events';
import {select,clean} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';

export const culturalUrls={skirball:'https://www.skirball.org/calendar',curiodyssey:'https://curiodyssey.org/events/list/'};
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const compact=(s:string)=>clean(s).replace(/\s+/g,' ').trim();
const texts=async(h:string,s:string)=>(await select(h,s)).map(r=>r.text);
const text=async(h:string,s:string)=>compact((await texts(h,s)).join(' '));
function date(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Invalid cultural calendar date');return value;}
function official(value:string,host:string,path:RegExp){const u=new URL(value,`https://${host}`);if(u.origin!==`https://${host}`||u.username||u.password||u.port||u.search||u.hash||!path.test(u.pathname))throw new Error('Unexpected cultural calendar URL');return u.href;}
function clock(value:string){const m=value.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);if(!m||+m[1]<1||+m[1]>12||+(m[2]??0)>59)throw new Error('Invalid cultural calendar time');return `${String(+m[1]%12+(m[3].toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${m[2]??'00'}`;}
function spans(label:string,day:string):Array<[string|null,string|null]>{
 const matches=[...label.matchAll(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*[–—-]\s*(\d{1,2}(?::\d{2})?\s*(am|pm))\b|\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/gi)];
 if(!matches.length)return [[null,null]];
 return matches.map(m=>{const start=losAngelesTime(day,clock(m[4]??(m[1]+(/am|pm/i.test(m[1])?'':' '+m[3])))),end=m[4]?null:losAngelesTime(day,clock(m[2]));if(end&&end<=start)throw new Error('Reversed cultural event time');return [start,end];});
}
function base(day:string,venue:string):DailyEvent{return {date:day,startsAt:null,endsAt:null,timeLabel:'来源未注明具体时段',venue,audiences:['unspecified'],ageLabel:'来源未注明适合年龄',priceKind:'unknown',priceLabel:'来源未注明活动费用',booking:'unknown',status:'scheduled'};}
function terms(e:DailyEvent,title:string,copy:string,price:string,ageCopy:string,tags=''){
 // Age labels come from event copy, not admission ages, guardian minimums or sponsor biographies.
 if(/\ball[- ]ages\b/i.test(ageCopy)){e.audiences=['all-ages'];e.ageLabel='All ages';}
 else {const labels=ageCopy.match(/\b(?:families|family|toddlers|babies|kids|children|teens|adults|seniors)\b/gi)?.join(' · ')||tags;e.audiences=audience(labels);if(e.audiences[0]!=='unspecified')e.ageLabel=labels;}
 const range=ageCopy.match(/\bages?\s+(\d{1,2})\s*[-–]\s*(\d{1,2})\b/i);
 if(range){const min=+range[1],max=+range[2];if(min>max)throw new Error('Invalid cultural event age range');e.ageLabel=range[0];e.audiences=[];if(min<13)e.audiences.push('children');if(min<=17&&max>=13)e.audiences.push('teens');if(max>=18)e.audiences.push('adults');}
 const current=title+'\n'+copy;
 if(/\bcancel(?:led|ed)\b/i.test(title)||/\b(?:this |the )?(?:event|program|class) (?:is |has been )cancel(?:led|ed)\b/i.test(copy))e.status='cancelled';
 else if(/sold out|fully booked/i.test(title)||/\b(?:this |the )?(?:event|program|class|tickets|registration) (?:is |are )?(?:currently )?(?:sold out|full\b|fully booked|at capacity)/i.test(copy))e.status='sold_out';
 else if(/\bregistration (?:is )?closed\b/i.test(copy))e.status='registration_closed';
 const positive=copy.replace(/\bno (?:pre)?registration (?:is )?required\b|\b(?:pre)?registration (?:is )?not required\b/gi,'');
 if(/\b(?:pre)?registration (?:is )?required|\bRSVP (?:is )?required|\breservations? (?:are )?required|\bmust (?:register|RSVP)/i.test(positive))e.booking='required';
 else if(/reservations? recommended|BUY\/RESERVE NOW|register now/i.test(copy))e.booking='recommended';
 else if(/walk-ups welcome|first come, first served|no (?:pre)?registration (?:is )?required|(?:pre)?registration (?:is )?not required/i.test(copy))e.booking='not_required';
 const member=/members?[- ]only|only (?:for|to) members|free (?:for|to|with) (?:\w+ )?members/i.test(current+' '+price);
 e.priceLabel=price||e.priceLabel;
 if(member)e.priceKind='mixed';
 else if(/included with (?:general )?admission|included with admission to|free with (?:the price of )?admission/i.test(price))e.priceKind='paid';
 else if(/^free\b/i.test(price))e.priceKind='free';
 else if(/\$\s*\d/.test(price))e.priceKind=/\bfree\b/i.test(price)?'mixed':'paid';
}

function skirballDay(label:string,anchor:string){
 const m=label.match(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})$/);if(!m)throw new Error('Skirball day heading changed');
 const month=String(months.indexOf(m[2])+1).padStart(2,'0'),d=m[3].padStart(2,'0');let year=+anchor.slice(0,4),result=date(`${year}-${month}-${d}`);if(result>anchor)result=date(`${--year}-${month}-${d}`);
 if(Date.parse(anchor)-Date.parse(result)>31*86400000||weekdays[new Date(result+'T12:00:00Z').getUTCDay()]!==m[1])throw new Error('Skirball year or weekday conflict');return result;
}
function occurrenceLabel(value:string,day:string){
 const weekday=weekdays[new Date(day+'T12:00:00Z').getUTCDay()];
 const range=value.match(/\b([A-Z][a-z]+)\s+(\d{1,2})(?:,\s*(20\d{2}))?\s*[–—-]\s*(?:([A-Z][a-z]+)\s+)?(\d{1,2}),\s*(20\d{2})\b/);
 if(range){
  const startMonth=months.indexOf(range[1].slice(0,3))+1,endMonth=range[4]?months.indexOf(range[4].slice(0,3))+1:startMonth;
  if(!startMonth||!endMonth)throw new Error('Skirball course month invalid');
  const startYear=range[3]?+range[3]:+range[6]-(startMonth>endMonth?1:0);
  const first=date(`${startYear}-${String(startMonth).padStart(2,'0')}-${range[2].padStart(2,'0')}`),last=date(`${range[6]}-${String(endMonth).padStart(2,'0')}-${range[5].padStart(2,'0')}`);
  if(day<first||day>last)throw new Error('Skirball explicit course range conflict');
 }else{
  const explicit=[...value.matchAll(/\b([A-Z][a-z]+)\s+(\d{1,2}),\s*(20\d{2})\b/g)].filter(m=>months.includes(m[1].slice(0,3)));
  const explicitDays=explicit.map(m=>date(`${m[3]}-${String(months.indexOf(m[1].slice(0,3))+1).padStart(2,'0')}-${m[2].padStart(2,'0')}`));
  if(explicitDays.length&&!explicitDays.includes(day))throw new Error('Skirball explicit year/date conflict');
 }

 const lines=value.split('\n').map(compact).filter(Boolean);
 // Break weekday/time clauses only, not "Tuesdays and Thursdays" day lists.
 const pieces=lines.flatMap(l=>l.replace(/(\b(?:am|pm))\s+and (?=(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)s?,\s*\d)/gi,'$1\n').split('\n'));
 const matching=pieces.filter(s=>new RegExp(`\\b${weekday}s?\\b`).test(s));
 if(!matching.length)throw new Error('Skirball detail weekday does not match listed day');
 const dated=matching.filter(s=>/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d/.test(s)&&!new RegExp(`^${weekday}s\\b`).test(s));
 if(dated.length){const month=months[+day.slice(5,7)-1];const match=dated.find(s=>new RegExp(`\\b${month}[a-z]* ${+day.slice(8)}(?:\\D|$)`).test(s));if(!match)throw new Error('Skirball explicit date conflict');return match;}
 return matching.join('\n');
}
export async function parseSkirballEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Skirball detail context required');
 const next=(await select(body,'a[rel="next"]')).map(r=>r.attrs.href);if(next.length!==1||!next[0])throw new Error('Skirball dated calendar anchor missing');
 const anchor=date(new URL(official(next[0],'www.skirball.org',/^\/calendar\/\d{4}-\d{2}-\d{2}$/)).pathname.slice(-10));
 const groups=body.split(/<div\s+class="skirball-calendar--results"\s*>/).slice(1);if(!groups.length||groups.length>32)throw new Error('Skirball calendar groups changed');
 const cache=new Map<string,string>(),rows:Resource[]=[],seen=new Set<string>();let last='';
 for(const group of groups){
  const day=skirballDay(await text(group,'header h3'),anchor);if(day<=last)throw new Error('Skirball calendar dates out of order');last=day;
  const found=await cards(group.replace(/<br\s*\/?\s*>/gi,'\n'),'ol.rows > li.row',{title:{selector:'.content h4'},url:{selector:'.content h4 a',attr:'href'},when:{selector:'.content .dates'},tags:{selector:'.tags'}});
  if((await select(group,'.is-closed')).length){if(found.length)throw new Error('Skirball closed-day conflict');continue;}
  if(day<dailyLocalDate(now))continue;
  for(const r of found){
   const url=official(r.url,'www.skirball.org',/^\/programs\/[a-z0-9-]+$/);if(!cache.has(url)){if(cache.size>=12)continue;cache.set(url,(await context.get(url)).body);}
   const html=cache.get(url)!,title=await text(html,'h1.page-title');const detailDates=await texts(html,'article.view-mode--full .date-time p');
   if(title!==r.title||!detailDates.length||!compact(detailDates.join(' ')).startsWith(compact(r.when)))throw new Error('Skirball list/detail title or schedule conflict');
   const copy=await text(html,'article.view-mode--full .field-body'),paragraphs=await texts(html,'article.view-mode--full .admission p, article.view-mode--full .admission li'),price=paragraphs.join('\n');
   if(!paragraphs.length||!/2701 N\. Sepulveda Blvd\.?[\s·,]*Los Angeles, CA 90049/.test(await text(html,'footer')))throw new Error('Skirball admission or venue missing');
   if(/\b(?:online|zoom|offsite|off-site|virtual)\b/i.test(r.when+' '+copy))continue;
   // A term heading alone cannot identify which in-person or online group a listing represents.
   const termOnly=/^[A-Z][a-z]+ 20\d{2}\s*[–—-]\s*[A-Z][a-z]+ 20\d{2}$/.test(compact(r.when));
   if(termOnly && /\bIN PERSON\b/i.test(detailDates.join(' ')) && /\bONLINE\b/i.test(detailDates.join(' ')))continue;
   // Attendance in an already-running course needs confirmation; never imply buying one listed session.
   const course=/\d+ sessions/i.test(price),label=occurrenceLabel(r.when,day);
   for(const [start,end] of spans(label,day)){
    if(end&&Date.parse(end)<=now.getTime())continue;
    const e=base(day,'Skirball Cultural Center · 2701 N. Sepulveda Blvd., Los Angeles, CA 90049');e.startsAt=start;e.endsAt=end;e.timeLabel=label;
    terms(e,title,copy+'\n'+price,price,copy,r.tags);if(course){e.priceLabel+='\n费用为整期课程；此条仅展示日历上的一次课，加入已开课课程须向主办方确认。';e.booking='required';}
    const row=resource('skirball-events',url,title,e,'los-angeles');row.sourceRecordId=`${url}#${start??day}`;
    if(seen.has(row.sourceRecordId))throw new Error('Duplicate Skirball occurrence');seen.add(row.sourceRecordId);
    const bodyRestrictions=copy.split(/(?<=[.!?])\s+/).filter(s=>/members?[- ]only|only (?:for|to) members|registration|reservations?|accompanied|cancel(?:led|ed)/i.test(s)).join(' ');
    row.conditions+='\n'+[price,bodyRestrictions].filter(Boolean).join('\n')+(course?'\n'+e.priceLabel.split('\n').at(-1):'');
    if(/members?[- ]only|only (?:for|to) members/i.test(copy))row.eligibility+=' · '+bodyRestrictions;
    const guardian=paragraphs.find(p=>/children must be accompanied/i.test(p));if(guardian)row.eligibility+=' · '+guardian;
    rows.push(row);
   }
  }
 }
 if(last!==anchor)throw new Error('Skirball pagination anchor does not match last displayed day');return rows;
}

async function structuredEvent(html:string,url:string){
 const roots=(await texts(html,'script[type="application/ld+json"]')).flatMap(s=>{const j=JSON.parse(s);return Array.isArray(j)?j:Array.isArray(j['@graph'])?j['@graph']:[j];});
 const events=roots.filter(j=>j['@type']==='Event'&&j.url===url);if(events.length!==1)throw new Error('CuriOdyssey structured event identity missing');return events[0];
}
function writtenDay(label:string,expected:string){const m=label.match(/\b([A-Z][a-z]+)\s+(\d{1,2})(?:,\s*(20\d{2}))?/);if(!m||months.indexOf(m[1].slice(0,3))+1!==+expected.slice(5,7)||+m[2]!==+expected.slice(8)||m[3]&&m[3]!==expected.slice(0,4))throw new Error('CuriOdyssey visible date conflict');}
export async function parseCuriodysseyEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('CuriOdyssey detail context required');
 const found=await cards(body,'article.tribe-events-calendar-list__event',{title:{selector:'.tribe-events-calendar-list__event-title-link'},url:{selector:'.tribe-events-calendar-list__event-title-link',attr:'href'},day:{selector:'time.tribe-events-calendar-list__event-datetime',attr:'datetime'},start:{selector:'.tribe-event-date-start'},end:{selector:'.tribe-event-time'},endDate:{selector:'.tribe-event-date-end'},price:{selector:'.tribe-events-c-small-cta__price'}});
 if(!found.length||found.length>30)throw new Error('CuriOdyssey visible calendar structure changed');
 const rows:Resource[]=[],seen=new Set<string>(),programs=new Map<string,string>();let fetched=0;
 for(const r of found){
  // The U.S. Holidays series lists museum opening hours alongside programs.
  if(r.title==='Open Martin Luther King, Jr. Day')continue;
  if(/\bclosed\b|\bclosure\b|\b(?:general admission|winter|summer|opening) hours\b/i.test(r.title))continue;
  const url=official(r.url,'curiodyssey.org',/^\/event\/[a-z0-9-]+\/(?:\d{4}-\d{2}-\d{2}\/)?$/),day=date(r.day);if(day<dailyLocalDate(now)||fetched>=12)continue;
  if(seen.has(url))throw new Error('Duplicate CuriOdyssey event');seen.add(url);fetched++;
  writtenDay(r.start,day);if(r.endDate)throw new Error('CuriOdyssey multi-day event requires review');
  const startClock=r.start.match(/\d{1,2}(?::\d{2})?\s*(?:AM|PM)/i)?.[0];if(!startClock||!r.end)throw new Error('CuriOdyssey explicit times missing');
  const start=losAngelesTime(day,clock(startClock)),end=losAngelesTime(day,clock(r.end));if(end<=start)throw new Error('CuriOdyssey invalid time range');
  const html=(await context.get(url)).body,j=await structuredEvent(html,url);
  if(j.name!==r.title||await text(html,'.tribe-events-single-event-title')!==r.title||j.startDate!==start||j.endDate!==end)throw new Error('CuriOdyssey list/detail time or title conflict');
  if(j.eventAttendanceMode==='https://schema.org/OnlineEventAttendanceMode')continue;
  if(j.eventAttendanceMode!=='https://schema.org/OfflineEventAttendanceMode')throw new Error('CuriOdyssey attendance mode requires review');
  writtenDay(await text(html,'.tribe-events-schedule__date--start'),day);
  if(clock(await text(html,'.tribe-events-schedule__time--start'))!==clock(startClock)||clock(await text(html,'.tribe-events-schedule__time--end'))!==clock(r.end))throw new Error('CuriOdyssey visible time conflict');
  const root='div[id^="post-"].tribe_events',copy=(await texts(html,`${root} > p`)).map(compact).filter(Boolean).join('\n');
  const cost=await text(html,`${root} .tribe-block__event-price__cost`),costNote=await text(html,`${root} .tribe-block__event-price__description`);
  if(compact(r.price??'')!==cost)throw new Error('CuriOdyssey price conflict');
  if(/\bRSVP is required\b/i.test(copy)&&/\bticketing for this event will be available\b/i.test(copy)){
   console.warn(`Skipping CuriOdyssey event awaiting ticket release: ${url}`);
   continue;
  }
  // The museum's street address does not identify a meeting point in the wetlands.
  if(/\bhike through Coyote Point[’']s wetlands\b/i.test(copy))continue;
  let programCopy='',venueCopy=copy;
  const links=(await select(html,`${root} .tribe-block__event-website a`)).map(r=>r.attrs.href).filter((s):s is string=>Boolean(s));
  if(links.length>1)throw new Error('CuriOdyssey program link structure changed');
  if(links.length){
   const link=official(links[0],'curiodyssey.org',/^\/(?:exhibits-events\/[a-z0-9-]+|illuminodyssey\d+)\/$/);
   if(!programs.has(link))programs.set(link,(await context.get(link)).body);
   const p=programs.get(link)!;
   // Only explicit venue and a narrowly scoped audience statement are taken from the related program.
   const paras=(await texts(p,'.fl-builder-content p')).map(compact).filter(s=>!s.startsWith('{'));
   venueCopy+='\n'+paras.filter(s=>/at CuriOdyssey, 1651 Coyote Point Drive|Sensory Sundays create a welcoming.*explore and enjoy CuriOdyssey/.test(s)).join('\n');
   if(/sensory/i.test(r.title))programCopy=paras.find(s=>/^Sensory Sundays are designed for guests/.test(s))??'';
  }
  if(!/\b(?:at|enjoy) CuriOdyssey\b/i.test(venueCopy)||!/1651 Coyote Point Drive[\s,]+San Mateo, CA 94401/.test(await text(html,'footer, .fl-builder-content-60'))||/\boff[- ]?site\b/i.test(copy))throw new Error('CuriOdyssey venue requires review');
  if(Date.parse(end)<=now.getTime())continue;
  const e=base(day,'CuriOdyssey · 1651 Coyote Point Drive, San Mateo, CA 94401');e.startsAt=start;e.endsAt=end;e.timeLabel=`${startClock} – ${r.end}`;
  terms(e,r.title,copy,cost,copy+' '+programCopy);
  const known=['EventScheduled','EventCancelled','EventPostponed','EventRescheduled'].map(s=>'https://schema.org/'+s);if(!known.includes(j.eventStatus))throw new Error('CuriOdyssey status requires review');if(j.eventStatus!==known[0])e.status='cancelled';
  if(j.offers?.availability){
   const available=String(j.offers.availability).replace(/^https?:\/\/schema\.org\//,'').toLowerCase();
   if(['soldout','outofstock','discontinued'].includes(available))e.status='sold_out';else if(available!=='instock')throw new Error('CuriOdyssey offer availability requires review');
  }
  if(j.offers?.price!==undefined){
   const amount=String(j.offers.price),visible=cost.match(/^\$(\d+(?:\.\d+)?)(?:$|\s)/)?.[1];
   if(j.offers.priceCurrency!=='USD'||!(amount===cost||Number(amount)===0&&/^free$/i.test(cost)||visible!==undefined&&Number(amount)===Number(visible)))throw new Error('CuriOdyssey structured price conflict');
  }
  const row=resource('curiodyssey-events',url,r.title,e,'bay-area');row.sourceRecordId=`${url}#${start}`;
  const restrictions=copy.split('\n').filter(s=>/sensory|registr|reserv|RSVP|members?[- ]only|accompanied|caregiver/i.test(s));
  row.conditions+='\n'+[...restrictions,costNote,'免费活动不代表车辆入园费、餐饮或其他附加项目免费；请查看官方详情。'].filter(Boolean).join('\n');
  if(programCopy||/sensory|members?[- ]only/i.test(copy))row.eligibility+=' · '+(programCopy||restrictions.join(' '));
  rows.push(row);
 }
 return rows;
}
