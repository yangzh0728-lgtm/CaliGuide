import {cards,losAngelesTime,resource,type EventContext} from './events';
import {clean,plainText,select} from './html';
import type {Resource} from './model';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';

export const artMakingUrls={lacma:'https://www.lacma.org/event',sfmoma:'https://www.sfmoma.org/events/'};
const compact=(v:string)=>clean(v).replace(/\s+/g,' ').trim();
const text=async(h:string,s:string)=>compact((await select(h,s)).map(r=>r.text).join('\n'));
const identity=(v:string)=>compact(v).replace(/[‘’]/g,"'").replace(/[“”]/g,'"');
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function official(value:string,kind:'la'|'sf'){
 const u=new URL(value);const host=kind==='la'?'www.lacma.org':'www.sfmoma.org';
 if(u.origin!==`https://${host}`||u.username||u.password||u.search||u.hash||u.port||!(kind==='la'?/^\/(?:event\/[a-z0-9-]+|node\/\d+)$/:/^\/event\/[a-z0-9-]+\/$/).test(u.pathname))throw new Error('Unexpected art calendar URL');
 return u.href;
}
function date(value:string){
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Invalid art event date');return value;
}
function visibleDay(value:string,year?:string){
 const m=compact(value).match(/^(?:[A-Z][a-z]+,?\s+)?([A-Z][a-z]+)\s+(\d{1,2})(?:,\s*(20\d{2}))?$/);
 if(!m||!months.includes(m[1].slice(0,3))||!(m[3]||year))throw new Error('Art event visible date missing');
 return date(`${m[3]||year}-${String(months.indexOf(m[1].slice(0,3))+1).padStart(2,'0')}-${m[2].padStart(2,'0')}`);
}
function times(value:string,day:string):[string,string|null]{
 const s=compact(value).toLowerCase().replace(/a\.m\./g,'am').replace(/p\.m\./g,'pm').replace(/\bnoon\b/g,'12 pm').replace(/\s+pt$/,'');
 const m=s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s*[-–—]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm))?(?:\s*;.*)?$/);
 if(!m||!m[3]&&!m[6])throw new Error('Art event visible time missing');
 const at=(h:string,min:string|undefined,ap:string)=>{if(+h<1||+h>12||+(min??0)>59)throw new Error('Invalid art event time');return losAngelesTime(day,`${String(+h%12+(ap==='pm'?12:0)).padStart(2,'0')}:${min??'00'}`);};
 const start=at(m[1],m[2],m[3]||m[6]),end=m[4]?at(m[4],m[5],m[6]):null;
 if(end&&Date.parse(end)<=Date.parse(start))throw new Error('Art event end precedes start');return [start,end];
}
interface SchemaEvent {name:string;url:string;startDate:string;endDate?:string;eventStatus?:string;location:{'@type'?:string;name:string;address:{streetAddress:string;addressLocality:string;addressRegion:string}}}
async function metadata(h:string):Promise<SchemaEvent>{
 const found:SchemaEvent[]=[];
 for(const r of await select(h,'script[type="application/ld+json"]')){
  const parsed=JSON.parse(r.text);const rows=Array.isArray(parsed)?parsed:parsed['@graph']??[parsed];
  for(const r of rows)if(r['@type']==='Event')found.push(r);
 }
 if(found.length!==1)throw new Error('Art event structured identity missing');return found[0];
}
function conditions(e:DailyEvent,title:string,copy:string,price:string,buttons:string){
 // Admission concessions and artist biographies are not age limits for the activity.
 const audienceCopy=copy.split(/About (?:the |our )|NexGenLA|Make the most of your visit|Do you live in Los Angeles County/i)[0];
 const ages=audienceCopy.match(/\bages?\s+(\d{1,2})\s*[-–]\s*(\d{1,2})/i),minimum=audienceCopy.match(/\b(?:ages?\s+|(?:this |the )?(?:event|program) (?:is |for ))(\d{1,2})\s*(?:\+|and (?:up|older)|or older)/i);
 if(ages){const a=+ages[1],b=+ages[2];if(a>b)throw new Error('Invalid art age range');e.ageLabel=audienceCopy.split(/(?<=[.!?])\s+/).find(v=>v.includes(ages[0]))??ages[0];e.audiences=[];if(a<13)e.audiences.push('children');if(a<=17&&b>=13)e.audiences.push('teens');if(b>=18)e.audiences.push('adults');}
 else if(minimum){const a=+minimum[1];e.ageLabel=minimum[0];e.audiences=a>=18?['adults']:a>=13?['teens','adults']:['children','teens','adults'];}
 else if(/\ball[- ]ages\b|(?:art[- ]making )?space welcomes everyone|gallery is free and open to all/i.test(audienceCopy)){e.ageLabel='All ages / open to all (official activity description)';e.audiences=['all-ages'];}
 const current=title+' '+price+' '+copy;
 if(/\bcancel(?:led|ed)\b/i.test(title)||/\b(?:this |the )?(?:event|program) (?:is |has been )cancel(?:led|ed)/i.test(current))e.status='cancelled';
 else if(/sold out|fully booked|at capacity/i.test(title+' '+price+' '+buttons)||/\b(?:tickets|event|program) (?:are |is )?(?:currently )?sold out/i.test(copy))e.status='sold_out';
 else if(/registration (?:is )?closed/i.test(current))e.status='registration_closed';
 if(/no (?:advance )?(?:registration|RSVP) (?:is )?(?:required|needed)/i.test(current))e.booking='not_required';
 else if(/(?:registration|RSVP) (?:is )?required|\bmust (?:register|reserve)|with RSVP/i.test(current))e.booking='required';
 else if(/RSVP encouraged|register|reserve|RSVP|buy tickets/i.test(price+' '+buttons))e.booking='recommended';
 else if(/\bdrop[- ]in\b|just drop in/i.test(copy))e.booking='not_required';
 e.priceLabel=price||'来源未注明活动费用；请查看入馆门票及会员条件';
 if(/free with (?:museum )?admission|included with (?:museum )?admission/i.test(price)||/museum admission is required/i.test(copy))e.priceKind='paid';
 else if(/free for members|\$0\b.*\$[1-9]|\$[1-9].*\$0\b/i.test(price)||/members?[- ]only|only (?:for|to) members/i.test(copy+' '+price))e.priceKind='mixed';
 else if(/^free(?:[.; ]|$)|activities[^.]*are free/i.test(price))e.priceKind='free';
 else if(/\$\s*\d/.test(price))e.priceKind='paid';
}
async function parseDetail(h:string,listed:Record<string,string>,kind:'la'|'sf',now:Date):Promise<Resource|null>{
 h=h.replace(/<!--[^]*?-->/g,'').replace(/<\/(p|div|li|h[1-6])>/gi,'\n</$1>');
 const url=official(listed.url,kind),prefix=kind==='la'?'.module-intro':'.eventcard-wrapper-text';
 const title=await text(h,`${prefix} h1`),canonical=(await select(h,'link[rel="canonical"]'))[0]?.attrs.href;
 const data=await metadata(h);
 // SFMOMA sometimes combines multiple individually timed dates on one detail page.
 // Keep these outside the single-session adapter even when the heading contains line breaks.
 if(kind==='sf' && canonical===url && data.url===url && data.endDate &&
    data.startDate.slice(0,10)!==data.endDate.slice(0,10)){
  const dateLabel=await text(h,'.eventcard-wrapper-text-date');
  const datedLines=dateLabel.match(/\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+[A-Za-z]+\s+\d{1,2}\b/g);
  if(datedLines && datedLines.length>1)return null;
 }
 const short=listed.title.endsWith('...')?listed.title.slice(0,-3).trim():null;
 const listedMatches=identity(title)===identity(listed.title)||kind==='la'&&short!==null&&short.length>=30&&identity(title).startsWith(identity(short));
 if(!listedMatches||canonical!==url||data.url!==url||identity(data.name)!==identity(title))throw new Error('Art list/detail identity conflict');
 const copy=plainText((await select(h,kind==='la'?'.module-intro .field--name-body':'main .wysiwygmodule-content')).map(r=>r.text).join('\n'));
 if(!copy)throw new Error('Art event description missing');
 // The organizer's default museum address can also appear on off-site and online screenings.
 if(kind==='la' && /(?:will take place|will be held|takes place) at an off[- ]site|you will receive a link to view the film/i.test(copy))return null;
 const address=data.location?.address;
 const venueConflict=kind==='sf'&&data.location?.name==='Virtual'&&data.location?.['@type']==='VirtualLocation';
 if(!venueConflict&&data.location?.name!==(kind==='la'?'LACMA':'SFMOMA')||address?.addressLocality!==(kind==='la'?'Los Angeles':'San Francisco')||address?.addressRegion!=='CA'||!(kind==='la'?/^5905 Wilshire Blvd\.?$/:/^151 (?:3rd\.? Street|Third St\.?)$/).test(address?.streetAddress??''))throw new Error('Art physical venue conflict');
 let day:string,timeLabel:string,price:string,venue:string,start:string,end:string|null;
 if(kind==='la'){
  const items=(await select(h,'.module-intro ul[aria-label="Event details"] li')).map(r=>compact(r.text));
  const field=(name:string)=>items.find(v=>v.startsWith(name+':'))?.slice(name.length+1).trim()??'';
  const dated=(await select(h,'.module-intro time',['datetime']));if(dated.length!==1)throw new Error('LACMA visible date structure changed');
  // A date range without session hours cannot establish an individual visit time.
  if(!field('Time') && /^[A-Za-z]+ \d{1,2}, 20\d{2}\s*[–—]\s*[A-Za-z]+ \d{1,2}, 20\d{2}$/.test(compact(dated[0].text)))return null;
  const datetime=dated[0].attrs.datetime??'';day=date(datetime.slice(0,10));timeLabel=field('Time');[start,end]=times(timeLabel,day);
  if(visibleDay(dated[0].text)!==day||datetime!==start)throw new Error('LACMA visible date/time conflict');
  const stamp = /^(?:\w+), (\d{2})\/(\d{2})\/(20\d{2}) - (\d{2}:\d{2})$/;
  const parts = compact(data.startDate).split(/ - (?=\w+, )/);
  const expected = end ? [start, end] : [start];
  const matchesTime = (part: string, index: number) => {
   const match = stamp.exec(part);
   return match && day === `${match[3]}-${match[1]}-${match[2]}` && losAngelesTime(day,match[4]) === expected[index];
  };
  if(parts.length!==expected.length || !parts.every(matchesTime) || (data.endDate && data.endDate!==end))throw new Error('LACMA structured date/time conflict');
  const [ld,lt]=listed.label.split('|');const [listStart,listEnd]=times(lt,day);
  if(visibleDay(ld,day.slice(0,4))!==day||listStart!==start||(listEnd && listEnd!==end))throw new Error('LACMA list/detail date/time conflict');
  price=field('Price');venue=field('Location')||listed.venue||'LACMA';
 }else{
  const label=await text(h,'.eventcard-wrapper-text-date');
  // Shared detail pages with multiple dates require a separate occurrence adapter.
  if(label.includes('+')||/^\w+, \w+ \d+[–—-]/.test(label))return null;
  const dm=label.match(/^((?:[A-Z][a-z]+,\s+)?[A-Z][a-z]+\s+\d{1,2},\s*20\d{2})(?:\s+(.*))?$/);if(!dm)throw new Error('SFMOMA single date missing');
  day=visibleDay(dm[1]);timeLabel=await text(h,'.eventcard-wrapper-text-timelength')||dm[2]||'';[start,end]=times(timeLabel,day);
  const [ld,lt]=listed.label.split('|');const [ls,le]=times(lt,day);
  if(visibleDay(ld)!==day||ls!==start||le&&le!==end||data.startDate!==start||end&&data.endDate!==end)throw new Error('SFMOMA list/detail date/time conflict');
  price=await text(h,'.eventcard-wrapper-text-info');venue=await text(h,'.eventcard-wrapper-text-location');
  if(!/^(Floor [1-7],|Museumwide$)/.test(venue))throw new Error('SFMOMA physical venue requires review');
 }
 if(/\bonline\b|zoom|San Diego|New York/i.test(venue))throw new Error('Art physical venue requires review');
 const e:DailyEvent={date:day,startsAt:start,endsAt:end,timeLabel,venue:`${kind==='la'?'LACMA':'SFMOMA'} · ${venue} · ${address.streetAddress}, ${address.addressLocality}, CA`,audiences:['unspecified'],ageLabel:'来源未注明适合年龄',priceKind:'unknown',priceLabel:'来源未注明',booking:'unknown',status:'scheduled'};
 conditions(e,title,copy,price,await text(h,kind==='la'?'.module-intro .lacma-button':'.eventcard-wrapper-text a:not(.share--links-link)'));
 if(/EventCancelled$/.test(data.eventStatus??''))e.status='cancelled';
 const row=resource(kind==='la'?'lacma-events':'sfmoma-events',url,title,e,kind==='la'?'los-angeles':'bay-area');row.sourceRecordId=`${url}#${start}`;if(end)row.exactEndAt=end;
 if(venueConflict)row.warnings.push('conflicting_event_details');
 row.conditions+='\n'+price+'\n'+copy;row.eligibility=e.ageLabel;
 if(/members?[- ]only|only (?:for|to) members/i.test(price+' '+copy))row.eligibility+=' · 仅限会员；请查看官方条件';
 else if(/free for members/i.test(price))row.eligibility+=' · 会员免费优惠；非会员及同行宾客资格请查看官方条件';
 row.evidence='Official visible calendar and linked detail; identity, local date/time and physical location compared with structured metadata. No inferred recurrence or ticket inventory access.';
 return end?Date.parse(end)>now.getTime()?row:null:day>=dailyLocalDate(now)?row:null;
}
export async function parseLacmaEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('LACMA detail context required');
 const found=await cards(body,'.card-event',{title:{selector:'.card-event__name'},url:{selector:'.card-event__name a',attr:'href'},label:{selector:'.card-event__date'},venue:{selector:'.card-event__location'}});
 if(!found.length||found.length>150)throw new Error('LACMA calendar structure changed');
 const rows:Resource[]=[],seen=new Set<string>();let requests=0;
 for(const r of found){r.title=compact(r.title);if(seen.has(r.title))continue;if(requests===12)break;official(r.url,'la');requests++;
  const row=await parseDetail((await context.get(r.url)).body,r,'la',now);if(row){seen.add(r.title);rows.push(row);}}
 return rows;
}
export async function parseSfmomaEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('SFMOMA detail context required');
 const found=await cards(body,'.archive--grid-wrapper-grid-item',{title:{selector:'.archive--grid-wrapper-grid-item-text-title'},url:{selector:'a',attr:'href'},label:{selector:'.archive--grid-wrapper-grid-item-text-subtitle'}});
 if(!found.length||found.length>100)throw new Error('SFMOMA calendar structure changed');
 const rows:Resource[]=[],seen=new Set<string>();
 for(const r of found){r.title=compact(r.title);official(r.url,'sf');if(seen.has(r.url)||/^FOG Design\+Art/.test(r.title))continue;if(seen.size===12)break;seen.add(r.url);
  const row=await parseDetail((await context.get(r.url)).body,r,'sf',now);if(row)rows.push(row);}
 return rows;
}
