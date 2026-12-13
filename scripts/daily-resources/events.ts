import type { DailyRegion } from '../../src/lib/dailyResources';
import {clean,plainText,select} from './html';
import type {Resource} from './model';
import {dailyLocalDate,validDailyEvent,type DailyEvent,type EventAudience} from '../../src/lib/dailyResources';
export const eventUrls={sfpl:'https://sfpl.org/events',petersen:'https://petersen.org/pages/all-museum-events'};
export interface EventContext {get:(url:string)=>Promise<{body:string}>}
type Card=Record<string,string>;
interface Element {getAttribute(k:string):string|null;onEndTag(cb:()=>void):void}
interface Rewriter {on(selector:string,handler:{element:(e:Element)=>void}):Rewriter;onDocument(h:{text:(c:{text:string})=>void}):Rewriter;transform(r:Response):Response}
export async function cards(html:string,selector:string,fields:Record<string,{selector:string;attr?:string}>):Promise<Card[]>{
 const Constructor=(globalThis as unknown as {HTMLRewriter:new()=>Rewriter}).HTMLRewriter;
 const rows:Card[]=[];let current:Card|null=null;const active=new Set<{row:Card;key:string}>();
 const parser=new Constructor().on(selector,{element(e){const row:Card={};for(const a of ['data-date','data-free','data-sold-out'])row[a]=e.getAttribute(a)??'';rows.push(row);current=row;e.onEndTag(()=>{current=null;});}});
 for(const [key,f] of Object.entries(fields))parser.on(`${selector} ${f.selector}`,{element(e){if(!current)return;const row=current;
  if(f.attr){row[key]=e.getAttribute(f.attr)??'';return;}
  row[key]=(row[key]??'')+'\n';const entry={row,key};active.add(entry);e.onEndTag(()=>active.delete(entry));
 }});
 await parser.onDocument({text(c){for(const a of active)a.row[a.key]+=c.text;}}).transform(new Response(html)).text();
 return rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,clean(v)])));
}
export function losAngelesTime(date:string,time:string):string{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)||!Number.isFinite(Date.parse(date)))throw new Error('Invalid event date/time');
 const probe=new Date(`${date}T12:00:00Z`);
 const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',timeZoneName:'shortOffset'}).formatToParts(probe).find(p=>p.type==='timeZoneName')?.value;
 const offset=zone==='GMT-7'?'-07:00':zone==='GMT-8'?'-08:00':null;
 if(!offset)throw new Error('Unsupported source timezone');
 const result=`${date}T${time}:00${offset}`;if(!Number.isFinite(Date.parse(result)))throw new Error('Invalid event time');return result;
}
function timeRange(label:string,date:string):[string|null,string|null]{
 const m=label.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
 if(!m)return [null,null];
 const convert=(h:string,min:string,ap:string)=>`${String(Number(h)%12+(ap.toUpperCase()==='PM'?12:0)).padStart(2,'0')}:${min??'00'}`;
 return [losAngelesTime(date,convert(m[1],m[2],m[3])),losAngelesTime(date,convert(m[4],m[5],m[6]))];
}
export function audience(label:string):EventAudience[]{
 const result:EventAudience[]=[];
 if(/all ages/i.test(label))result.push('all-ages');
 if(/babies|toddlers|preschool|elementary|families|family|children|kids|birth to|grade school|tweens/i.test(label))result.push('children');
 if(/teen|middle school|high school/i.test(label))result.push('teens');
 if(/adults/i.test(label))result.push('adults');
 if(/older adults|senior|60\+/i.test(label))result.push('seniors');
 return result.length?result:['unspecified'];
}
export function resource(sourceId:string,url:string,title:string,event:DailyEvent,region:DailyRegion):Resource{
 if(!title||!validDailyEvent(event))throw new Error(`Invalid event fields: ${title}`);
 return {sourceId,sourceRecordId:`${url}#${event.date}`,sourceUrl:url,redemptionUrl:url,category:'events',regions:[region],title,address:event.venue||null,event,
 schedule:null,eligibility:event.ageLabel||null,conditions:'请在出发前查看主办方活动页，确认预约、余位、无障碍条件及临时调整。',validFrom:event.date,validTo:event.endsAt?dailyLocalDate(new Date(event.endsAt)):event.endDate??event.date,
 warnings:[],evidence:'Official public event calendar; explicit dates and audience preserved. Booking availability not tested.'};
}
export async function parseSfplEvents(body:string):Promise<Resource[]>{
 const free=/All programs and events are free and open to the public\./i.test(plainText(body));
 const found=await cards(body,'article.event--teaser',{title:{selector:'.event__title'},url:{selector:'.event__title a',attr:'href'},time:{selector:'time',attr:'datetime'},timeLabel:{selector:'time'},ages:{selector:'.event__audience'},venue:{selector:'.location--short-label, .event__location--short-label'}});
 if(!found.length)throw new Error('SFPL calendar structure missing');
 return found.map(r=>{
  const url=new URL(r.url,'https://sfpl.org');if(url.origin!=='https://sfpl.org'||!url.pathname.startsWith('/events/'))throw new Error('Unexpected SFPL event URL');
  const [startsAt,endsAt]=r.time.split('/');const date=startsAt.slice(0,10);
  const event:DailyEvent={startsAt,endsAt,date,timeLabel:r.timeLabel,audiences:audience(r.ages+' '+(/older adults|60\+/i.test(r.title)?r.title:'')),ageLabel:r.ages,venue:`SFPL · ${r.venue||'请查看活动页确认地点'}`,priceKind:'unknown',priceLabel:'活动列表未注明，请查看详情',booking:'unknown',status:/cancelled|canceled/i.test(r.title)?'cancelled':'scheduled'};
  if(free){event.priceKind='free';event.priceLabel='免费（图书馆活动日历说明）';}
  return resource('sfpl-events',url.href,r.title,event,'bay-area');
 });
}
async function checkPetersenAdmission(row:Resource,detail:string){
 const e=row.event!;
 const [heading]=await select(detail,'.event-detail__hero-title');
 const fields=await cards(detail,'.event-detail__info-item',{label:{selector:'.event-detail__info-label'},value:{selector:'.event-detail__info-value'}});
 const info=Object.fromEntries(fields.map(f=>[f.label,f.value]));
 const expectedDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'long',day:'numeric',year:'numeric'}).format(new Date(e.date+'T12:00:00Z'));
 if(!heading||!info.Date||!info.Time||!info.Price||!info.Location)throw new Error('Petersen detail fields missing');
 if(heading.text!==row.title||info.Date!==expectedDate||info.Location!==e.venue||info.Price!=='Free'||info.Time!==e.timeLabel){
  row.warnings.push('conflicting_event_details');return;
 }
 const paragraphs=await select(detail,'.event-detail__description p, .event-detail__description h6');
 const description=paragraphs.map(p=>p.text).join('\n');
 const restricted=/free with (?:the )?purchase of (?:museum )?admission|general admission is required/i.test(description);
 if(restricted){
  e.priceKind='mixed';e.priceLabel='活动不另收费，须购买或持有有效入馆门票';
 }else if(/free and open to (?:the public|the community)/i.test(description)&&!/(?:free for members|members only|members-only|with admission)/i.test(description)){
  e.priceKind='free';e.priceLabel='活动免费，对公众开放';
 }
 const age=description.match(/\bages (\d+\s*[-–]\s*\d+|\d+\+)/i);
 if(age){
  e.ageLabel=age[0];row.eligibility=age[0];
  const upper=age[1].match(/[-–]\s*(\d+)$/);
  if(upper&&Number(upper[1])<13)e.audiences=['children'];
 }
 if(/no registration is required/i.test(description))e.booking='not_required';
 const restrictions=description.split(/(?<=[.!?])\s+|\n/).filter(line=>
  /admission|ages\s+\d|guardians?|registration|required|first.come|availability lasts|members? only/i.test(line));
 if(restrictions.length)row.conditions+='\n'+restrictions.join('\n');
 const schedule=await select(detail,'.event-detail__extras-block--schedule p');
 for(const part of schedule){
  // A standalone operating interval is comparable; a list of subactivities is not.
  if(!/^\d{1,2}(?::\d{2})?\s*(?:AM|PM)\s*[–—-]\s*\d{1,2}(?::\d{2})?\s*(?:AM|PM)$/i.test(part.text))continue;
  const [start,end]=timeRange(part.text,e.date);
  if(start!==e.startsAt||end!==e.endsAt){row.warnings.push('conflicting_event_details');break;}
 }
}
export async function parsePetersenEvents(body:string,context?:EventContext):Promise<Resource[]>{
 const found=await cards(body,'article.events-v2__card',{title:{selector:'.events-v2__card-title'},url:{selector:'.events-v2__card-cta',attr:'href'},meta:{selector:'.events-v2__card-meta-row span'}});
 if(!found.length)throw new Error('Petersen calendar structure missing');
 const rows:Resource[]=[];let detailCount=0;
 for(const r of found){
  if(!r.url)continue;const url=new URL(r.url,'https://petersen.org');
  if(url.origin!=='https://petersen.org'||!url.pathname.startsWith('/pages/petersen-event/'))continue;
  const date=r['data-date'];const lines=r.meta.split('\n');const timeLabel=lines.find(l=>/\d.*(?:AM|PM)/i.test(l))??'时间未注明';const [startsAt,endsAt]=timeRange(timeLabel,date);
  const event:DailyEvent={date,startsAt,endsAt,timeLabel,audiences:['unspecified'],ageLabel:'来源列表未注明适合年龄',venue:lines.at(-1)||'Petersen Automotive Museum',priceKind:'unknown',priceLabel:r['data-free']==='true'?'日历标注活动免费；入馆费用和适用条件待确认':'请查看活动票价；未标为免费',booking:'unknown',status:r['data-sold-out']==='true'?'sold_out':/cancelled|canceled/i.test(r.title)?'cancelled':'scheduled'};
  if(!['Petersen Automotive Museum','Entire Museum','Penthouse','Discovery Center'].includes(event.venue))continue;
  if(/MEMBERS ONLY/i.test(r.title)){event.priceKind='mixed';event.priceLabel='会员专属；需有效会员，活动日历标注不另收活动费';}
  // This featured source has explicit family/price terms on a separate official page.
  // Failure propagates so old evidence is retained without renewing its check time.
  if(url.pathname==='/pages/petersen-event/stem-nights'&&context){
   const detail=(await context.get(url.href)).body;const text=plainText(detail);
   const detailDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'long',month:'long',day:'numeric'}).format(new Date(`${date}T12:00:00Z`));
   if(!/STEM Night/i.test(text)||!text.includes(`${detailDate} | ${timeLabel}`))throw new Error('STEM event detail conflicts with calendar');
   if(/families of all ages/i.test(text)){event.audiences=['all-ages'];event.ageLabel='全年龄家庭';}
   const prices=await select(detail,'.experience-tickets__price');
   if(prices.length===1&&/\$\s*\d/.test(prices[0].text)){event.priceKind=/under 4.*free/i.test(text)?'mixed':'paid';event.priceLabel=prices[0].text+(event.priceKind==='mixed'?'；4 岁以下免费':'');}
   if(/Get Tickets Today|Secure your spot/i.test(text))event.booking='recommended';
  }
  const row=resource('petersen-events',url.href,r.title,event,'los-angeles');
  if(context&&r['data-free']==='true'&&event.priceKind==='unknown'&&event.status==='scheduled'&&detailCount<12&&url.pathname!=='/pages/petersen-event/stem-nights'){
   detailCount++;
   await checkPetersenAdmission(row,(await context.get(url.href)).body);
  }
  if(/MEMBERS ONLY/i.test(r.title))row.eligibility='仅限有效 Petersen 会员；年龄条件请查看主办方详情。';
  rows.push(row);
 }
 return rows;
}
