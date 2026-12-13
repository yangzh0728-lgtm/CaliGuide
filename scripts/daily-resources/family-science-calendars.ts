import {cards,resource,audience,losAngelesTime,type EventContext} from './events';
import {select,clean} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';

export const familyScienceUrls={getty:'https://www.getty.edu/whats-on/family/',lawrence:'https://lawrencehallofscience.org/visitors/events/'};
const compact=(s:string)=>clean(s).replace(/\s+/g,' ').trim();
const text=async(html:string,selector:string)=>compact((await select(html,selector)).map(r=>r.text).join('\n'));
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function day(value:string):string {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Invalid family/science event date');
 return value;
}
function md(y:number,m:number,d:number){return day(`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`);}
function official(value:string,host:string,path:string){const u=new URL(value,`https://${host}`);if(u.origin!==`https://${host}`||u.username||u.password||u.port||u.search||u.hash||!new RegExp(`^${path}[a-z0-9-]+/?$`).test(u.pathname))throw new Error('Unexpected family/science event URL');return u.href;}
function canonical(url:string){return url.replace(/\/$/,'');}
function clock(value:string){const m=value.replace(/a\.m\./gi,'am').replace(/p\.m\./gi,'pm').match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);if(!m||+m[1]<1||+m[1]>12||+(m[2]??0)>59)throw new Error('Invalid family/science event time');return `${String(+m[1]%12+(m[3].toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${m[2]??'00'}`;}
function times(label:string,date:string):Array<[string,string|null]> {
 const value=compact(label).replace(/a\.m\./gi,'am').replace(/p\.m\./gi,'pm');
 if(/[–—-]/.test(value)){
  const parts=value.split(/\s*[–—-]\s*/);if(parts.length!==2)throw new Error('Invalid event time range');
  const start=losAngelesTime(date,clock(parts[0])),end=losAngelesTime(date,clock(parts[1]));if(end<=start)throw new Error('Reversed event time range');return [[start,end]];
 }
 const parts=value.replace(/\band\b/gi,',').split(',').map(compact).filter(Boolean);if(!parts.length||parts.length>12)throw new Error('Invalid event times');
 const result=parts.map(p=>[losAngelesTime(date,clock(p)),null] as [string,null]);if(new Set(result.map(r=>r[0])).size!==result.length)throw new Error('Duplicate event times');return result;
}
function base(date:string,venue:string):DailyEvent{return {date,startsAt:null,endsAt:null,timeLabel:'',venue,audiences:['unspecified'],ageLabel:'来源未注明适合年龄',priceKind:'unknown',priceLabel:'来源未注明活动费用',booking:'unknown',status:'scheduled'};}
function audienceTerms(e:DailyEvent,copy:string,family=false){
 const numeric=copy.match(/\bages?\s+(\d{1,2})\s*[-–]\s*(\d{1,2})\b/i),minimum=copy.match(/\bages?\s+(\d{1,2})\s*(?:\+(?!\w)|and (?:up|over)\b)/i);
 if(numeric||minimum){const min=+(numeric?.[1]??minimum![1]),max=numeric?+numeric[2]:Infinity;if(min>max)throw new Error('Invalid event age range');e.ageLabel=(numeric??minimum)![0];e.audiences=[];if(min<13)e.audiences.push('children');if(min<=17&&max>=13)e.audiences.push('teens');if(max>=18)e.audiences.push('adults');return;}
 const explicit=copy.match(/all[- ]ages|for families|family-friendly|for children|for kids|for teens|for adults|for seniors/gi);
 if(explicit?.some(s=>/all[- ]ages/i.test(s))){e.audiences=['all-ages'];e.ageLabel='All ages';}
 else if(explicit||family){e.ageLabel=explicit?.join(' · ')??'Family programming（未明确所有年龄）';e.audiences=audience(e.ageLabel);}
}
function statusTerms(e:DailyEvent,copy:string,title:string){
 if(/\bcancel(?:led|ed)\b/i.test(title)||/(?:this |the )?(?:event|program|class) (?:is|has been) cancel(?:led|ed)/i.test(copy))e.status='cancelled';
 else if(/sold out|fully booked/i.test(title)||/(?:tickets|this event|this class) (?:are|is) (?:sold out|fully booked)/i.test(copy))e.status='sold_out';
 else if(/registration (?:is )?closed/i.test(copy))e.status='registration_closed';
 const positiveBooking=copy.replace(/\bno (?:registration|reservations?) (?:is |are )?required\b/gi,'').replace(/\b(?:registration|reservations?) (?:is |are )?not required\b/gi,'');
 if(/requires? a (?:timed-entry )?reservation|(?:registration|reservations?) (?:is |are )?required|must (?:register|RSVP)/i.test(positiveBooking))e.booking='required';
 else if(/no (?:registration|reservations?) (?:is |are )?required|(?:registration|reservations?) (?:is |are )?not required|drop-in|do not require a ticket/i.test(copy))e.booking='not_required';
 else if(/register now|buy tickets|reservations? (?:are )?recommended/i.test(copy))e.booking='recommended';
}
// Inspect inert source attributes; never execute page scripts.
async function attributes(html:string,selector:string,names:string[]){
 interface E {getAttribute(name:string):string|null}
 interface R {on(s:string,h:{element:(e:E)=>void}):R;transform(r:Response):Response}
 const C=(globalThis as unknown as {HTMLRewriter:new()=>R}).HTMLRewriter;const rows:Record<string,string>[]=[];
 await new C().on(selector,{element(e){rows.push(Object.fromEntries(names.map(n=>[n,e.getAttribute(n)??''])));}}).transform(new Response(html)).text();return rows;
}
function upcomingSection(html:string){const start=html.search(/<h2\b[^>]*\bid="upcoming"/),rest=html.slice(start+1),next=rest.search(/<h2\b/);if(start<0||next<0)throw new Error('Getty upcoming calendar structure changed');return html.slice(start,start+1+next);}
function gettyDates(copy:string):string[]{
 const result:string[]=[];
 for(const line of copy.split('\n').map(compact).filter(Boolean)){
  if(!/^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/.test(line))continue;
  const year=line.match(/,\s*(20\d{2})$/)?.[1];if(!year)throw new Error('Getty explicit date year missing');
  const pieces=line.slice(0,line.lastIndexOf(',')).replace(/\band\b/g,',').split(',').map(compact).filter(Boolean);let month=0;
  for(const p of pieces){const m=p.match(/^(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+)?(\d{1,2})$/);if(!m)throw new Error('Getty explicit date format changed');if(m[1])month=months.indexOf(m[1])+1;if(!month)throw new Error('Getty date month missing');result.push(md(+year,month,+m[2]));}
 }
 if(!result.length||result.length>60||new Set(result).size!==result.length)throw new Error('Getty explicit dates missing or duplicated');return result.sort();
}
export async function parseGettyFamilyEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Getty detail context required');const section=upcomingSection(body);
 const found=await cards(section,'.m-post[contenttype="event"]',{title:{selector:'.m-post__title'},url:{selector:'.m-post__inner',attr:'href'}});
 const meta=await attributes(section,'.m-post[contenttype="event"]',['date','locationids']);if(!found.length||found.length>100||found.length!==meta.length)throw new Error('Getty calendar structure changed');
 const seen=new Set<string>();const rows:Resource[]=[];
 for(const [index,r] of found.entries()){
  r.url=official(r.url,'www.getty.edu','/calendar/');if(seen.has(canonical(r.url)))throw new Error('Duplicate Getty event');seen.add(canonical(r.url));
  if(index>=12)continue;
  const html=(await context.get(r.url)).body,title=await text(html,'h1');if(title!==r.title)throw new Error('Getty title conflict');
  const agenda=(await select(html,'.m-info-block-card__agenda')).map(r=>r.text).join('\n').split('Este programa')[0];
  const dates=gettyDates(agenda),timeLines=agenda.split('\n').map(compact).filter(s=>/^\d{1,2}(?::\d{2})?\s*(?:am|pm)/i.test(s));if(timeLines.length!==1)throw new Error('Getty event time missing');
  const location=await text(html,'.m-info-block-card__location'),room=await text(html,'.m-info-block-card__room');
  const venues:Record<string,[string,string]>={'Getty Center':['getty-center','1200 Getty Center Drive, Los Angeles, CA 90049'],'Getty Villa':['getty-villa','17985 Pacific Coast Highway, Pacific Palisades, CA 90272']};
  if(!venues[location]||meta[index].locationids!==venues[location][0])throw new Error('Getty venue conflict');
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000$/.test(meta[index].date)||!dates.includes(meta[index].date.slice(0,10)))throw new Error('Getty list/detail date conflict');
  const marker=meta[index].date.slice(0,19);if(!times(timeLines[0],marker.slice(0,10)).some(t=>t[0].slice(0,19)===marker))throw new Error('Getty list/detail time conflict');
  const price=await text(html,'.m-info-block-card__cost_label'),note=await text(html,'.m-info-block-card__note');
  // Only the first About block is event-specific, not biographies or related events.
  const aboutStart=html.indexOf('id="about"'),about=aboutStart>=0?await text(html.slice(aboutStart).split('<div class="m-article-tags"')[0],'.m-body-text__content'):'';
  for(const d of dates){if(d<dailyLocalDate(now))continue;for(const [start,end] of times(timeLines[0],d)){
   if(end&&Date.parse(end)<=now.getTime())continue;
   const e=base(d,[location,room,venues[location][1]].filter(Boolean).join(' · '));e.startsAt=start;e.endsAt=end;e.timeLabel=end?timeLines[0]:start.slice(11,16)+'（来源未注明结束时间）';
   audienceTerms(e,about,true);statusTerms(e,agenda+' '+note+' '+about,title);e.priceLabel=price||e.priceLabel;
   if(/^free$/i.test(price))e.priceKind=/free (?:for|with) (?:members|admission)|members only/i.test(note)?'mixed':'free';else if(/\$\d/.test(price))e.priceKind=/free/i.test(price)?'mixed':'paid';
   const row=resource('getty-family-events',r.url,title,e,'los-angeles');row.sourceRecordId=`${canonical(r.url)}#${start}`;
   row.conditions+='\n'+note+'\n'+(agenda.includes('English and Spanish')?'This event is presented in English and Spanish.':'')+'\n免费活动不代表停车免费；入馆预约和实时余位请查看官方页面。';rows.push(row);
  }}
 }
 return rows;
}
function lawDates(label:string){const found=[...label.matchAll(/(\d{2})\/(\d{2})\/(20\d{2})/g)].map(m=>md(+m[3],+m[1],+m[2]));if(found.length<1||found.length>2||found.at(-1)!<found[0])throw new Error('Lawrence date format changed');return [found[0],found.at(-1)!];}
function dailyHours(copy:string,start:string,end:string):{dates:string[];time:string;note:string}{
 const window=copy.match(/\((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+(\d{1,2})[–-](\d{1,2})\)\s*Open daily,\s*([^\n]+)/i);
 if(!window||start.slice(0,4)!==end.slice(0,4)||md(+start.slice(0,4),months.indexOf(window[1])+1,+window[2])!==start||md(+start.slice(0,4),months.indexOf(window[1])+1,+window[3])!==end)throw new Error('Lawrence multi-day event needs matching explicit daily hours');
 const excluded=new Set<string>();const closures=copy.split('\n').filter(s=>/\bClosed\b/i.test(s));
 for(const c of closures){const m=c.match(/^Closed [^()]*\((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+(\d{1,2})\)$/);if(!m)throw new Error('Lawrence closure date requires review');excluded.add(md(+start.slice(0,4),months.indexOf(m[1])+1,+m[2]));}
 const dates:string[]=[];for(let stamp=Date.parse(start);stamp<=Date.parse(end);stamp+=86400000){if(dates.length>31)throw new Error('Lawrence date range exceeds limit');const date=new Date(stamp).toISOString().slice(0,10);if(!excluded.has(date))dates.push(date);}
 return {dates,time:window[4].trim(),note:closures.join('; ')};
}
export async function parseLawrenceEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Lawrence detail context required');
 const found=await cards(body,'.card-info',{url:{selector:'.card-link',attr:'href'},title:{selector:'.title'},date:{selector:'.full-date-span'},time:{selector:'.timespan'}});
 if(!found.length||found.length>100)throw new Error('Lawrence visible calendar structure changed');const seen=new Set<string>(),rows:Resource[]=[];let fetched=0;
 for(const r of found){r.url=official(r.url,'lawrencehallofscience.org','/events/');if(seen.has(r.url))throw new Error('Duplicate Lawrence event');seen.add(r.url);const [startDay,endDay]=lawDates(r.date);if(endDay<dailyLocalDate(now)||fetched>=12)continue;fetched++;
  const html=(await context.get(r.url)).body,title=await text(html,'.landing-intro-block h1'),visible=await text(html,'.landing-intro-block .event-date'),visibleTime=await text(html,'.landing-intro-block .timespan');
  if(title!==r.title||JSON.stringify(lawDates(visible))!==JSON.stringify([startDay,endDay])||compact(r.time??'')!==visibleTime)throw new Error('Lawrence list/detail date, title or time conflict');
  const schemas=(await select(html,'script[type="application/ld+json"]')).map(r=>JSON.parse(r.text));
  const data=schemas.filter(v=>v['@type']==='Event');
  // Separate occurrences in an event graph cannot be interpreted as a continuous opening window.
  if(!data.length && startDay!==endDay && visibleTime && schemas.some(s=>Array.isArray(s['@graph']) && s['@graph'].filter((v:{'@type'?:string})=>v['@type']==='Event').length>1))continue;
  if(data.length!==1)throw new Error('Lawrence structured event missing');const j=data[0];
  if(j.name!==title||canonical(j.url)!==canonical(r.url))throw new Error('Lawrence structured identity conflict');
  if(j.eventAttendanceMode==='https://schema.org/OnlineEventAttendanceMode')continue;
  if(j.eventAttendanceMode!=='https://schema.org/OfflineEventAttendanceMode'||j.location?.name!=='Lawrence Hall of Science'||await text(html,'.landing-intro-block .location')!=='Lawrence Hall of Science'||!/1 Centennial Drive[\s,]+Berkeley,? CA 94720/.test(await text(html,'footer #text-7')))throw new Error('Lawrence venue requires review');
  if(startDay===endDay && !visibleTime && j.startDate===startDay && j.endDate===endDay)continue;
  const intro=await text(html,'.landing-intro-block .intro-para'),priceNodes=(await select(html,'.landing-intro-block .right-group h6')).map(r=>compact(r.text)).filter(s=>s!=='Lawrence Hall of Science');if(priceNodes.length!==1)throw new Error('Lawrence event price structure changed');const price=priceNodes[0];
  let dates=[startDay],time=visibleTime,note='';
  if(startDay!==endDay){
   if(j.startDate!==startDay||j.endDate!==endDay||visibleTime)throw new Error('Lawrence multi-day date conflict');
   // The supported opening-hours notice covers a single named month. Other ranges cannot supply verified daily sessions.
   if(startDay.slice(0,7)!==endDay.slice(0,7))continue;
   const hours=(await select(html,'footer #text-6')).map(r=>r.text).join('\n').replace(/^Hours\s*/,'');
   const daily=dailyHours(hours,startDay,endDay);dates=daily.dates;time=daily.time;note=daily.note;
  }
  else {const spans=times(time,startDay);if(spans.length!==1||j.startDate!==spans[0][0]||j.endDate!==spans[0][1])throw new Error('Lawrence structured/visible time conflict');}
  const admission=(await select(html,'main code')).map(r=>compact(r.text)).filter(s=>/^(Age|Kids|Members)\b/.test(s));
  for(const d of dates){if(d<dailyLocalDate(now))continue;const [[start,end]]=times(time,d);if(end&&Date.parse(end)<=now.getTime())continue;
   const e=base(d,'Lawrence Hall of Science · 1 Centennial Drive, Berkeley, CA 94720');e.startsAt=start;e.endsAt=end;e.timeLabel=time;audienceTerms(e,intro);statusTerms(e,intro+' '+price,title);
   const known=['EventScheduled','EventCancelled','EventPostponed','EventRescheduled'].map(s=>'https://schema.org/'+s);if(!known.includes(j.eventStatus))throw new Error('Lawrence event status changed');if(j.eventStatus!==known[0])e.status='cancelled';
   if(j.offers?.availability&&j.offers.availability!=='https://schema.org/InStock')e.status='sold_out';
   e.priceLabel=price;
   if(/Included with Admission/i.test(price)){e.priceLabel=[price,...admission].join('；');e.priceKind=admission.some(p=>/FREE/i.test(p))?'mixed':'paid';}
   else if(/\$\d/.test(price))e.priceKind=/\bfree\b/i.test(price)?'mixed':'paid';else if(/^free$/i.test(price))e.priceKind='free';
   if(j.offers?.price!==undefined){const amount=price.match(/\$(\d+(?:\.\d+)?)/)?.[1];if(j.offers.priceCurrency!=='USD'||amount===undefined||Number(amount)!==Number(j.offers.price))throw new Error('Lawrence price conflict');}
   const row=resource('lawrence-events',r.url,title,e,'bay-area');row.sourceRecordId=`${r.url}#${start}`;
   row.conditions+='\n'+[note,...intro.split(/(?<=[.!?])\s+/).filter(s=>/shuttle|registration|reservation|guardian|accompanied|members only/i.test(s))].filter(Boolean).join('\n')+'\n活动适龄未注明时不推断全年龄；一般入馆、停车及额外收费项目请查看官方详情。';rows.push(row);
  }
 }
 return rows;
}
