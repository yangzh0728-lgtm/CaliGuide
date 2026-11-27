import {cards,resource,audience,losAngelesTime,type EventContext} from './events';
import {select,clean} from './html';
import {dailyLocalDate,type DailyEvent} from '../../src/lib/dailyResources';
import type {Resource} from './model';

export const musicCommunityUrls={laPhil:'https://www.laphil.com/education-and-community/community-programs-and-partnerships/neighborhood-concerts',asianArt:'https://calendar.asianart.org/'};
const compact=(s:string)=>clean(s).replace(/\s+/g,' ').trim();
const texts=async(h:string,s:string)=>(await select(h,s)).map(r=>compact(r.text));
const text=async(h:string,s:string)=>compact((await texts(h,s)).join(' '));
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const weekdays=['sun','mon','tue','wed','thu','fri','sat'];
function official(value:string,host:string,pattern:RegExp,query=false){
 const u=new URL(value,`https://${host}`);
 if(u.origin!==`https://${host}`||u.username||u.password||u.port||u.hash||!pattern.test(u.pathname)||u.search&&(!query||u.pathname!=='/'||!/^\?p=\d+$/.test(u.search)))throw new Error('Unexpected music/community source URL');
 if(u.pathname==='/'&&!u.search)throw new Error('Missing event detail URL');return u.href;
}
function localStart(label:string,year:number){
 const normalized=compact(label).replace(/\s*\/\s*/g,' ');
 const m=normalized.match(/^(Sun\w*|Mon\w*|Tue\w*|Wed\w*|Thu\w*|Fri\w*|Sat\w*),?\s+([a-z]+)\s+(\d{1,2})(?:,?\s+(20\d{2}))?,?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
 if(!m)throw new Error('Music/community visible time structure changed');
 const month=months.indexOf(m[2].slice(0,3).toLowerCase())+1;if(!month||+m[5]<1||+m[5]>12||+(m[6]??0)>59)throw new Error('Invalid music/community date/time');
 const day=`${m[4]??year}-${String(month).padStart(2,'0')}-${m[3].padStart(2,'0')}`;
 if(!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||weekdays[new Date(day+'T12:00:00Z').getUTCDay()]!==m[1].slice(0,3).toLowerCase())throw new Error('Music/community year or weekday conflict');
 return losAngelesTime(day,`${String(+m[5]%12+(m[7].toLowerCase()==='pm'?12:0)).padStart(2,'0')}:${m[6]??'00'}`);
}
function event(start:string,label:string,venue:string):DailyEvent{return {date:start.slice(0,10),startsAt:start,endsAt:null,timeLabel:label,venue,audiences:['unspecified'],ageLabel:'来源未注明适合年龄',priceKind:'unknown',priceLabel:'来源未注明活动费用',booking:'unknown',status:'scheduled'};}
function status(e:DailyEvent,title:string,copy:string){
 if(/cancel(?:led|ed)/i.test(title)||/\b(?:event|concert|program) (?:is |has been )cancel(?:led|ed)/i.test(copy))e.status='cancelled';
 else if(/sold out|fully booked/i.test(title)||/\b(?:event|concert|program|tickets|registration) (?:is |are )?(?:currently )?(?:sold out|fully booked|at capacity)/i.test(copy))e.status='sold_out';
 else if(/\bregistration (?:is )?closed\b/i.test(copy))e.status='registration_closed';
 if(/no registration (?:is )?required|registration (?:is )?not required/i.test(copy))e.booking='not_required';
 else if(/\b(?:registration|RSVP) (?:is )?required|\breservations? (?:are )?required|\bmust (?:register|reserve)/i.test(copy))e.booking='required';
 else if(/please reserve|reserve tickets|register here|general admission|free admission|free tickets/i.test(copy))e.booking='recommended';
 else if(/drop-in|first come, first served/i.test(copy))e.booking='not_required';
}
function ages(e:DailyEvent,copy:string,tags=''){
 const minimum=copy.match(/\bages?\s+(\d{1,2})\s*(?:\+|and (?:up|over|older)|or older)/i);
 if(minimum&&+minimum[1]>=18){e.audiences=['adults'];e.ageLabel=minimum[0];}
 else if(/\ball[- ]ages\b/i.test(copy)){e.audiences=['all-ages'];e.ageLabel='All ages';}
 else {e.audiences=audience(tags);if(e.audiences[0]!=='unspecified')e.ageLabel=tags;}
}

export async function parseLaPhilEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('LA Phil detail context required');
 const found=await cards(body,'.event-grid .event-item',{title:{selector:'.event-item__title'},url:{selector:'.event-item__media',attr:'href'},when:{selector:'.event-item__date'},price:{selector:'.event-item__flag'},venue:{selector:'.event-item__other-venue'}});
 if(!found.length||found.length>30)throw new Error('LA Phil neighborhood calendar structure changed');
 const rows:Resource[]=[],seen=new Set<string>();
 for(const r of found){
  const url=official(r.url,'www.laphil.com',/^\/events\/(?:instances\/[a-z0-9]+\/\d{4}-\d{2}-\d{2}\/)?neighborhood-concert-[a-z0-9-]+$/);
  if(!/\b20\d{2}\b/.test(r.when))throw new Error('LA Phil visible year missing');
  const start=localStart(r.when,0),day=start.slice(0,10);if(day<dailyLocalDate(now))continue;
  if(seen.has(url))continue;if(seen.size>=12)break;seen.add(url);
  const h=(await context.get(url)).body;
  const graphs=(await texts(h,'script[data-basker-jsonld][type="application/ld+json"]')).flatMap(s=>{const j=JSON.parse(s);if(!Array.isArray(j['@graph']))throw new Error('LA Phil schema graph missing');return j['@graph'];});
  const candidates=graphs.filter(j=>j['@type']==='Event'&&j.startDate&&j.name===r.title&&Date.parse(j.startDate)===Date.parse(start));
  if(candidates.length!==1)throw new Error('LA Phil structured event date/identity conflict');
  const j=candidates[0],detailUrl=official(j.url,'www.laphil.com',/^\/events\/instances\/[a-z0-9]+\/\d{4}-\d{2}-\d{2}\/neighborhood-concert-[a-z0-9-]+$/);
  const parent=graphs.find(p=>p['@id']===j.superEvent?.['@id']);
  if(detailUrl!==url&&parent?.url!==url||!detailUrl.includes('/'+day+'/'))throw new Error('LA Phil instance does not belong to listed event');
  const time=(await select(h,'.event-header-sticky__date',['datetime']))[0];
  if(!time||time.attrs.datetime!==start.slice(0,19)||localStart(time.text,+day.slice(0,4))!==start||await text(h,'.event-header__title')!==r.title)throw new Error('LA Phil visible/structured time or title conflict');
  const place=graphs.find(p=>p['@id']===j.location?.['@id']),address=place?.address;
  const venue=r.venue.replace(/^at\s+/,'');
  if(!address||place.name!==venue||await text(h,'.event-header-sticky__venue')!==venue||!['California','CA'].includes(address.addressRegion)||address.addressCountry!=='US'||!['Los Angeles','Lancaster','Compton','Bellflower','Rowland Heights'].includes(address.addressLocality)||!address.streetAddress)throw new Error('LA Phil LA County venue requires review');
  const visibleAddress=await text(h,'.visit-panel__address');if(!visibleAddress.includes(address.streetAddress)||!visibleAddress.includes(address.addressLocality))throw new Error('LA Phil address conflict');
  const copy=await text(h,'.event-details__description'),visit=await text(h,'.accordion-block__content'),instructions=await text(h,'.event-details__icon-list');
  if(!copy||!visit)throw new Error('LA Phil event terms missing');
  const e=event(start,r.when,venue);status(e,r.title,copy+' '+visit);ages(e,copy);
  if(j.eventStatus){if(j.eventStatus==='https://schema.org/EventCancelled')e.status='cancelled';else if(j.eventStatus!=='https://schema.org/EventScheduled')throw new Error('LA Phil changed event status requires review');}
  if(/Free Event/i.test(r.price)&&/free neighborhood concerts|at no cost|free to attend/i.test(copy)){e.priceKind='free';e.priceLabel='Free neighborhood concert; reservation and seating conditions apply';}
  else throw new Error('LA Phil free admission evidence changed');
  const row=resource('laphil-neighborhood-events',detailUrl,r.title,e,'los-angeles');row.address=visibleAddress;row.conditions=[copy,visit,instructions,'余票未核验；请在官方活动页确认预约和临时调整。'].filter(Boolean).join('\n');row.evidence='Official neighborhood list, visible detail time, JSON-LD instance and physical venue cross-checked; no ticket inventory or account accessed.';rows.push(row);
 }
 return rows;
}

export async function parseAsianArtEvents(body:string,context?:EventContext,now=new Date()):Promise<Resource[]>{
 if(!context)throw new Error('Asian Art detail context required');
 const scope='.calendar-home__event-feeds > .card-slider--events:first-child';
 if(await text(body,scope+' .card-slider__title')!=='Upcoming')throw new Error('Asian Art Upcoming section changed');
 const selector=scope+' article.card';
 const found=await cards(body,selector,{title:{selector:'.card__title'},url:{selector:'.card__title',attr:'href'},when:{selector:'.card__subtitle'},tags:{selector:'.card__supertitle'},price:{selector:'.card__tag'}}),attrs=await select(body,selector,['data-time']);
 if(!found.length||found.length>40||attrs.length!==found.length)throw new Error('Asian Art calendar structure changed');
 const cache=new Map<string,string>(),rows:Resource[]=[],seen=new Set<string>();
 for(const [index,r] of found.entries()){
  const url=official(r.url,'calendar.asianart.org',/^(?:\/|\/event\/[a-z0-9-]+\/)$/,true),epoch=attrs[index].attrs['data-time'];
  if(!epoch||!/^\d{10}$/.test(epoch))throw new Error('Asian Art occurrence timestamp missing');
  const day=dailyLocalDate(new Date(+epoch*1000)),start=localStart(r.when,+day.slice(0,4));
  if(Date.parse(start)!==+epoch*1000)throw new Error('Asian Art listed time and epoch conflict');
  if(day<dailyLocalDate(now))continue;
  const key=url+'#'+start;if(seen.has(key))continue;seen.add(key);
  if(!cache.has(url)){if(cache.size>=12)break;cache.set(url,(await context.get(url)).body);}
  const h=cache.get(url)!,canonical=(await select(h,'link[rel="canonical"]'))[0]?.attrs.href;
  if(!canonical)throw new Error('Asian Art canonical detail missing');
  const detailUrl=official(canonical,'calendar.asianart.org',/^\/event\/[a-z0-9-]+\/$/);
  if(new URL(url).pathname!=='/'&&detailUrl!==url)throw new Error('Asian Art canonical identity conflict');
  if(await text(h,'.single-content__title')!==r.title)throw new Error('Asian Art list/detail title conflict');
  const intro=await text(h,'.single-content__desc'),copy=[...new Set(await texts(h.replace(/(<\/(?:p|div|li|h[1-6])\s*>)/gi,'\n$1'),'.single-content__body .wysiwyg'))].filter((part,_,all)=>!all.some(other=>other.length>part.length&&other.includes(part))).join('\n'),ticket=await text(h,'.single-content__tickets-text');
  const fields=await cards(h,'.single-content__sidebar-item',{label:{selector:'.single-content__sidebar-label'},value:{selector:'.single-content__sidebar-item-text'},time:{selector:'time'}});
  const values=(label:string)=>[...new Set(fields.filter(f=>f.label===label).map(f=>f.time||f.value).filter(Boolean))];
  const times=values('Time'),locations=values('Location'),tags=values('Event Types').join(' ');
  if(/online via zoom|\bvirtual\b/i.test(r.title+' '+intro+' '+copy+' '+tags)||locations.some(l=>/\bonline\b/i.test(l)))continue;
  if(!copy||times.length!==1)throw new Error('Asian Art detail time or body missing');
  const address=await text(h,'footer'); // The source uses a semantic footer for its museum address.
  if(!/200 Larkin Street/.test(address)||!/San Francisco/.test(address))throw new Error('Asian Art physical venue address missing');
  if(locations.some(l=>!['Samsung Hall','Bowes Court','Bogart Court','Koret Education Center','Koret Center','Museum-wide','Museum Wide','Information Desk','Galleries','Osher Plaza'].includes(l)))throw new Error('Asian Art location requires review');
  const e=event(start,r.when,`Asian Art Museum${locations.length?' · '+locations.join(' / '):''}`);
  status(e,r.title,intro+' '+copy+' '+ticket);
  if(/^(?:sold out|fully booked|at capacity)$/i.test(ticket))e.status='sold_out';
  else if(/^cancel(?:led|ed)$/i.test(ticket))e.status='cancelled';
  else if(/^registration closed$/i.test(ticket))e.status='registration_closed';
  ages(e,(intro+' '+copy).split(/\bSchedule\b|\bAbout the (?:artist|speaker)\b/i)[0],tags||r.tags);
  const member=/members?[- ]only|for members\b|only (?:for|to) members/i.test(intro+' '+copy+' '+tags);
  if(member){e.priceKind='mixed';e.priceLabel='会员活动；资格及费用见官方说明';}
  else if(/^Free Admission$/i.test(ticket)){e.priceKind='free';e.priceLabel='Free Admission';}
  else if(/^General Admission$/i.test(ticket)||/included with (?:General )?Admission|free with (?:General )?Admission/i.test(copy+' '+r.price)){e.priceKind='paid';e.priceLabel='需入馆门票；活动包含在门票内，票价请查官方';}
  else if(/^Free Tickets$/i.test(ticket)){e.priceKind='free';e.priceLabel='Free Tickets';}
  const row=resource('asian-art-events',detailUrl,r.title,e,'bay-area');row.address='Asian Art Museum, 200 Larkin Street, San Francisco, CA 94102';
  row.sourceRecordId=detailUrl+'#'+start;row.conditions=[ticket,intro,copy,member?'会员限定，须核对有效会员资格。':'','活动报名及门票余量未核验；子活动可能另有年龄、材料或预约限制。'].filter(Boolean).join('\n');
  if(member)row.eligibility=copy+'\n'+tags;
  if(localStart(times[0],+day.slice(0,4))!==start){row.warnings.push('conflicting_event_details');row.conditions+='\n列表与共用详情页日期不一致，待复核。';}
  row.evidence='Official Upcoming occurrence epoch cross-checked with visible list and detail times; only listed dates used. Shared-detail mismatches quarantined; ticketing sites not fetched.';
  rows.push(row);
 }
 return rows;
}
