import {select,clean,plainText} from './html';
import {cards,resource,losAngelesTime,type EventContext} from './events';
import {dailyLocalDate,type DailyEvent,type DailyRegion} from '../../src/lib/dailyResources';
import type {Resource} from './model';

export const gardenCommunityUrls={descanso:'https://www.descansogardens.org/events/month/',gggp:'https://gggp.org/events-calendar/'};
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const compact=(s:string)=>clean(s).replace(/\s+/g,' ').trim();
const text=async(h:string,s:string)=>compact((await select(h,s)).map(r=>r.text).join('\n'));
function official(value:string,host:string,pattern=/^\/event\/[a-z0-9-]+\/(?:\d{4}-\d{2}-\d{2}\/(?:\d{1,2}\/)?)?$/){
 const u=new URL(value);if(u.origin!==`https://${host}`||u.username||u.password||u.hash||u.search||u.port||!pattern.test(u.pathname))throw new Error('Unexpected garden calendar URL');return u.href;
}
function date(value:string){if(!/^20\d{2}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Invalid garden event date');return value;}
function span(label:string,day:string):[string,string]{
 const m=compact(label).match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[-–—]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
 if(!m)throw new Error('Garden event time range missing');
 const at=(h:string,min:string|undefined,ap:string)=>{if(+h<1||+h>12||+(min??0)>59)throw new Error('Invalid garden time');return losAngelesTime(day,`${String(+h%12+(ap.toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${min??'00'}`);};
 const start=at(m[1],m[2],m[3]),end=at(m[4],m[5],m[6]);if(Date.parse(end)<=Date.parse(start))throw new Error('Garden event end precedes start');return [start,end];
}
function matchesDay(label:string,day:string){const m=compact(label).match(/^([A-Z][a-z]+)\s+(\d{1,2})(?:,\s*(20\d{2}))?(?:\s*@|\s*[-–—]|$)/);return !!m&&months.indexOf(m[1])+1===+day.slice(5,7)&&+m[2]===+day.slice(8)&&(!m[3]||m[3]===day.slice(0,4));}
function terms(e:DailyEvent,title:string,copy:string,price:string,button:string){
 const ageCopy=copy.split(/About the (?:Instructors?|Teachers?|Artists?|Presenters?)/i)[0];
 const range=ageCopy.match(/\bag(?:es?|ed)\s+(\d{1,2})\s*[-–]\s*(\d{1,2})\b/i),minimum=ageCopy.match(/\b(?:ages?\s+)?(\d{1,2})\s*(?:\+|and (?:up|older)|or older)\b/i);
 if(range){const a=+range[1],b=+range[2];if(a>b)throw new Error('Invalid garden age range');e.ageLabel=range[0];e.audiences=[];if(a<13)e.audiences.push('children');if(a<=17&&b>=13)e.audiences.push('teens');if(b>=18)e.audiences.push('adults');}
 else if(minimum){const a=+minimum[1];e.ageLabel=(/recommended for/i.test(ageCopy)?'Recommended for ':'')+minimum[0];e.audiences=a>=18?['adults']:a>=13?['teens','adults']:['children','teens','adults'];}
 else if(/(?:^|[.!?]\s+)(?:for )?all[- ]ages\s*(?:[.!?]|$)|(?:^|[.!?:;]\s*)all ages (?:are )?welcome\b|\b(?:participants|visitors|people|gardeners) of all ages (?:can|may|are welcome)\b|\b(?:workshop|program|event|activity) (?:is )?(?:open to|for) all ages\b/i.test(ageCopy)){e.audiences=['all-ages'];e.ageLabel='All ages';}
 // Broad family tags and instructor biographies do not establish attendance ages.
 const current=title+' '+copy+' '+button;
 if(/\bcancel(?:led|ed)\b/i.test(title)||/\b(?:this |the )?(?:event|program|class) (?:is |has been )cancel(?:led|ed)/i.test(copy))e.status='cancelled';
 else if(/sold out|fully booked/i.test(title+' '+button)||/\b(?:this |the )?(?:event|program|class|tickets|registration) (?:is |are )?(?:currently )?(?:sold out|fully booked|at capacity)/i.test(copy))e.status='sold_out';
 else if(/registration (?:is )?closed/i.test(copy+' '+button))e.status='registration_closed';
 if(/no (?:advance |pre)?(?:registration|RSVP) (?:is )?(?:required|needed)|(?:advance |pre)?(?:registration|RSVP) (?:is )?not (?:required|needed)/i.test(copy))e.booking='not_required';
 else if(/\b(?:RSVP|registration) (?:is )?required|\bmust (?:register|reserve)/i.test(copy))e.booking='required';
 else if(/buy tickets|register|RSVP|advance ticket purchase is recommended/i.test(button+' '+copy))e.booking='recommended';
 e.priceLabel=price||'来源未注明活动费用；请核对入园门票及会员条件';
 const conditional=/\bfree (?:for|with)\b|\bfree to (?:members|students|residents|children)\b|members?[- ]only|only (?:for|to) members/i.test(current+' '+price);
 if(/included (?:with|in the price of) (?:general )?admission|free with (?:general )?admission/i.test(price+' '+copy))e.priceKind='paid';
 else if(/included with membership/i.test(price))e.priceKind='mixed';
 else if(/^Free Day:/i.test(title)&&/Everyone is welcome.+with free admission/i.test(copy))e.priceKind='free';
 else if(conditional&&/\bfree\b/i.test(current+' '+price))e.priceKind='mixed';
 else if(/^free$/i.test(price.trim())||/^\$?0(?:\.00)?$/.test(price.trim()))e.priceKind='free';
 else if(/\$\s*\d/.test(price))e.priceKind='paid';
}
async function detail(url:string,listed:{title:string;label:string;day?:string},h:string,kind:'descanso'|'gggp',now:Date){
 // Exclude comments and preserve block boundaries; ignore footer/widgets in all event-specific extraction.
 h=h.replace(/<!--[^]*?-->/g,'').replace(/<\/(p|div|li|h[1-6])>/gi,'\n</$1>');
 const title=await text(h,kind==='descanso'?'.tribe-events-single-event-title':'.hero h1');
 if(title!==listed.title)throw new Error('Garden list/detail title conflict');
 const canonical=(await select(h,'link[rel="canonical"]'))[0]?.attrs.href;
 if(canonical!==url)throw new Error('Garden canonical identity conflict');
 const dates=await select(h,'.tribe-events-meta-group-details .tribe-events-start-date',['title']);
 if(dates.length!==1)throw new Error('Garden single-day date metadata missing');
 const day=date(dates[0].attrs.title??'');if(!matchesDay(dates[0].text,day)||listed.day&&listed.day!==day||!matchesDay(listed.label,day))throw new Error('Garden list/detail date conflict');
 const endDates=await select(h,'.tribe-events-meta-group-details .tribe-events-end-date',['title']);
 const endDate=endDates.length===1?date(endDates[0].attrs.title??''):undefined;
 if(endDate&&(!matchesDay(endDates[0].text,endDate)||/\s+[-–—]\s+/.test(listed.label)&&!matchesDay(listed.label.split(/\s+[-–—]\s+/).at(-1)??'',endDate)))throw new Error('Garden end date label conflict');
 if(endDates.length>1||endDate&&(endDate<=day||listed.day))throw new Error('Garden event date range conflict');
 const label=await text(h,'.tribe-events-meta-group-details .tribe-events-start-time');const [start,end]=endDate?[null,null]:span(label,day);
 if(listed.day&&span(listed.label,day).join()!==[start,end].join())throw new Error('Garden list/detail time conflict');
 const copy=plainText(await text(h,kind==='descanso'?'.tribe-events-single-event-description':'.event-copy .copy-container')).split('Add to calendar')[0].trim();if(!copy)throw new Error('Garden event conditions missing');
 if(/\bonline[- ]only|\bvia zoom\b/i.test(copy))throw new Error('Garden online venue requires review');
 let venue:string;let venueConflict=false;
 if(kind==='descanso'){
  if(!/1418 Descanso Drive/.test(await text(h,'footer'))||!/La Cañada Flintridge/.test(await text(h,'footer')))throw new Error('Descanso physical venue missing');
  venue='Descanso Gardens · 1418 Descanso Drive, La Cañada Flintridge, CA 91011';
 }else{
  const name=await text(h,'.tribe-events-meta-group-venue .tribe-venue'),city=await text(h,'.tribe-events-meta-group-venue .tribe-locality'),state=await text(h,'.tribe-events-meta-group-venue .tribe-region');
  if(!['SF Botanical Garden','San Francisco Botanical Garden','Conservatory of Flowers','Japanese Tea Garden'].includes(name)||city&&city!=='San Francisco'||state&&!['CA','California'].includes(state))throw new Error('GGGP physical venue requires review');
  venueConflict=(!city||!state)&&!(name==='SF Botanical Garden'&&copy.includes('San Francisco Botanical Garden'));
  if(/Conservatory of Flowers/.test(title)&&!name.includes('Conservatory')||/Botanical Garden/.test(title)&&!name.includes('Botanical'))venueConflict=true;
  // Known venue metadata contains contradictory ZIP codes; publish verified venue/city, not an inferred postal address.
  venue=`${name} · San Francisco, CA`;
 }
 const e:DailyEvent={date:day,startsAt:start,endsAt:end,...(endDate?{endDate}:{}),timeLabel:endDate?copy:label,venue,audiences:['unspecified'],ageLabel:'来源未注明适合年龄',priceKind:'unknown',priceLabel:'来源未注明',booking:'unknown',status:'scheduled'};
 const price=await text(h,'.tribe-events-meta-group-details .tribe-events-event-cost'),button=await text(h,kind==='gggp'?'.hero .btn-row':'.tribe-events-single-event-description a');
 terms(e,title,copy,price,button);
 const region:DailyRegion=kind==='descanso'?'los-angeles':'bay-area';const row=resource(kind==='descanso'?'descanso-events':'gggp-events',url,title,e,region);
 if(venueConflict)row.warnings.push('conflicting_event_details');
 row.sourceRecordId=`${url}#${start}`;row.conditions+='\n'+copy;row.eligibility=e.ageLabel;if(end)row.exactEndAt=end;
 if(/membership card must be present for discount/i.test(copy)){
  row.eligibility+=' · 享受折扣须出示会员卡';
  if(e.priceKind==='free' && /no admission required to browse/i.test(copy))e.priceLabel='到店浏览免费；购物另付，折扣限会员';
 }
 if(/^Member /i.test(title)&&/private link/i.test(copy)||/members?[- ]only|only (?:for|to) members|exclusively for [^.]*members|included with membership/i.test(copy+' '+price))row.eligibility+=' · 仅限会员；请查看官方条件';
 row.evidence='Official calendar and linked detail identity/date/time checked. Only listed occurrences; no inferred recurrence. Ticket inventory not accessed.';
 return end?Date.parse(end)>now.getTime()?row:null:(endDate??day)>=dailyLocalDate(now)?row:null;
}
export async function parseGggpEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('GGGP detail context required');
 const found=await cards(body,'.event-list-item',{title:{selector:'.details-container h2'},url:{selector:'.details-container a',attr:'href'},label:{selector:'.event-details'}});
 if(!found.length||found.length>100)throw new Error('GGGP calendar structure changed');
 const rows:Resource[]=[],seen=new Set<string>();
 for(const r of found){const url=official(r.url,'gggp.org');if(seen.has(url))continue;if(seen.size===12)break;seen.add(url);const row=await detail(url,{title:r.title,label:r.label},(await context.get(url)).body,'gggp',now);if(row)rows.push(row);}
 return rows;
}
export async function parseDescansoEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Descanso detail context required');
 const month=(await select(body,'.tribe-events-c-top-bar__datepicker-time',['datetime']))[0]?.attrs.datetime;
 if(month!==dailyLocalDate(now).slice(0,7))throw new Error('Descanso calendar is not current month');
 const pages=[body],next=(await select(body,'.tribe-events-c-nav__next'))[0]?.attrs.href;
 if(next){const expected=new Date(`${month}-01T12:00:00Z`);expected.setUTCMonth(expected.getUTCMonth()+1);const u=official(next,'www.descansogardens.org',/^\/events\/month\/20\d{2}-\d{2}\/$/);if(!u.endsWith(`/month/${expected.toISOString().slice(0,7)}/`))throw new Error('Unexpected Descanso next month');const h=(await context.get(u)).body;const nextMonth=(await select(h,'.tribe-events-c-top-bar__datepicker-time',['datetime']))[0]?.attrs.datetime;if(nextMonth!==expected.toISOString().slice(0,7))throw new Error('Descanso next month identity conflict');pages.push(h);}
 const found=(await Promise.all(pages.map(h=>cards(h,'.tribe-events-calendar-month-mobile-events__mobile-event',{title:{selector:'h3'},url:{selector:'h3 a',attr:'href'},day:{selector:'time',attr:'datetime'},label:{selector:'time'}})))).flat();
 if(!found.length)throw new Error('Descanso month cards missing');
 const rows:Resource[]=[],seen=new Set<string>();
 for(const r of found.sort((a,b)=>a.day.localeCompare(b.day))){date(r.day);const url=official(r.url,'www.descansogardens.org');if(r.day<dailyLocalDate(now)||seen.has(r.title))continue;if(seen.size===12)break;
  // One next listed occurrence per program keeps exhibitions from consuming the request budget.
  if(/@\s*(?:1[0-2]|[1-9]):[0-5]\d\s*(am|pm)$/i.test(r.label)){
   console.warn(`Skipping Descanso session with no listed end time: ${url} (${r.label})`);
   continue;
  }
  if(Date.parse(span(r.label,r.day)[1])<=now.getTime())continue;seen.add(r.title);const row=await detail(url,{title:r.title,label:r.label,day:r.day},(await context.get(url)).body,'descanso',now);if(row)rows.push(row);
 }
 return rows;
}
