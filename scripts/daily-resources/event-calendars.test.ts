import {expect,test} from 'bun:test';
import {parseLaplEvents,parseEastBayParks,parseNhmEvents} from './event-calendars';
const lapl=`<p>The Library hosts free events every day.</p><article class="c-teaser-standard--event"><h3 class="c-teaser-standard__heading"><a href="/events/music-day">Music Day</a></h3><div class="c-teaser-standard__text">An interactive program for all ages. Registration required.</div><li class="c-teaser-standard__date">Date: 11/14/2026</li><li class="c-teaser-standard__time">Time: 12:00 PM - 1:00 PM</li><li class="c-teaser-standard__location">Location: Canoga Park</li></article>`;
test('LAPL reads explicit dates, all-ages and registration without inferring eligibility from a title',async()=>{
 const [r]=await parseLaplEvents(lapl);expect(r.event?.date).toBe('2026-11-14');expect(r.event?.endsAt).toBe('2026-11-14T13:00:00-08:00');expect(r.event?.audiences).toEqual(['all-ages']);expect(r.event?.booking).toBe('required');expect(r.event?.priceKind).toBe('free');expect(r.address).toBe('LAPL · Canoga Park');
 const [unknown]=await parseLaplEvents(lapl.replace('for all ages','for our neighborhood').replace('The Library hosts free events every day.',''));
 expect(unknown.event?.audiences).toEqual(['unspecified']);expect(unknown.event?.priceKind).toBe('unknown');
 await expect(parseLaplEvents(lapl.replace('11/14/2026','02/30/2026'))).rejects.toThrow();
 await expect(parseLaplEvents(lapl.replace('/events/music-day','https://evil.example/events'))).rejects.toThrow();
});
const parks=`<div class="collection-card--event"><a class="collection-card__link" href="https://apm.activecommunities.com/ebparks/Activity_Search/60788"><div class="event-type-label">Drop-in Program</div><h3 class="collection-card__title">Historic Days</h3><div class="collection-card__teaser"><time datetime="2026-11-13T18:00:00Z">Friday, Nov. 13, 2026, 10:00 AM</time><div class="0"><span class="teaser__tag--related-park">Ardenwood</span>, Fremont</div></div></a></div>`;
test('park calendar uses source UTC, keeps fee and age unknown, and exposes only official registration links',async()=>{
 const [r]=await parseEastBayParks(parks);expect(r.event?.date).toBe('2026-11-13');expect(r.event?.startsAt).toBe('2026-11-13T18:00:00Z');expect(r.event?.audiences).toEqual(['unspecified']);expect(r.event?.priceKind).toBe('unknown');expect(r.event?.booking).toBe('not_required');expect(r.sourceUrl).toBe('https://www.ebparks.org/calendar');expect(r.redemptionUrl).toContain('/ebparks/Activity_Search/60788');
 await expect(parseEastBayParks(parks.replace('apm.activecommunities.com','evil.example'))).rejects.toThrow();
 const newUrl='https://anc.apm.activecommunities.com/ebparks/activity/search/detail/61417';
 const newCard=parks.replace('https://apm.activecommunities.com/ebparks/Activity_Search/60788',newUrl);
 expect((await parseEastBayParks(newCard))[0].redemptionUrl).toBe(newUrl);
 await expect(parseEastBayParks(newCard.replace('/ebparks/','/other/'))).rejects.toThrow();
 await expect(parseEastBayParks(parks.replace('2026-11-13T18:00:00Z','bad-date'))).rejects.toThrow();
});
const museum=`<div class="events-main-list-day"><h2 class="bc-f-month-heading">November 2026</h2><div class="events-main-list-day__date"><div data-month="November">November</div><div class="bc-f-display">13</div></div><div class="bc-c-callout-sm-horz--calendar"><a class="bc-c-callout-sm-horz__block-link" href="/calendar/orcas"><span class="bc-u-tag">nhm</span><span class="bc-u-callout-label">Kids &amp; Family</span><span class="bc-u-callout-label">Adults</span><h3 class="bc-f-teaser-title">Orcas</h3><div class="bc-time-lower--container"><ul><li>9:30 am</li></ul><div class="bc-f-special-notes-description">Open 9:30 am–5 pm</div></div></a></div></div>`;
test('museum daily occurrences retain actual date and admission uncertainty, not invented all-ages or free tickets',async()=>{
 const [r]=await parseNhmEvents(museum);expect(r.event?.startsAt).toBe('2026-11-13T09:30:00-08:00');expect(r.event?.endsAt).toBe('2026-11-13T17:00:00-08:00');expect(r.event?.audiences).toEqual(['children','adults']);expect(r.event?.priceKind).toBe('unknown');
 await expect(parseNhmEvents(museum.replace('November 2026','November'))).rejects.toThrow();
});
test('LAPL handles encoded Drupal links and multi-day all-day programs without expiring on the first day',async()=>{
 const [r]=await parseLaplEvents(lapl.replace('/events/music-day','/index%2Ephp/events/music-day').replace('11/14/2026','10/3/2026 - 11/14/2026').replace('12:00 PM - 1:00 PM','All Day'));
 expect(r.event?.endDate).toBe('2026-11-14');expect(r.validTo).toBe('2026-11-14');
 const [repeatingHours]=await parseLaplEvents(lapl.replace('11/14/2026','10/3/2026 - 11/14/2026'));expect(repeatingHours.event?.endsAt).toBeNull();expect(repeatingHours.validTo).toBe('2026-11-14');
 const {isDailyVisible}=await import('../../src/lib/dailyResources');
 expect(isDailyVisible({event:r.event,hideAfter:'2026-11-15T00:00:00Z',deadline:{date:r.validTo,at:null}} as any,new Date('2026-11-13T20:00:00Z'))).toBe(true);
});
test('museum does not fail when a dated session has no extra notes',async()=>{
 const [r]=await parseNhmEvents(museum.replace('<div class="bc-f-special-notes-description">Open 9:30 am–5 pm</div>',''));
 expect(r.event?.startsAt).toBe('2026-11-13T09:30:00-08:00');expect(r.event?.endsAt).toBeNull();
});
test('Oakland extracts only listed events from public JSON, preserves dates and rejects broken audience joins',async()=>{
 const {parseOaklandEvents}=await import('./event-calendars');
 const data={events:{eventsSearch:{results:['abc123']}},entities:{events:{abc123:{id:'abc123',indexStart:'2026-11-13T23:30:00Z',indexEnd:'2026-11-14T01:00:00Z',isFull:false,registrationClosed:false,definition:{title:'Science Friday',start:'2026-11-13T15:30',end:'2026-11-13T17:00',isCancelled:false,branchLocationId:'WEST',audienceIds:['KIDS'],registrationInfo:{enabledMethods:['ONLINE']}}}},eventAudiences:{KIDS:{name:'Kids'}},locations:{WEST:{name:'West Oakland',address:{number:'1801',street:'Adeline St',city:'Oakland'}}},users:{privateExample:'must not appear'}}};
 const markup=()=>`<script type="application/json" data-iso-key="_0">${JSON.stringify(data)}</script>`;
 const [r]=await parseOaklandEvents(markup());expect(r.event?.audiences).toEqual(['children']);expect(r.event?.booking).toBe('required');expect(r.event?.startsAt).toBe('2026-11-13T23:30:00Z');expect(r.event?.priceKind).toBe('unknown');expect(JSON.stringify(r)).not.toContain('privateExample');
 data.entities.events.abc123.isFull=true;expect((await parseOaklandEvents(markup()))[0].event?.status).toBe('sold_out');
 data.entities.events.abc123.isFull=false;data.entities.events.abc123.registrationClosed=true;expect((await parseOaklandEvents(markup()))[0].event?.status).toBe('registration_closed');
 data.entities.events.abc123.definition.audienceIds=['missing'];await expect(parseOaklandEvents(markup())).rejects.toThrow('audience');
});

test('LAPL accepts percent-encoded index.php letters without rewriting the source link or relaxing the host rule',async()=>{
 const href='/%69%6E%64%65%78.%70%68%70/events/music-day';
 const [r]=await parseLaplEvents(lapl.replace('/events/music-day',href));
 expect(r.sourceUrl).toBe('https://www.lapl.org'+href);
 await expect(parseLaplEvents(lapl.replace('/events/music-day','https://evil.example'+href))).rejects.toThrow();
});
test('LAPL permits only the verified MakerSpace alias and checks its dated schedule and audience',async()=>{
 const html=lapl.replace('/events/music-day','/MonthlyMakerSpace').replace('Music Day','Van Nuys Monthly MakerSpace').replace('11/14/2026','11/16/2026').replace('An interactive program for all ages. Registration required.','Learn making.');
 const detail='<h1>Van Nuys Monthly MakerSpace</h1><ul class="p-event__tags__items"><li><a href="/events/search?audience=1557">Teens</a></li></ul><div class="c-schedule__item"><span class="c-schedule__date">11/16/2026</span><span class="c-schedule__time">12:00 PM - 1:00 PM</span><span class="c-schedule__capacity">25 spots left</span></div><div class="p-event__register">Register for This Event</div>';
 const requested:string[]=[];const [r]=await parseLaplEvents(html,{get:async url=>{requested.push(url);return {body:detail}}});
 expect(requested).toEqual(['https://www.lapl.org/MonthlyMakerSpace']);expect(r.event?.audiences).toEqual(['teens']);expect(r.event?.booking).toBe('recommended');
 await expect(parseLaplEvents(html)).rejects.toThrow();
 await expect(parseLaplEvents(html,{get:async()=>({body:detail.replace('11/16/2026','11/17/2026')})})).rejects.toThrow();
 await expect(parseLaplEvents(html.replace('/MonthlyMakerSpace','/UnreviewedAlias'))).rejects.toThrow();
 await expect(parseLaplEvents(html.replace('/MonthlyMakerSpace','https://evil.example/MonthlyMakerSpace'))).rejects.toThrow();
});

test('LAPL reads official numeric event links and only publishes the listed occurrence',async()=>{
 const url='https://www.lapl.org/event/13100';
 const card=lapl.replace('/events/music-day',url).replace('Music Day','Student Zone Homework Help').replace('An interactive program for all ages. Registration required.','Homework help for grades K–12.');
 const detail='<h1>Student Zone Homework Help</h1><div class="p-event__tags__items"><a href="/events/search?audience=1">Teens</a></div>';
 const [row]=await parseLaplEvents(card,{get:async requested=>{expect(requested).toBe(url);return {body:detail};}});
 expect(row.sourceUrl).toBe(url);expect(row.event?.date).toBe('2026-11-14');expect(row.event?.audiences).toEqual(['teens']);
 const spanish='https://www.lapl.org/es/events/la-care-and-blue-shield-community-resource-center';
 expect((await parseLaplEvents(card.replace(url,spanish)))[0].sourceUrl).toBe(spanish);
 for(const invalid of ['https://example.com/event/13100','/event/admin','/event/13100/extra','/es/admin/content'])await expect(parseLaplEvents(card.replace(url,invalid))).rejects.toThrow('Unexpected calendar event URL');
});
