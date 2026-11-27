import {expect,test} from 'bun:test';
import * as adapter from './science-nature-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const now=new Date('2026-11-20T16:00:00Z');
const chabot=(title='Night Sky',price='$15 Adults, $7 Kids')=>`<article class="chabot-event"><h3 class="chabot-event__title"><a href="https://chabotspace.org/calendar/night-sky/">${title}</a></h3><span class="chabot-event__time-hours"><time datetime="2026-12-13T23:00:00-08:00">11:00 PM</time><time datetime="2026-12-14T03:00:00-08:00">3:00 AM</time></span><p class="chabot-event__price">${price}</p></article>`;
const chabotDetail=(content='For all ages.',member='Members get in free',title='Night Sky',price='$15 Adults, $7 Kids')=>`<h1 class="chabot-single__title">${title}</h1><p class="chabot-single__date">December 13, 2026—December 14, 2026</p><p class="chabot-single__time">11:00 PM—3:00 AM</p><p class="chabot-single__price">${price}</p><p class="chabot-single__member">${member}</p><a class="chabot-single__ticket">Buy Tickets</a><div class="chabot-single__content">${content}</div><footer>10000 Skyline Blvd Oakland, CA 94619</footer>`;
const arb=(title='Nature Class',time='9:15AM - 10:15AM:')=>`<table class="calendar"><tr><td class="day" rel="2026-11-22"><div class="event"><p class="time">${time}</p><h3><a href="https://arboretum.org/events/nature-class/2026-11-22">${title}</a></h3></div></td></tr></table>`;
const arbDetail=(content='Designed for children 0-5 years old; older siblings warmly welcome. Each new 6-week session has a different theme.',cost='Parent/Child Pair: Member- $230; Non-Member- $240. Advance online registration required.',title='Nature Class')=>`<div id="event-main-mobile-container"><h1>${title}</h1></div><p class="date">Sunday, November 22; 9:15AM - 10:15AM</p><div id="event-detail-column">${content}</div><div id="event-info-column"><div class="event-info-item"><h3>Cost</h3><p>${cost}</p></div></div><footer>301 North Baldwin Avenue, Arcadia, CA 91007</footer>`;
const ctx=(body:string)=>({get:async(_url:string)=>({body})});
test('new official crawlers are implemented',()=>{expect(typeof adapter.parseChabotEvents).toBe('function');expect(typeof adapter.parseArboretumEvents).toBe('function');});
test('Chabot preserves cross-midnight end and conditional member pricing',async()=>{
 const [r]=await adapter.parseChabotEvents(chabot(),ctx(chabotDetail()),now);
 expect(r.event?.endsAt).toBe('2026-12-14T03:00:00-08:00');expect(r.validTo).toBe('2026-12-14');expect(r.event?.audiences).toEqual(['all-ages']);expect(r.event?.priceKind).toBe('mixed');expect(r.event?.priceLabel).toContain('Members');expect(r.event?.booking).toBe('recommended');
});
test('Chabot 21+ excludes all-ages and families alone do not imply all-ages',async()=>{
 const [adult]=await adapter.parseChabotEvents(chabot('Paint','$45 Adults 21+'),ctx(chabotDetail('This special 21+ event.','Members get $10 off','Paint','$45 Adults 21+')),now);
 expect(adult.event?.audiences).toEqual(['adults']);expect(adult.event?.ageLabel).toContain('21+');
 const [family]=await adapter.parseChabotEvents(chabot(),ctx(chabotDetail('A family-friendly evening.')),now);expect(family.event?.audiences).not.toContain('all-ages');
});
test('Chabot rejects list/detail conflicts and nonofficial URLs before requests',async()=>{
 await expect(adapter.parseChabotEvents(chabot(),ctx(chabotDetail().replace('December 13, 2026','December 12, 2026')),now)).rejects.toThrow('conflict');
 await expect(adapter.parseChabotEvents(chabot(),ctx(chabotDetail().replace('11:00 PM','10:00 PM')),now)).rejects.toThrow('conflict');
 let fetched=false;await expect(adapter.parseChabotEvents(chabot().replace('chabotspace.org','evil.example'),{get:async()=>{fetched=true;return {body:''}}},now)).rejects.toThrow('URL');expect(fetched).toBe(false);
});
test('Chabot keeps admission exclusions and excludes sold out or cancelled in publication',async()=>{
 const [r]=await adapter.parseChabotEvents(chabot(),ctx(chabotDetail('Admission is limited to this event and does not include access to the Planetarium. Tickets are sold out.')),now);
 expect(r.conditions).toContain('does not include');expect(r.event?.status).toBe('sold_out');
 expect(buildDailySnapshot([finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-20'})],now).records).toHaveLength(0);
});
test('Arboretum preserves child range, session cost, guardian and required booking',async()=>{
 const [r]=await adapter.parseArboretumEvents(arb(),ctx(arbDetail()),now);
 expect(r.regions).toEqual(['los-angeles']);expect(r.event?.startsAt).toBe('2026-11-22T09:15:00-08:00');expect(r.event?.audiences).toEqual(['children']);expect(r.event?.ageLabel).toContain('0-5');expect(r.eligibility).toContain('older siblings');expect(r.conditions).toContain('6-week');expect(r.event?.priceKind).toBe('paid');expect(r.event?.priceLabel).toContain('$240');expect(r.event?.booking).toBe('required');
});
test('Arboretum member eligibility and 12+ recommended age survive',async()=>{
 const [r]=await adapter.parseArboretumEvents(arb('Member Workshop'),ctx(arbDetail('For Garden Sustainers and above. Recommended for ages 12 and up.','Free for members only.','Member Workshop')),now);
 expect(r.eligibility).toContain('Garden Sustainers');expect(r.event?.audiences).not.toContain('all-ages');expect(r.event?.ageLabel).toContain('12');expect(r.event?.priceKind).toBe('mixed');
});
test('Arboretum refuses wrong date, malformed time and offsite or virtual venues',async()=>{
 await expect(adapter.parseArboretumEvents(arb(),ctx(arbDetail().replace('November 22','November 23')),now)).rejects.toThrow('conflict');
 await expect(adapter.parseArboretumEvents(arb().replace('rel="2026-11-22"','rel="2026-11-23"'),ctx(arbDetail()),now)).rejects.toThrow('conflict');
 await expect(adapter.parseArboretumEvents(arb('Nature Class','29:15AM - 10:15AM:'),ctx(arbDetail()),now)).rejects.toThrow('time');
 expect(await adapter.parseArboretumEvents(arb(),ctx(arbDetail('This event is on Zoom.')),now)).toHaveLength(0);
});
test('refund or future-weather cancellation policies do not cancel scheduled events',async()=>{
 const [r]=await adapter.parseArboretumEvents(arb(),ctx(arbDetail('Cancellation & Refund Policy. Event will be cancelled due to weather related concerns and participants will be notified.')),now);
 expect(r.event?.status).toBe('scheduled');
 const [closed]=await adapter.parseArboretumEvents(arb(),ctx(arbDetail('Registration is closed.')),now);expect(closed.event?.status).toBe('registration_closed');
});
test('bounded detail requests and past events do not get fetched',async()=>{
 let fetched=0;const context={get:async()=>{fetched++;return {body:chabotDetail()}}};
 await adapter.parseChabotEvents(Array.from({length:20},(_,i)=>chabot().replace('/night-sky/',`/night-sky-${i}/`)).join(''),context,now);expect(fetched).toBe(12);
 fetched=0;expect(await adapter.parseArboretumEvents(arb(),{get:async()=>{fetched++;return {body:arbDetail()}}},new Date('2026-12-01T16:00:00Z'))).toHaveLength(0);expect(fetched).toBe(0);
});
test('paid tuition plus feel free to explore is paid, not a free admission benefit',async()=>{
 const [r]=await adapter.parseArboretumEvents(arb(),ctx(arbDetail('Recommended for ages 12 and up.','Members: $25 Non-members: $35. Admission to the Arboretum included. Feel free to explore before class.')),now);
 expect(r.event?.priceKind).toBe('paid');expect(r.event?.ageLabel).toContain('Recommended');
});
test('terms are deduplicated and do not repeat boilerplate refund paragraphs',async()=>{
 const content='A 6-week session. Your registration confirms your understanding of and agreement with this policy. A 6-week session.';
 const [r]=await adapter.parseArboretumEvents(arb(),ctx(arbDetail(content)),now);
 expect(r.conditions?.match(/A 6-week session/g)?.length).toBe(1);expect(r.conditions).not.toContain('Your registration confirms');
});
test('changed or external event venue is rejected',async()=>{
 await expect(adapter.parseChabotEvents(chabot(),ctx(chabotDetail('Location: New York City.')),now)).rejects.toThrow('venue');
 await expect(adapter.parseArboretumEvents(arb(),ctx(arbDetail('Location: San Diego.')),now)).rejects.toThrow('venue');
});
test('registered new sources publish scheduled rows and expire after 48 hours',async()=>{
 const a=await adapter.parseChabotEvents(chabot(),ctx(chabotDetail()),now);
 const b=await adapter.parseArboretumEvents(arb(),ctx(arbDetail()),now);
 const records=[...a,...b].map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-20'}));
 expect(buildDailySnapshot(records,now).records).toHaveLength(2);
 expect(buildDailySnapshot(records,new Date(now.getTime()+48*3600000)).records).toHaveLength(0);
});
