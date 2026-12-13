import {expect,test} from 'bun:test';
import {parseHammerEvents,parseOmcaEvents} from './art-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const hammer=(date='Sat Nov 21',title='Art Lab',url='/programs-events/2026/art-lab')=>`<input name="start_date" value="11/15/2026"><article><a class="result-item--program" href="${url}"><h3 class="result-item__title">${title}</h3><span class="category">Kids</span><div class="result-item__occurrence">${date} <span class="occurrence__time">1:00 PM</span></div></a></article>`;
const detail=(text='For visitors of all ages. Children must be accompanied by guardians at all times.',ticket='This free program is not ticketed.',when='SCHEDULED SATURDAYS, 1–4PM',title='Art Lab')=>`<div class="page__top--program"><h1>${title}</h1><div class="occurrence">${when}</div></div><div class="page__content"><div class="field--name-field-paragraph-text">${text}</div><div class="field--name-field-program-credit"><p>Ticketing: ${ticket}</p><p>Parking: $9</p><p>The Hammer is dedicated to providing a comfortable and engaging experience for all ages.</p></div></div>`;
const ctx=(body:string)=>({get:async()=>({body})});
test('Hammer keeps optional member ticket benefits alongside public admission',async()=>{
 const body=detail().replace('<p>Parking:', '<p>Member Benefit: Members receive priority ticketing subject to availability.</p><p>Parking:');
 const [row]=await parseHammerEvents(hammer(),ctx(body));
 expect(row.conditions).toContain('priority ticketing subject to availability');
 expect(row.event?.priceKind).toBe('free');
});
test('Hammer verifies recurring all-ages art sessions, guardian conditions, free admission and end time',async()=>{
 const [r]=await parseHammerEvents(hammer(),ctx(detail()));expect(r.event?.startsAt).toBe('2026-11-21T13:00:00-08:00');expect(r.event?.endsAt).toBe('2026-11-21T16:00:00-08:00');expect(r.event?.audiences).toEqual(['all-ages']);expect(r.event?.priceKind).toBe('free');expect(r.event?.booking).toBe('not_required');expect(r.conditions).toContain('guardians');
});
test('Hammer specific ages override museum boilerplate and preserve reservations',async()=>{
 const [r]=await parseHammerEvents(hammer(),ctx(detail('Poetry workshop.','These free collaborative workshops are for students ages 8-14. Reservations encouraged, spots limited.')));
 expect(r.event?.audiences).toEqual(['children','teens']);expect(r.event?.ageLabel).toContain('8-14');expect(r.event?.booking).toBe('recommended');
});
test('Hammer paid tickets override generic free museum statements; film ages stay unknown',async()=>{
 const html=hammer('Tue Nov 17','Possible Love').replace('Kids','Screenings');
 const [r]=await parseHammerEvents(html,ctx(detail('A story about children and their families. Tickets: $10 Hammer members | $20 general admission. All public programs are free.','Limit 2 tickets per customer.','Tuesday Nov 17, 2026 1:00 PM','Possible Love')));
 expect(r.event?.priceKind).toBe('paid');expect(r.event?.priceLabel).toContain('$20');expect(r.event?.audiences).toEqual(['unspecified']);expect(r.event?.booking).toBe('required');
});
test('Hammer rejects missing year, unsafe URLs, malformed times and conflicting detail dates',async()=>{
 for(const html of [hammer().replace('11/15/2026',''),hammer('Sat Feb 30'),hammer('Sat Nov 21','Art Lab','https://evil.example/programs-events/2026/a'),hammer().replace('1:00 PM','25:00 PM')])await expect(parseHammerEvents(html,ctx(detail()))).rejects.toThrow();
 await expect(parseHammerEvents(hammer(),ctx(detail('x','Free.','Sunday Nov 22, 2026 1:00 PM')))).rejects.toThrow();
 await expect(parseHammerEvents(hammer())).rejects.toThrow();
});
const omca=(opts:Record<string,string>={})=>{const o={title:'Gallery Chats',date:'2026-12-19',start:'December 19 from 1:00 pm',end:'3:00 pm',cost:'Admission ticket required',tags:'Family',venue:'OMCA campus',url:'/event/gallery-chats/',...opts};return `<article class="tribe-events-calendar-list__event"><a class="tribe-events-calendar-list__event-title-link" href="${o.url}">${o.title}</a><time class="tribe-events-calendar-list__event-datetime" datetime="${o.date}"><span class="tribe-event-date-start">${o.start}</span> – <span class="${o.end.includes('pm')?'tribe-event-time':'tribe-event-date-end'}">${o.end}</span></time><ul class="tribe-event-categories"><li>${o.tags}</li></ul><address class="tribe-events-calendar-list__event-venue">${o.venue}</address><div class="tribe-events-calendar-list__event-description">A community event.</div><span class="tribe-events-c-small-cta__price">${o.cost}</span></article>`;};
test('OMCA uses visible occurrences, preserves cross-year and admission conditions, does not trust unrelated JSON',async()=>{
 const rows=await parseOmcaEvents(omca()+omca({date:'2027-01-03',start:'January 3, 2027 from 1:00 pm',end:'2:00 pm',title:'Architecture Walk',url:'/event/walk/2027-01-03/',cost:'Free',tags:'Conversation / Lecture'})+'<script type="application/ld+json">[{"@type":"Event","name":"Stale cached event"}]</script>');
 expect(rows).toHaveLength(2);expect(rows[0].event?.priceKind).toBe('paid');expect(rows[0].event?.audiences).toEqual(['children']);expect(rows[1].event?.date).toBe('2027-01-03');expect(rows[1].event?.priceKind).toBe('free');expect(rows[1].event?.endsAt).toBe('2027-01-03T14:00:00-08:00');
});
test('OMCA handles date-only ranges, membership restrictions and explicitly all-ages labels',async()=>{
 const [r]=await parseOmcaEvents(omca({date:'2026-12-05',start:'December 5',end:'December 6',cost:'Free for Members',tags:'All ages\nMembers'}));
 expect(r.event?.startsAt).toBeNull();expect(r.event?.endDate).toBe('2026-12-06');expect(r.event?.priceKind).toBe('mixed');expect(r.eligibility).toContain('会员');expect(r.event?.audiences).toEqual(['all-ages']);
});
test('OMCA omits a listing without a venue and keeps other verified locations',async()=>{
 const missingVenue=omca({title:'Unconfirmed location',url:'/event/unconfirmed/'}).replace(/<address[^>]*>.*?<\/address>/,'');
 const rows=await parseOmcaEvents(missingVenue+omca());
 expect(rows.map(row=>row.title)).toEqual(['Gallery Chats']);
});
test('OMCA skips shopping and reciprocity benefits, rejects changed venue/date/host and keeps unknown price unknown',async()=>{
 expect(await parseOmcaEvents(omca({title:'Semi-Annual Member Shop Sale'})+omca({title:'Member Bonus Reciprocity Week at Asian Art Museum'}))).toHaveLength(0);
 for(const change of [{date:'2026-02-30'},{venue:'New York'},{url:'https://evil.example/event/a'},{start:'December 18 from 1:00 pm'},{end:'25:00 pm'}])await expect(parseOmcaEvents(omca(change))).rejects.toThrow();
 expect((await parseOmcaEvents(omca({cost:'',tags:'Family'})))[0].event?.priceKind).toBe('unknown');
});
test('art events retain cancellation and registration status and obey publication freshness and end-time gates',async()=>{
 const now=new Date('2026-12-19T20:00:00Z');const rows=await parseOmcaEvents(omca()+omca({title:'Cancelled: Talk',url:'/event/cancel/'})+omca({title:'Sold Out: Talk',url:'/event/full/'})+omca({title:'Registration Closed: Talk',url:'/event/closed/'}));
 expect(rows.map(r=>r.event?.status)).toEqual(['scheduled','cancelled','sold_out','registration_closed']);
 const records=rows.map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-12-19'}));expect(buildDailySnapshot(records,now).records).toHaveLength(1);expect(buildDailySnapshot(records,new Date('2026-12-19T23:00:00Z')).records).toHaveLength(0);
 const future=(await parseOmcaEvents(omca({date:'2027-01-03',start:'January 3, 2027 from 1:00 pm'})))[0];expect(buildDailySnapshot([finalize(future,{fetchedAt:now.toISOString(),today:'2026-12-19'})],new Date('2026-12-22T20:00:00Z')).records).toHaveLength(0);
});
test('Hammer detail cancellation and ticket sellouts override a scheduled calendar card',async()=>{
 const [cancelled]=await parseHammerEvents(hammer(),ctx(detail('This event has been cancelled.')));expect(cancelled.event?.status).toBe('cancelled');
 const [sold]=await parseHammerEvents(hammer(),ctx(detail('For visitors of all ages.','Tickets are sold out.')));expect(sold.event?.status).toBe('sold_out');
});

test('Hammer Today filter uses an explicit detail year and omits unanchored recurrences', async()=>{
 const calendar=hammer().replace('11/15/2026','Today');
 const single=detail('Artists will lead the workshop.','This free program is not ticketed.','Saturday Nov 21, 2026 1:00 PM');
 const [row]=await parseHammerEvents(calendar,ctx(single));
 expect(row.event?.startsAt).toBe('2026-11-21T13:00:00-08:00');
 expect(await parseHammerEvents(calendar,ctx(detail()))).toEqual([]);
 await expect(parseHammerEvents(calendar,ctx(single.replace('Nov 21','Nov 28')))).rejects.toThrow();
});
