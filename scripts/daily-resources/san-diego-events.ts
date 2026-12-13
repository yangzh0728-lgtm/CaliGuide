import {cards,audience,losAngelesTime,resource,type EventContext} from './events';
import {select,clean} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';

export const sanDiegoUrls={fleet:'https://www.fleetscience.org/events'};
const origin='https://www.fleetscience.org';
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function official(value:string):string {
 const u=new URL(value,origin);
 if(u.origin!==origin||u.username||u.password||u.port||u.search||u.hash||!/^\/events\/[a-z0-9-]+$/.test(u.pathname))throw new Error('Fleet detail URL outside approved event paths');
 return u.href;
}
function stamp(value:string|null):string {
 const m=value?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):00$/);
 if(!m||!Number.isFinite(Date.parse(m[1]))||new Date(m[1]).toISOString().slice(0,10)!==m[1]||+m[2]>23||+m[3]>59)throw new Error('Fleet explicit event date/time missing or invalid');
 return losAngelesTime(m[1],`${m[2]}:${m[3]}`);
}
function clock(hour:string,minute:string,meridiem:string):string {
 if(+hour<1||+hour>12||+minute>59)throw new Error('Fleet visible clock invalid');
 return `${String(+hour%12+(meridiem.toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${minute}`;
}
function checkVisible(label:string,start:string,end:string):boolean {
 const m=label.trim().match(/^([A-Z][a-z]{2})\s+(\d{1,2})\s+at\s+(.+)$/);
 if(!m||months.indexOf(m[1])+1!==+start.slice(5,7)||+m[2]!==+start.slice(8,10))throw new Error('Fleet visible date conflicts with calendar metadata');
 if(/^All day$/i.test(m[3])){
  if(start.slice(0,10)!==end.slice(0,10)||start.slice(11,16)!=='00:00'||end.slice(11,16)!=='23:59')throw new Error('Fleet all-day placeholder conflicts');return true;
 }
 const t=m[3].replace(/\s/g,'').match(/^(\d{1,2}):(\d{2})(am|pm)?[–—-](\d{1,2}):(\d{2})(am|pm)$/i);
 if(!t||start.slice(0,10)!==end.slice(0,10)||clock(t[1],t[2],t[3]||t[6])!==start.slice(11,16)||clock(t[4],t[5],t[6])!==end.slice(11,16))throw new Error('Fleet visible time conflicts with calendar metadata');
 return false;
}
function listHasTime(labels:string,start:string):boolean {
 return labels.split('\n').some(line=>{
  const m=line.trim().match(/^([A-Z][a-z]{2})\s+(\d{1,2})\s*@\s*(\d{1,2}):(\d{2})(am|pm)$/i);
  return m&&months.indexOf(m[1])+1===+start.slice(5,7)&&+m[2]===+start.slice(8,10)&&clock(m[3],m[4],m[5])===start.slice(11,16);
 });
}
const compact=(text:string)=>clean(text).replace(/\s+/g,' ').trim();
const relevant=/\b(?:ages?|years? old|senior|families|children|all ages|admission|free|members?|tickets?|register|registration|reservations?|booking|waiver|parking|closed|closures|late entry|hours|stroller|headsets|additional visitors|annual explorer pass|discount|fee|cost|\$)\b/i;

export async function parseFleetEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]> {
 if(!context)throw new Error('Fleet detail fetch context required');
 const listing=await cards(body,'.group-wrapper',{title:{selector:'.item-title'},url:{selector:'.item-title a',attr:'href'},times:{selector:'.upnext'},teaser:{selector:'.teaser'}});
 if(!listing.length||listing.length>100)throw new Error('Fleet calendar list structure or bound changed');
 const unique=new Map<string,typeof listing[number]>();
 for(const card of listing){if(!card.title||!card.times)throw new Error('Fleet calendar identity/time missing');const url=official(card.url);if(unique.has(url))throw new Error('Fleet duplicate program URL');unique.set(url,card);}
 const result:Resource[]=[];
 for(const [url,card] of [...unique].slice(0,12)){
  const html=(await context.get(url)).body;
  const title=await select(html,'#block-flt2021-content h1');
  if(title.length!==1||compact(title[0].text)!==compact(card.title))throw new Error(`Fleet detail title conflict: ${url}`);
  // Only direct program paragraphs/list terms: nested accordion tours may have different ages and venues.
  const paragraphs=await select(html,'#block-flt2021-content .field--name-body > p, #block-flt2021-content .field--name-body > ul > li');
  if(!paragraphs.length)throw new Error(`Fleet program terms structure changed: ${url}`);
  const facts=paragraphs.map(p=>compact(p.text)).filter(Boolean);
  const terms=facts.filter(p=>relevant.test(p));
  const programTerms=terms.join('\n');
  const found=await cards(html,'.view-dates-and-times-eva .views-row',{
   title:{selector:'.views-field-field-subtitle'},time:{selector:'.views-field-field-date-and-time-new'},description:{selector:'.views-field-body'},ticket:{selector:'.views-field-field-rsvp-ticket-link'},waiver:{selector:'.views-field-field-waiver-required-1'},status:{selector:'.views-field-nothing-2'},
   outlook:{selector:'a[href^="https://outlook.live.com/calendar/"]',attr:'href'},google:{selector:'a[href^="https://www.google.com/calendar/r/eventedit"]',attr:'href'},
  });
  const classes=await select(html,'.view-dates-and-times-eva .views-row',['class']);
  if(!found.length||found.length>100||classes.length!==found.length)throw new Error(`Fleet explicit occurrences missing or bound changed: ${url}`);
  const occurrences:Resource[]=[];
  const unlistedDates:string[]=[];
  for(const [index,r] of found.entries()){
   if(!r.title||!r.outlook||!r.google)throw new Error(`Fleet occurrence identity/calendar links missing: ${url}`);
   // These URLs are data embedded by the official page. No Google/Outlook/ticket requests are made.
   const outlook=new URL(r.outlook),google=new URL(r.google);
   if(outlook.origin!=='https://outlook.live.com'||outlook.pathname!=='/calendar/0/deeplink/compose'||google.origin!=='https://www.google.com'||google.pathname!=='/calendar/r/eventedit')throw new Error('Fleet calendar link structure changed');
   const venue=compact(outlook.searchParams.get('location')??'');
   // Offsite events need their own venue/age review; this adapter only covers the museum.
   if(!/^Fleet Science Center,?\s+1875 El Prado,?\s+San Diego,?\s+(?:California|CA)\s+92101$/.test(venue))continue;
   const start=stamp(outlook.searchParams.get('startdt')),end=stamp(outlook.searchParams.get('enddt'));
   if(Date.parse(end)<=Date.parse(start))throw new Error('Fleet reversed times');
   const googleStamp=(value:string)=>value.slice(0,19).replace(/[-:]/g,'')+(value.endsWith('-07:00')?'PDT':'PST');
   const expectedDates=`${googleStamp(start)}/${googleStamp(end)}`;
   const dates=google.searchParams.get('dates');
   if(dates!==expectedDates)throw new Error(`Fleet calendar dates conflict at ${url}: Google ${dates}, Outlook ${expectedDates}`);
   const subject=compact(outlook.searchParams.get('subject')??'');
   if(subject!==compact(r.title))throw new Error(`Fleet calendar title conflict at ${url}: Outlook "${subject}", listing "${compact(r.title)}"`);
   const allDay=checkVisible(r.time,start,end);
   if((allDay?start.slice(0,10)<dailyLocalDate(now):Date.parse(end)<=now.getTime()))continue;
   if(!listHasTime(card.times,start)){
    unlistedDates.push(start.slice(0,10));
    continue;
   }
   const rowText=[r.title,r.description,r.status,r.ticket,classes[index].attrs.class].join('\n');
   const status:DailyEvent['status']=/\bcancel[le]+d\b/i.test(rowText)?'cancelled':/\bsold[ -]out\b|\bwaitlist\b/i.test(rowText)?'sold_out':/registration[ -]closed|\bclosed\b/i.test(classes[index].attrs.class??'')||/registration (?:is )?closed/i.test(r.status)?'registration_closed':'scheduled';
   const ageFacts=[card.teaser,...facts.filter(p=>/\ball ages\b|\bfamilies are welcome\b|\b(?:ages?|children|teens?|adults|seniors)\b/i.test(p))].filter(p=>/\ball ages\b|\bfamilies\b|\b(?:ages?|children|teens?|adults|seniors)\b/i.test(p));
   const ageLabel=ageFacts.join(' · ')||'来源未注明适合年龄';
   let audiences=audience(ageLabel);
   if(/seniors?\s+65\s+(?:and (?:better|older|over)|\+)/i.test(ageLabel))audiences=['seniors'];
   const priceTerms=terms.filter(p=>/\b(?:free|admission|members?|discount|fee|cost)\b|\$\s*\d/i.test(p));
   const priceLabel=priceTerms.join('\n')||'来源未注明活动费用；入馆门票及活动票价请查看官方详情';
   const conditional=/\bfree\b/i.test(priceLabel)&&/\b(?:members?|adventurer|one visitor|additional visitors|with general admission|with paid admission|with admission|Senior Monday ticket)\b/i.test(priceLabel);
   const free=!conditional&&/\bFree Museum Admission\b|\bfree admission\b|\badmission is free\b/i.test(priceLabel);
   const priceKind:DailyEvent['priceKind']=conditional?'mixed':free?'free':/\$\s*\d/.test(priceLabel)?'paid':'unknown';
   const booking:DailyEvent['booking']=/no (?:advance )?(?:registration|reservation) (?:is )?required/i.test(programTerms)?'not_required':/(?:registration|reservation|booking) (?:is )?required/i.test(programTerms)?'required':r.ticket?'recommended':'unknown';
   const e:DailyEvent={date:start.slice(0,10),startsAt:allDay?null:start,endsAt:allDay?null:end,timeLabel:r.time,audiences,ageLabel,venue,priceKind,priceLabel,booking,status};
   const row=resource('fleet-events',url,r.title===card.title?r.title:`${card.title} · ${r.title}`,e,'san-diego');
   row.sourceRecordId=`${url}#${start}`;
   row.conditions+='\n'+[r.description,...terms,r.waiver].filter(Boolean).join('\n');
   row.evidence='Official Fleet current calendar and same-host details. Visible dates/times matched against embedded Google and Outlook calendar values; external calendar and ticket URLs not fetched. On-site San Diego venue only. Source age/fee scope preserved; no account or reservation checks.';
   occurrences.push(row);
  }
  // The index can show just the next date of a longer program. Later detail-only dates stay out.
  const lastListedDate=occurrences.map(row=>row.event!.date).sort().at(-1);
  if(unlistedDates.some(day=>!lastListedDate||day<=lastListedDate))throw new Error(`Fleet list/detail time conflict: ${url}`);
  occurrences.sort((a,b)=>(a.event!.startsAt??a.event!.date).localeCompare(b.event!.startsAt??b.event!.date));
  result.push(...occurrences.slice(0,3));
 }
 return result;
}
