import {expect,test} from 'bun:test';
import * as adapter from './family-science-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const now=new Date('2026-11-21T16:00:00Z');
const ctx=(body:string)=>({get:async(_url:string)=>({body})});
const gettyList=(host='www.getty.edu')=>`<h2 id="upcoming">Upcoming</h2><section class="m-post" contenttype="event" date="2026-11-22T11:00:00.000" locationids="getty-center"><a class="m-post__inner" href="https://${host}/calendar/collage"><h3 class="m-post__title">Collage</h3></a></section><h2 id="related-resources">Related Resources</h2><section class="m-post"><a class="m-post__inner" href="https://www.getty.edu/calendar/past">Past</a></section>`;
const gettyDetail=(dates='Oct 4, Nov 8 and 22, Dec 13, 2026',time='11am–3pm',about='An all-ages workshop.',note='Family programs are free and do not require a ticket. However, the Center requires a timed-entry reservation. There is a fee for parking.')=>`<h1>Collage</h1><div class="m-info-block-card"><div class="m-info-block-card__agenda"><h4>This event is presented in English and Spanish.</h4><p>Drop-in<br>${time}<br>${dates}</p><h4>Este programa se presenta en inglés y en español.</h4></div><p class="m-info-block-card__location">Getty Center</p><p class="m-info-block-card__room">Museum Entrance</p><span class="m-info-block-card__cost_label">Free</span><div class="m-info-block-card__note">${note}</div></div><h2 id="about">About</h2><div class="m-body-text__content">${about}</div><div class="m-article-tags">Family</div>`;
const lawUrl='https://lawrencehallofscience.org/events/science-day/';
const lawList=(date='Sunday 12/06/2026',time='11:00 a.m.–3:00 p.m.')=>`<div class="card-info" data-filterable_location="at_the_lawrence,At The Lawrence"><a class="card-link" href="${lawUrl}"><p class="date"><span class="full-date-span">${date}<br><span class="timespan">${time}</span></span></p><h4 class="title">Science Day</h4></a></div>`;
const lawDetail=(price='Included with Admission',intro='Come explore.',start='2026-12-06T11:00:00-08:00',end='2026-12-06T15:00:00-08:00',date='Sunday 12/06/2026',time='11:00 a.m.–3:00 p.m.',status='EventScheduled')=>`<script type="application/ld+json">${JSON.stringify({'@type':'Event',name:'Science Day',url:lawUrl,startDate:start,endDate:end,eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',eventStatus:'https://schema.org/'+status,location:{name:'Lawrence Hall of Science'}})}</script><main><section class="landing-intro-block"><h1>Science Day</h1><h6 class="event-date">${date}<br><span class="timespan">${time}</span></h6><p class="intro-para">${intro}</p><div class="right-group"><h6 class="location">Lawrence Hall of Science</h6><h6>${price}</h6></div></section><p><code>Age 3+: $27</code></p><p><code>Kids under 2: FREE</code></p><p><code>Members: FREE</code></p><p><code>$6 + Admission</code></p></main><footer><div id="text-6"><h2>Hours</h2>Thanksgiving Week (Nov. 21–29)<br>Open daily, 10:00 a.m.–5:00 p.m.<br>Closed Thanksgiving Day (Nov. 26)<br>Standard Hours: Wed–Sun, 10:00 a.m.–5:00 p.m.</div><div id="text-7">1 Centennial Drive, Berkeley, CA 94720</div></footer>`;
test('official family/science adapters exist',()=>{expect(typeof adapter.parseGettyFamilyEvents).toBe('function');expect(typeof adapter.parseLawrenceEvents).toBe('function');});
test('Getty lists only explicit future dates with free activity, required entry and parking terms',async()=>{
 const rows=await adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail()),now);
 expect(rows.map(r=>r.event?.date)).toEqual(['2026-11-22','2026-12-13']);expect(rows[0].event).toMatchObject({startsAt:'2026-11-22T11:00:00-08:00',endsAt:'2026-11-22T15:00:00-08:00',audiences:['all-ages'],booking:'required',priceKind:'free'});expect(rows[0].conditions).toContain('parking');expect(rows[0].conditions).toContain('English and Spanish');expect(rows[0].regions).toEqual(['los-angeles']);
});
test('Getty keeps separate explicit start times without inventing end times or weekly repeats',async()=>{
 const rows=await adapter.parseGettyFamilyEvents(gettyList().replace('T11:00:00','T11:30:00'),ctx(gettyDetail('Nov 22, 2026<br>Jan 16 and 30, 2027','11:30am, 1pm, and 2pm','Meet the artist.')),now);
 expect(rows).toHaveLength(9);expect(new Set(rows.map(r=>r.sourceRecordId)).size).toBe(9);expect(rows.every(r=>r.event?.endsAt===null)).toBe(true);expect(rows[0].event?.audiences).toEqual(['children']);expect(rows.at(-1)?.event?.date).toBe('2027-01-30');
});
test('Getty rejects unknown date syntax, time, venue or list/detail identity before publication',async()=>{
 await expect(adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail('Every Sunday')),now)).rejects.toThrow('date');
 await expect(adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail('Feb 30, 2027')),now)).rejects.toThrow('date');
 await expect(adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail(undefined,'25pm–3pm')),now)).rejects.toThrow('time');
 await expect(adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail().replace('Getty Center','New York')),now)).rejects.toThrow('venue');
 await expect(adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail().replace('<h1>Collage','<h1>Other')),now)).rejects.toThrow('conflict');
});
test('Getty rejects unsafe hosts and bounds detail requests',async()=>{
 let calls=0;await expect(adapter.parseGettyFamilyEvents(gettyList('evil.example'),{get:async()=>{calls++;return {body:gettyDetail()}}},now)).rejects.toThrow('URL');expect(calls).toBe(0);
 const repeated=Array.from({length:20},(_,i)=>gettyList().split('<h2 id="upcoming">Upcoming</h2>')[1].split('<h2 id="related-resources">')[0].replace('/collage',`/collage-${i}`)).join('');
 await adapter.parseGettyFamilyEvents(`<h2 id="upcoming">Upcoming</h2>${repeated}<h2 id="related-resources">Related</h2>`,{get:async()=>{calls++;return {body:gettyDetail()}}},now);expect(calls).toBe(12);
});
test('Lawrence admission inclusion is conditional, not free for everybody or an age restriction',async()=>{
 const [r]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail()),now);
 expect(r.event).toMatchObject({priceKind:'mixed',booking:'unknown',audiences:['unspecified'],startsAt:'2026-12-06T11:00:00-08:00'});expect(r.event?.priceLabel).toContain('$27');expect(r.event?.priceLabel).toContain('Members');expect(r.regions).toEqual(['bay-area']);
});
test('Lawrence paid admission with a free shuttle does not become free or use general admission price',async()=>{
 const [r]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail('$5 Discounted Admission','A free shuttle runs all day. For all ages.')),now);
 expect(r.event?.priceKind).toBe('paid');expect(r.event?.priceLabel).toBe('$5 Discounted Admission');expect(r.conditions).toContain('free shuttle');expect(r.event?.audiences).toEqual(['all-ages']);
});
test('Lawrence only expands a dated daily opening window and excludes the explicit closure',async()=>{
 const rows=await adapter.parseLawrenceEvents(lawList('Saturday 11/21/2026–11/29/2026',''),ctx(lawDetail('Included with admission','Science activities.','2026-11-21','2026-11-29','Saturday 11/21/2026–11/29/2026','')),now);
 expect(rows).toHaveLength(8);expect(rows.some(r=>r.event?.date==='2026-11-26')).toBe(false);expect(rows[0].event?.startsAt).toBe('2026-11-21T10:00:00-08:00');expect(rows[0].conditions).toContain('Closed Thanksgiving Day');
 await expect(adapter.parseLawrenceEvents(lawList('Saturday 11/21/2026–11/29/2026',''),ctx(lawDetail('Included with admission','Science activities.','2026-11-21','2026-11-29','Saturday 11/21/2026–11/29/2026','').replace('Open daily','Open weekends')),now)).rejects.toThrow('daily');
});
test('Lawrence rejects inconsistent structured data, visible times and external locations',async()=>{
 await expect(adapter.parseLawrenceEvents(lawList(),ctx(lawDetail().replace('2026-12-06T11:00','2026-12-06T12:00')),now)).rejects.toThrow('conflict');
 await expect(adapter.parseLawrenceEvents(lawList(),ctx(lawDetail().replace('Sunday 12/06/2026','Monday 12/07/2026')),now)).rejects.toThrow('conflict');
 await expect(adapter.parseLawrenceEvents(lawList(),ctx(lawDetail().replace('"name":"Lawrence Hall of Science"','"name":"Other Venue"')),now)).rejects.toThrow('venue');
 await expect(adapter.parseLawrenceEvents(lawList().replace('lawrencehallofscience.org','evil.example'),ctx(lawDetail()),now)).rejects.toThrow('URL');
});
test('cancelled, sold out and registration closed are excluded, future cancellation policies are not',async()=>{
 for(const term of ['This event is cancelled.','Tickets are sold out.','Registration is closed.']){
  const rows=await adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail(undefined,undefined,term)),now);
  expect(buildDailySnapshot(rows.map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-21'})),now).records).toHaveLength(0);
 }
 const [r]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail(undefined,'The event will be cancelled if it rains.')),now);expect(r.event?.status).toBe('scheduled');
 const [cancelled]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail(undefined,undefined,undefined,undefined,undefined,undefined,'EventCancelled')),now);expect(cancelled.event?.status).toBe('cancelled');
});
test('new sources publish and inherit the 48 hour freshness limit',async()=>{
 const rows=[...await adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail()),now),...await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail()),now)].map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-21'}));
 expect(buildDailySnapshot(rows,now).records).toHaveLength(3);expect(buildDailySnapshot(rows,new Date(now.getTime()+48*3600000)).records).toHaveLength(0);
});
test('explicit no-registration terms do not become mandatory, but museum entry still requires reservation',async()=>{
 for(const term of ['No registration required.','No registration is required.']){
  const [r]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail(undefined,term)),now);expect(r.event?.booking).toBe('not_required');
  const [g]=await adapter.parseGettyFamilyEvents(gettyList(),ctx(gettyDetail(undefined,undefined,term)),now);expect(g.event?.booking).toBe('required');
 }
});
test('minimum ages keep plus restrictions and do not infer ages from group sizes',async()=>{
 const [adult]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail(undefined,'For ages 18+.')),now);expect(adult.event?.audiences).toEqual(['adults']);expect(adult.event?.ageLabel).toBe('ages 18+');
 const [kids]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail(undefined,'For ages 5+ accompanied by an adult.')),now);expect(kids.event?.ageLabel).toBe('ages 5+');expect(kids.conditions).toContain('accompanied by an adult');
 const [group]=await adapter.parseLawrenceEvents(lawList(),ctx(lawDetail(undefined,'Groups of 10 and over should call ahead.')),now);expect(group.event?.audiences).toEqual(['unspecified']);
});

test('Lawrence keeps verified single-day events alongside an unsupported cross-month schedule',async()=>{
 const range='Saturday 12/19/2026–01/03/2027';
 const winterUrl='https://lawrencehallofscience.org/events/winter-weeks/';
 const listing=lawList()+lawList(range,'').replaceAll(lawUrl,winterUrl);
 const winter=lawDetail('Included with Admission','Science activities.','2026-12-19','2027-01-03',range,'').replaceAll(lawUrl,winterUrl);
 const rows=await adapter.parseLawrenceEvents(listing,{get:async url=>({body:url===winterUrl?winter:lawDetail()})},now);
 expect(rows.map(row=>row.event?.date)).toEqual(['2026-12-06']);
});

test('Lawrence omits date-only registrations and separate graph sessions without flattening them into a daily schedule',async()=>{
 const dateOnly=lawDetail('Included with Admission','Registration link coming soon.','2026-12-06','2026-12-06','Sunday 12/06/2026','')
  .replace('<h6>Included with Admission','<h6>Registration Required</h6><h6>Included with Admission');
 expect(await adapter.parseLawrenceEvents(lawList('Sunday 12/06/2026',''),ctx(dateOnly),now)).toEqual([]);
 const labels='Saturday 12/19/2026 Sunday 12/20/2026';
 const multi=lawDetail('Included with Membership','Members only.','2026-12-19','2026-12-20',labels,'11:00 a.m.–3:00 p.m.')
  .replace(/<script[^>]*>.*?<\/script>/, '<script type="application/ld+json">'+JSON.stringify({'@graph':['19','20'].map(day=>({'@type':'Event',url:lawUrl,name:'Science Day',startDate:'2026-12-'+day+'T11:00:00-08:00'}))})+'</script>');
 expect(await adapter.parseLawrenceEvents(lawList(labels),ctx(multi),now)).toEqual([]);
});
