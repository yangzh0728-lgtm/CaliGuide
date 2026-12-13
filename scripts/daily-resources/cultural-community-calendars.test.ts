import {test,expect} from 'bun:test';
import {parseSkirballEvents,parseCuriodysseyEvents} from './cultural-community-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const now=new Date('2026-11-22T12:00:00Z');
const url='https://www.skirball.org/programs/art-studio';
const card=(title='Art Studio',when='Thursdays, Saturdays, and Sundays',path=url)=>`<li class="row"><ul class="tags"><li>Kids and Families</li></ul><div class="content"><h4><a href="${path}">${title}</a></h4><p class="dates">${when}</p></div></li>`;
const group=(day:string,items:string,closed=false)=>`<div class="skirball-calendar--results"><header><h3>${day}</h3>${closed?'<span class="is-closed">Skirball is Closed</span>':''}</header><ol class="rows">${items}</ol></div>`;
const list=(items=group('Sunday Nov 22',card()),anchor='2026-11-22')=>`${items}<a rel="next" href="/calendar/${anchor}">Next</a>`;
const detail=(title='Art Studio',when='Thursdays, Saturdays, and Sundays',price='Included with general admission',copy='A family activity.')=>`<h1 class="page-title">${title}</h1><article class="view-mode--full node-type--event"><div class="field-body">${copy}</div><div class="date-time"><p>${when}</p></div><div class="admission"><p>${price}</p><p>Children must be accompanied by an adult 18 and up; minimum adult/child ratio is 1:4.</p><p>Activities are subject to change or cancellation.</p></div></article><footer>Skirball Cultural Center · 2701 N. Sepulveda Blvd. Los Angeles, CA 90049</footer>`;
const ctx=(html:string)=>({get:async()=>({body:html})});
test('Skirball publishes only listed days; admission and guardian terms survive without inferring all ages',async()=>{
 const rows=await parseSkirballEvents(list(group('Sunday Nov 22',card())+group('Monday Nov 23','',true),'2026-11-23'),ctx(detail()),now);
 expect(rows).toHaveLength(1);expect(rows[0].event?.date).toBe('2026-11-22');expect(rows[0].event?.startsAt).toBeNull();expect(rows[0].event?.priceKind).toBe('paid');expect(rows[0].event?.audiences).toEqual(['children']);expect(rows[0].conditions).toContain('1:4');expect(rows[0].event?.status).toBe('scheduled');
});
test('Skirball year is anchored by dated pagination, including December to January rollover',async()=>{
 const when='Thursdays, 2:00–3:00 pm';const rows=await parseSkirballEvents(list(group('Thursday Dec 31',card('Art Studio',when))+group('Friday Jan 01','',true),'2027-01-01'),ctx(detail('Art Studio',when)),now);
 expect(rows[0].event?.startsAt).toBe('2026-12-31T14:00:00-08:00');expect(rows[0].event?.endsAt).toBe('2026-12-31T15:00:00-08:00');
});
test('Skirball selects each explicit weekday time and does not create other weekdays',async()=>{
 const when='Tuesdays and Thursdays, 2:15 pm and Fridays, 3:15 pm (Story Time)<br>Saturdays and Sundays, 11:15 am (Music Jams)<br>Wednesdays and Saturdays, 2:15 pm (Puppet Shows)';
 const rows=await parseSkirballEvents(list(group('Saturday Nov 28',card('Music',when)),'2026-11-28'),ctx(detail('Music',when)),now);
 expect(rows.map(r=>r.event?.startsAt)).toEqual(['2026-11-28T11:15:00-08:00','2026-11-28T14:15:00-08:00']);expect(new Set(rows.map(r=>r.sourceRecordId)).size).toBe(2);
});
test('Skirball explicit all-ages free community activity retains material purchase condition',async()=>{
 const when='Tuesday, December 1, 12:00–3:00 pm';const rows=await parseSkirballEvents(list(group('Tuesday Dec 01',card('Community Play',when)),'2026-12-01'),ctx(detail('Community Play',when,'FREE<br>First come, first served<br>Every participant is encouraged to purchase a $15 card.','Players of all ages and backgrounds.')),now);
 expect(rows[0].event?.audiences).toEqual(['all-ages']);expect(rows[0].event?.priceKind).toBe('free');expect(rows[0].conditions).toContain('$15');expect(rows[0].event?.booking).toBe('not_required');
});
test('Skirball conditional free admission, actual capacity and whole course price are preserved',async()=>{
 const when='Sundays, 1:00–4:00 pm';const rows=await parseSkirballEvents(list(group('Sunday Nov 22',card('Course',when))),ctx(detail('Course',when,'This class is currently at capacity.<br>$128 General<br>$96 Members<br>4 sessions')),now);
 expect(rows[0].event?.status).toBe('sold_out');expect(rows[0].event?.priceKind).toBe('paid');expect(rows[0].event?.priceLabel).toContain('4 sessions');
 const festival=await parseSkirballEvents(list(group('Sunday Nov 22',card('Festival',when))),ctx(detail('Festival',when,'$23 General<br>FREE to Members and Children under 2<br>When advanced tickets sell out, limited walk-ups will be available.')),now);
 expect(festival[0].event?.priceKind).toBe('mixed');expect(festival[0].event?.status).toBe('scheduled');
});
test('Skirball rejects ambiguous years, changed detail schedules, invalid weekday and foreign hosts',async()=>{
 await expect(parseSkirballEvents(list().replace('rel="next"','rel="other"'),ctx(detail()),now)).rejects.toThrow();
 await expect(parseSkirballEvents(list(),ctx(detail('Art Studio','Fridays, 3:00 pm')),now)).rejects.toThrow();
 await expect(parseSkirballEvents(list(group('Monday Nov 22',card())),ctx(detail()),now)).rejects.toThrow();
 await expect(parseSkirballEvents(list(group('Sunday Nov 22',card('Art Studio','Sundays','https://example.com/programs/art'))),ctx(detail()),now)).rejects.toThrow();
});
const cu='https://curiodyssey.org/event/science-night/2026-12-04/';
const cc=(title='Science Night',price='',href=cu)=>`<article class="tribe-events-calendar-list__event"><a class="tribe-events-calendar-list__event-title-link" href="${href}">${title}</a><time class="tribe-events-calendar-list__event-datetime" datetime="2026-12-04"><span class="tribe-event-date-start">December 4 @ 4:30 PM</span> - <span class="tribe-event-time">8:00 PM</span></time><span class="tribe-events-c-small-cta__price">${price}</span></article>`;
const cd=(title='Science Night',price='',copy='Parents and kids celebrate together at CuriOdyssey.',extra:Record<string,unknown>={})=>`<h1 class="tribe-events-single-event-title">${title}</h1><div id="post-1" class="tribe_events"><div class="tribe-events-schedule"><span class="tribe-events-schedule__date--start">December 4</span><span class="tribe-events-schedule__time--start">4:30 PM</span><span class="tribe-events-schedule__time--end">8:00 PM</span></div><p>${copy}</p><div class="tribe-block__event-price"><span class="tribe-block__event-price__cost">${price}</span><span class="tribe-block__event-price__description">Note: $6 vehicle entrance fee</span></div></div><footer>1651 Coyote Point Drive<br>San Mateo, CA 94401</footer><script type="application/ld+json">${JSON.stringify({'@graph':[{'@type':'Event',url:cu,name:title,startDate:'2026-12-04T16:30:00-08:00',endDate:'2026-12-04T20:00:00-08:00',eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',eventStatus:'https://schema.org/EventScheduled',...extra}]})}</script>`;
test('CuriOdyssey omits an advance announcement while required tickets are not yet released',async()=>{
 const copy='RSVP is required to attend. Ticketing for this event will be available in January.';
 expect(await parseCuriodysseyEvents(cc(),ctx(cd('Science Night','',copy)),now)).toHaveLength(0);
});
test('CuriOdyssey cross-checks current occurrences and omits closures without fetching their pages',async()=>{
 let calls=0;const rows=await parseCuriodysseyEvents(cc()+cc('Closed for Thanksgiving')+cc('Open Martin Luther King, Jr. Day'),{get:async()=>{calls++;return {body:cd()};}},now);
 expect(calls).toBe(1);expect(rows).toHaveLength(1);expect(rows[0].regions).toEqual(['bay-area']);expect(rows[0].event?.startsAt).toBe('2026-12-04T16:30:00-08:00');expect(rows[0].event?.priceKind).toBe('unknown');expect(rows[0].conditions).toContain('$6');expect(rows[0].event?.audiences).not.toContain('all-ages');
});
test('CuriOdyssey keeps museum events when the calendar also lists a wetlands hike with external RSVP links',async()=>{
 const hikeUrl='https://curiodyssey.org/event/winter-bird-count-hike/2026-12-04/';
 const hike=cd('Winter Bird Count Hike','','Join our educators for a guided hike through Coyote Point’s wetlands.')
   .replace(cu,hikeUrl).replace('</p>','</p><div class="tribe-block__event-website"><a href="https://example.org/first">RSVP</a><a href="https://example.org/second">RSVP</a></div>');
 const calls:string[]=[];
 const rows=await parseCuriodysseyEvents(cc('Winter Bird Count Hike','',hikeUrl)+cc(),{get:async url=>{
   calls.push(url);
   return {body:url===hikeUrl?hike:cd()};
 }},now);
 expect(calls).toEqual([hikeUrl,cu]);
 expect(rows.map(row=>row.title)).toEqual(['Science Night']);
});
test('CuriOdyssey admission-dependent and members-only free offers are not public free events',async()=>{
 for(const price of ['Free with the price of admission','Free for members']){const [r]=await parseCuriodysseyEvents(cc('Science Night',price),ctx(cd('Science Night',price)),now);expect(r.event?.priceKind).not.toBe('free');expect(r.event?.priceLabel).toContain(price);}
});
test('CuriOdyssey sensory event keeps its audience restriction, registration, and separate parking cost',async()=>{
 const [r]=await parseCuriodysseyEvents(cc('Sensory Sunday','Free'),ctx(cd('Sensory Sunday','Free','At CuriOdyssey for visitors of all ages with sensory sensitivities. Preregistration is required.')),now);
 expect(r.event?.audiences).toEqual(['all-ages']);expect(r.eligibility).toContain('sensory');expect(r.event?.booking).toBe('required');expect(r.event?.priceKind).toBe('free');expect(r.conditions).toContain('$6');
});
test('CuriOdyssey rejects list/detail time or price disagreement and unknown locations',async()=>{
 await expect(parseCuriodysseyEvents(cc(),ctx(cd().replace('"endDate":"2026-12-04T20:00','"endDate":"2026-12-04T21:00')),now)).rejects.toThrow();
 await expect(parseCuriodysseyEvents(cc('Science Night','Free'),ctx(cd('Science Night','$10')),now)).rejects.toThrow();
 await expect(parseCuriodysseyEvents(cc(),ctx(cd('Science Night','','Join us at an unconfirmed offsite venue.')),now)).rejects.toThrow();
 await expect(parseCuriodysseyEvents(cc('Night','','https://example.com/event/night'),ctx(cd()),now)).rejects.toThrow();
});
test('CuriOdyssey sold out and cancelled events are archived but excluded from the public snapshot',async()=>{
 for(const copy of ['At CuriOdyssey. This event is sold out.','At CuriOdyssey. This event has been cancelled.','At CuriOdyssey. Registration is closed.']){
 const [r]=await parseCuriodysseyEvents(cc(),ctx(cd('Science Night','',copy)),now);expect(r.event?.status).not.toBe('scheduled');const record=finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-22'});expect(buildDailySnapshot([record],now).records).toHaveLength(0);}
});
test('new calendar sources publish with 48-hour freshness and exact event-end expiry',async()=>{
 const [r]=await parseCuriodysseyEvents(cc(),ctx(cd()),now);const fetchedAt='2026-12-04T12:00:00Z';const record=finalize(r,{fetchedAt,today:'2026-12-04'});expect(buildDailySnapshot([record],new Date(fetchedAt)).records).toHaveLength(1);expect(buildDailySnapshot([record],new Date('2026-12-05T04:00:00Z')).records).toHaveLength(0);
 const [s]=await parseSkirballEvents(list(group('Sunday Nov 29',card()),'2026-11-29'),ctx(detail()),now);const sr=finalize(s,{fetchedAt:now.toISOString(),today:'2026-11-22'});expect(buildDailySnapshot([sr],now).records).toHaveLength(1);expect(buildDailySnapshot([sr],new Date(now.getTime()+48*3600000)).records).toHaveLength(0);
});
test('Skirball reads prices in admission lists, outside paragraph nodes',async()=>{
 const h=detail().replace('<p>Included with general admission</p>','<ul><li>$23 General</li><li>FREE to Members and Children under 2</li></ul>');
 const [r]=await parseSkirballEvents(list(),ctx(h),now);expect(r.event?.priceKind).toBe('mixed');expect(r.event?.priceLabel).toContain('$23');
});
test('CuriOdyssey uses its actual footer template and narrowly scoped linked program terms',async()=>{
 const html=cd('Sensory Sunday','Free','Preregistration is required.').replace('<footer>','<div class="fl-builder-content-60">').replace('</footer>','</div>').replace('</p><div class="tribe-block__event-price">','</p><div class="tribe-block__event-website"><a href="https://curiodyssey.org/exhibits-events/sensory-sundays/">Learn more</a></div><div class="tribe-block__event-price">');
 const program='<div class="fl-builder-content"><p>Sensory Sundays are designed for guests of all ages who have sensory access needs.</p><p>Sensory Sundays create a welcoming environment to explore and enjoy CuriOdyssey.</p><p>Sponsors serve children ages 5–22.</p></div>';
 const calls:string[]=[];const [r]=await parseCuriodysseyEvents(cc('Sensory Sunday','Free'),{get:async(u)=>{calls.push(u);return {body:u===cu?html:program};}},now);
 expect(calls).toHaveLength(2);expect(r.event?.audiences).toEqual(['all-ages']);expect(r.eligibility).toContain('sensory access needs');expect(r.event?.booking).toBe('required');
});
test('CuriOdyssey recognizes its inStock spelling, distinguishes soldOut and rejects unknown availability',async()=>{
 for(const availability of ['inStock','https://schema.org/InStock']){const [r]=await parseCuriodysseyEvents(cc('Science Night','Free'),ctx(cd('Science Night','Free',undefined,{offers:{price:'0',priceCurrency:'USD',availability}})),now);expect(r.event?.status).toBe('scheduled');}
 const [r]=await parseCuriodysseyEvents(cc('Science Night','Free'),ctx(cd('Science Night','Free',undefined,{offers:{price:'0',priceCurrency:'USD',availability:'soldOut'}})),now);expect(r.event?.status).toBe('sold_out');
 await expect(parseCuriodysseyEvents(cc(),ctx(cd('Science Night','',undefined,{offers:{availability:'unknown'}})),now)).rejects.toThrow();
});
test('CuriOdyssey rejects structured offer amounts that conflict with visible free admission',async()=>{
 await expect(parseCuriodysseyEvents(cc('Science Night','Free'),ctx(cd('Science Night','Free',undefined,{offers:{price:'20',priceCurrency:'USD',availability:'inStock'}})),now)).rejects.toThrow();
});
test('Skirball respects cancellation and member/registration restrictions in event body',async()=>{
 const [cancelled]=await parseSkirballEvents(list(),ctx(detail('Art Studio',undefined,'FREE','This event has been cancelled.')),now);expect(cancelled.event?.status).toBe('cancelled');expect(buildDailySnapshot([finalize(cancelled,{fetchedAt:now.toISOString(),today:'2026-11-22'})],now).records).toHaveLength(0);
 const [member]=await parseSkirballEvents(list(),ctx(detail('Art Studio',undefined,'FREE','Members-only. Registration is required.')),now);expect(member.event?.priceKind).toBe('mixed');expect(member.event?.booking).toBe('required');expect(member.conditions).toContain('Members-only');expect(member.eligibility).toContain('Members-only');
});
test('Skirball rejects explicit past year and past course range despite matching month/day headings',async()=>{
 for(const when of ['Sunday, November 22, 2020, 2:00–3:00 pm','Sundays, November 1, 2020–January 3, 2021, 2:00–3:00 pm'])await expect(parseSkirballEvents(list(group('Sunday Nov 22',card('Art Studio',when))),ctx(detail('Art Studio',when)),now)).rejects.toThrow();
});
test('Skirball accepts shared-year course ranges without treating their end as a single occurrence',async()=>{
 for(const when of ['Sundays, November 1–December 6, 2026, 2:00–3:00 pm','Sundays, November 1–29, 2026, 2:00–3:00 pm']){
 const [r]=await parseSkirballEvents(list(group('Sunday Nov 22',card('Art Studio',when))),ctx(detail('Art Studio',when)),now);expect(r.event?.date).toBe('2026-11-22');}
 const when='Sundays, December 20–January 10, 2027, 2:00–3:00 pm';const [r]=await parseSkirballEvents(list(group('Sunday Dec 27',card('Art Studio',when)),'2026-12-27'),ctx(detail('Art Studio',when)),now);expect(r.event?.date).toBe('2026-12-27');
});

test('Skirball skips term-only listings with different online and in-person groups',async()=>{
 const term='September 2026–January 2027';
 const program=detail('Book Groups',term+'</p><p>GROUP 1: Tuesdays, 10:00 am–12:00 pm (IN PERSON)</p><p>GROUP 2: Fridays, 1:00–3:00 pm (ONLINE)','$160 General; 5 sessions');
 const rows=await parseSkirballEvents(list(group('Tuesday Dec 15',card('Book Groups',term)),'2026-12-15'),ctx(program),now);
 expect(rows).toEqual([]);
});
