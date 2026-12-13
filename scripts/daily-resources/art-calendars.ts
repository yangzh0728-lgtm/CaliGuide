import {cards,audience,resource,losAngelesTime,type EventContext} from './events';
import {clean,select} from './html';
import type {DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';
export const artUrls={hammer:'https://hammer.ucla.edu/programs-events',omca:'https://museumca.org/events/'};
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function validDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new Error('Invalid art event date');return value;
}
function official(value:string,base:string,path:string){
 const u=new URL(value,base);if(u.origin!==new URL(base).origin||u.username||u.password||u.port||!u.pathname.startsWith(path))throw new Error('Unexpected art event URL');return u.href;
}
function clock(h:string,m:string|undefined,ap:string){
 if(+h<1||+h>12||+(m??0)>59)throw new Error('Invalid art event time');return `${String(+h%12+(ap.toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${m??'00'}`;
}
function time(value:string){const m=value.match(/(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);if(!m)throw new Error('Art event time missing');return clock(m[1],m[2],m[3]);}
function writtenDate(value:string,year:string){
 const m=value.match(/\b([A-Z][a-z]+)\s+(\d{1,2})(?:,\s*(\d{4}))?\b/);const month=m?months.indexOf(m[1].slice(0,3)):-1;
 if(!m||month<0)throw new Error('Art event date missing');return validDate(`${m[3]??year}-${String(month+1).padStart(2,'0')}-${m[2].padStart(2,'0')}`);
}
function status(title:string):DailyEvent['status']{return /cancelled|canceled/i.test(title)?'cancelled':/sold out|fully booked/i.test(title)?'sold_out':/registration closed/i.test(title)?'registration_closed':'scheduled';}
function base(date:string,venue:string):DailyEvent{return {date:validDate(date),startsAt:null,endsAt:null,timeLabel:'时间请查看官方详情',audiences:['unspecified'],ageLabel:'来源未注明适合年龄',venue,priceKind:'unknown',priceLabel:'活动及入馆费用请查看官方详情',booking:'unknown',status:'scheduled'};}
function age(e:DailyEvent,text:string){
 const range=text.match(/(?:students |children |kids )?ages?\s+(\d{1,2})\s*[-–]\s*(\d{1,2})/i);
 if(range){e.ageLabel=range[0];const min=+range[1],max=+range[2];if(min>max)throw new Error('Reversed art event ages');e.audiences=[];if(min<13)e.audiences.push('children');if(min<=17&&max>=13)e.audiences.push('teens');if(max>=18)e.audiences.push('adults');return;}
 const labels=text.match(/all ages|family|families|kids|children|teens|adults|seniors/gi);
 if(labels){e.ageLabel=[...new Set(labels)].join(' · ');e.audiences=/all ages/i.test(e.ageLabel)?['all-ages']:audience(e.ageLabel);}
}
export async function parseHammerEvents(body:string,context?:EventContext):Promise<Resource[]>{
 if(!context)throw new Error('Hammer detail context required');
 const anchors=await cards(`<div class="hammer-calendar-root">${body}</div>`,'.hammer-calendar-root',{value:{selector:'input[name="start_date"]',attr:'value'}});const anchor=anchors[0]?.value?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 if(anchors.length!==1 || (!anchor && anchors[0]?.value!=='Today'))throw new Error('Hammer calendar year missing');
 const anchorDate=anchor ? validDate(`${anchor[3]}-${anchor[1].padStart(2,'0')}-${anchor[2].padStart(2,'0')}`) : null;
 const found=await cards(body,'article',{url:{selector:'a.result-item--program',attr:'href'},title:{selector:'h3.result-item__title'},when:{selector:'.result-item__occurrence'},categories:{selector:'.category'}});
 const listings=found.filter(r=>r.url);if(!listings.length||listings.length>12)throw new Error('Hammer calendar structure or request bound changed');
 const rows:Resource[]=[];
 for(const r of listings){
  const url=official(r.url,artUrls.hammer,'/programs-events/');
  const html=(await context.get(url)).body;
  const title=(await select(html,'.page__top--program h1'))[0]?.text;
  const occurrence=(await select(html,'.page__top--program .occurrence'))[0]?.text;
  if(title!==r.title||!occurrence)throw new Error('Hammer detail title or occurrence conflict');
  // Some calendars show only “Today”. A recurring detail without a year cannot anchor that listing.
  const detailYear=occurrence.match(/\b[A-Z][a-z]+\s+\d{1,2},\s*(\d{4})\b/)?.[1];
  const year=anchor?.[3] ?? detailYear;
  if(!year)continue;
  const day=writtenDate(r.when,year);
  if(anchorDate && day<anchorDate)throw new Error('Hammer occurrence precedes calendar anchor; year requires review');
  const weekday=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'America/Los_Angeles'}).format(new Date(`${day}T12:00:00Z`));if(!r.when.startsWith(weekday+' '))throw new Error('Hammer calendar weekday conflict');
  const e=base(day,'Hammer Museum · 10899 Wilshire Blvd., Los Angeles');e.startsAt=losAngelesTime(day,time(r.when));e.timeLabel=r.when;e.status=status(r.title);
  const dated=/\b\d{4}\b/.test(occurrence);
  if(dated){if(writtenDate(occurrence,year)!==day||time(occurrence)!==time(r.when))throw new Error('Hammer detail date/time conflicts with calendar');}
  else {
   const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
   const week=new Date(`${day}T12:00:00Z`).getUTCDay();if(!occurrence.toLowerCase().includes(days[week].toLowerCase()))throw new Error('Hammer recurrence weekday conflict');
   const range=occurrence.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
   const start=range?clock(range[1],range[2],range[3]??range[6]):time(occurrence);
   if(start!==time(r.when))throw new Error('Hammer recurrence time conflict');
   if(range){e.endsAt=losAngelesTime(day,clock(range[4],range[5],range[6]));e.timeLabel+=` · ${occurrence}`;}
  }
  const paragraphs=(await select(html,'.page__content .field--name-field-paragraph-text')).map(x=>x.text).join('\n');
  const credits=(await select(html,'.page__content .field--name-field-program-credit p')).map(x=>x.text).join('\n');
  const ticket=credits.match(/Ticketing:\s*([\s\S]*?)(?=\n(?:Member Benefit|Parking|Press|Read our)|$)/i)?.[1]?.trim();
  if(!ticket)throw new Error('Hammer ticket conditions missing');
  if(/(?:this (?:event|program)|event|program) (?:has been |is )cancel(?:led|ed)/i.test(paragraphs+' '+ticket))e.status='cancelled';
  else if(/tickets (?:are )?sold out|fully booked/i.test(ticket))e.status='sold_out';
  else if(/registration (?:is )?closed/i.test(ticket))e.status='registration_closed';
  // Scope ages to activity copy and ticketing; museum-wide accessibility boilerplate is not an age recommendation.
  const explicitAges=paragraphs.match(/(?:for (?:visitors of all ages|families(?: of all ages)?|children|kids|teens|adults|seniors)|(?:students |children |kids )?ages?\s+\d{1,2}\s*[-–]\s*\d{1,2})/gi)?.join(' · ')??'';
  age(e,explicitAges+'\n'+ticket);if(e.audiences[0]==='unspecified')age(e,r.categories);
  const paid=paragraphs.match(/\$\d+(?:\.\d+)?\s+Hammer members\s*\|\s*\$\d+(?:\.\d+)?\s+general admission/i);
  if(paid){e.priceKind='paid';e.priceLabel=paid[0];e.booking='required';}
  else if(/(?:free (?:program|collaborative workshops)|Admission to Archive screenings at the Hammer is free|Attendance is free)/i.test(ticket)){e.priceKind='free';e.priceLabel='活动免费；停车等费用另计';}
  if(/Reservations encouraged/i.test(ticket))e.booking='recommended';
  else if(/not ticketed/i.test(ticket))e.booking='not_required';
  else if(/pick up your ticket|pick up your ticket\(s\)/i.test(ticket))e.booking='required';
  const row=resource('hammer-events',url,r.title,e,'los-angeles');row.sourceRecordId=`${url}#${e.startsAt}`;
  const guardian=paragraphs.match(/Children must be accompanied by guardians at all times\.?/i)?.[0];
  row.conditions+=`\nTicketing: ${ticket}`+(guardian?`\n${guardian}`:'');if(guardian)row.eligibility+=` · ${guardian}`;
  const memberBenefit=credits.match(/(?:^|\n)(Member Benefit:[^\n]+)/i)?.[1];
  if(memberBenefit)row.conditions+='\n'+memberBenefit;
  if(/Members/i.test(r.categories)){row.eligibility+='；会员活动，需确认有效会员资格';if(e.priceKind==='free'){e.priceKind='mixed';e.priceLabel='会员活动，参加资格及额外费用请查看详情';}}
  rows.push(row);
 }
 return rows;
}
export async function parseOmcaEvents(body:string):Promise<Resource[]>{
 const found=await cards(body,'article.tribe-events-calendar-list__event',{title:{selector:'.tribe-events-calendar-list__event-title-link'},url:{selector:'.tribe-events-calendar-list__event-title-link',attr:'href'},date:{selector:'time.tribe-events-calendar-list__event-datetime',attr:'datetime'},start:{selector:'.tribe-event-date-start'},endDate:{selector:'.tribe-event-date-end'},endTime:{selector:'.tribe-event-time'},tags:{selector:'.tribe-event-categories li'},venue:{selector:'.tribe-events-calendar-list__event-venue'},description:{selector:'.tribe-events-calendar-list__event-description'},price:{selector:'.tribe-events-c-small-cta__price'}});
 if(!found.length||found.length>30)throw new Error('OMCA visible calendar structure changed');
 const rows:Resource[]=[];
 for(const r of found){
  // Shopping sales and cross-museum membership benefits belong in the benefits pipeline.
  if(/\bMember Shop Sale\b|\bMember Bonus Reciprocity\b/i.test(r.title))continue;
  const url=official(r.url,artUrls.omca,'/event/');const day=validDate(r.date);
  if(writtenDate(r.start,day.slice(0,4))!==day)throw new Error('OMCA date conflicts with calendar');
  if(!r.venue){console.warn(`Skipping OMCA event without a listed venue: ${url} (${day})`);continue;}
  const venue=clean(r.venue).replace(/\n/g,' · ');
  if(!/\bOMCA (?:campus|Great Hall|Gallery of California (?:History|Art|Natural Sciences))\b/.test(venue)&&!/(?:Oakland|San Francisco), California/.test(venue))throw new Error('OMCA venue requires review');
  const e=base(day,venue);e.status=status(r.title);e.timeLabel=[r.start,r.endDate||r.endTime].filter(Boolean).join(' – ');
  if(/\d\s*(?:am|pm)\b/i.test(r.start)){
   e.startsAt=losAngelesTime(day,time(r.start));
   if(r.endDate){e.endDate=writtenDate(r.endDate,day.slice(0,4));if(/\d\s*(?:am|pm)\b/i.test(r.endDate))e.endsAt=losAngelesTime(e.endDate,time(r.endDate));}
   else if(r.endTime)e.endsAt=losAngelesTime(day,time(r.endTime));
  }else if(r.endDate)e.endDate=writtenDate(r.endDate,day.slice(0,4));
  if(e.endDate&&e.endDate<day)throw new Error('OMCA reversed date range');
  age(e,r.tags);const member=/Free for Members|Member Benefit|Members Only/i.test(r.price)||/^Member Tours:/i.test(r.title);
  if(member){e.priceKind='mixed';e.priceLabel=r.price||'会员活动，需有效会员资格';}
  else if(/Admission ticket required/i.test(r.price)){e.priceKind='paid';e.priceLabel=r.price;}
  else if(/^Free$/i.test(r.price)||(!r.price&&r.tags.split(/\n/).some(v=>v.trim()==='Free'))){e.priceKind='free';e.priceLabel='活动免费；入馆及其他费用请查看主办方说明';}
  else if(/^\$\d/.test(r.price)){e.priceKind='paid';e.priceLabel=r.price;}
  else if(r.price)e.priceLabel=r.price;
  const row=resource('omca-events',url,r.title,e,'bay-area');row.sourceRecordId=`${url}#${e.startsAt??day}`;
  if(member)row.eligibility+='；仅限有效会员，详见主办方条件';
  row.conditions+=' 仅采集当前列表场次；报名、余位和费用包含范围以官方详情为准。';rows.push(row);
 }
 return rows;
}
