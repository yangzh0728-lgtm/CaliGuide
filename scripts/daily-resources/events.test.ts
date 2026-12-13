import {expect,test} from 'bun:test';
import {parseSfplEvents,parsePetersenEvents,losAngelesTime} from './events';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
import {filterDailyResources} from '../../src/lib/dailyResources';

const sfpl=`<article class="event--teaser"><time datetime="2026-11-13T14:00:00-08:00/2026-11-13T16:00:00-08:00">Friday afternoon</time><h2 class="event__title"><a href="/events/2026/11/13/craft">Craft &amp; Play</a></h2><div class="event__audience"><a>All Ages</a><a>Adults</a></div><a class="event__location--short-label">Main Library</a></article>`;
test('SFPL preserves source audience and exact times without inventing free admission or registration',async()=>{
 const [r]=await parseSfplEvents(sfpl);
 expect(r.event?.audiences).toContain('all-ages');expect(r.event?.startsAt).toBe('2026-11-13T14:00:00-08:00');
 expect(r.event?.priceKind).toBe('unknown');expect(r.event?.booking).toBe('unknown');
 const [free]=await parseSfplEvents(sfpl+'<p>All programs and events are free and open to the public.</p>');expect(free.event?.priceKind).toBe('free');
 expect(r.sourceUrl).toBe('https://sfpl.org/events/2026/11/13/craft');
 const [adult]=await parseSfplEvents(sfpl.replace('<a>All Ages</a>',''));
 expect(adult.event?.audiences).not.toContain('all-ages');
 await expect(parseSfplEvents(sfpl.replace('2026-11-13T16:00:00-08:00','invalid'))).rejects.toThrow();
});
test('Petersen calendar handles local daylight time, unknown ages, sold-out and explicit STEM details',async()=>{
 const body=`<article class="events-v2__card" data-date="2026-11-13" data-free="false" data-sold-out="true"><h3 class="events-v2__card-title">STEM Night</h3><div class="events-v2__card-meta-row"><span>Friday, November 13, 2026</span></div><div class="events-v2__card-meta-row"><span>6:00 PM – 8:00 PM</span></div><div class="events-v2__card-meta-row"><span>Petersen Automotive Museum</span></div><a class="events-v2__card-cta" href="/pages/petersen-event/stem-nights">View Event</a></article>`;
 const [unknown]=await parsePetersenEvents(body);expect(unknown.event?.audiences).toEqual(['unspecified']);expect(unknown.event?.status).toBe('sold_out');
 expect(await parsePetersenEvents(body.replace('Petersen Automotive Museum','Javits Convention Center'))).toHaveLength(0);
 const [r]=await parsePetersenEvents(body,{get:async()=>({body:'<main><h1>STEM Night</h1><h4>Friday, November 13 | 6:00 PM – 8:00 PM</h4><p>Families of all ages</p><p>Kids under 4 are free!</p><span class="experience-tickets__price">$ 10.00</span><h2>Get Tickets Today</h2></main>'})});
 await expect(parsePetersenEvents(body,{get:async()=>({body:'<h1>STEM Night</h1><p>Friday, December 13 | 6:00 PM – 8:00 PM</p>'})})).rejects.toThrow('conflicts');
 expect(r.event?.audiences).toEqual(['all-ages']);expect(r.event?.priceKind).toBe('mixed');expect(r.event?.priceLabel).toContain('10.00');
 expect(losAngelesTime('2026-11-13','18:00')).toBe('2026-11-13T18:00:00-08:00');
 expect(losAngelesTime('2026-07-13','18:00')).toBe('2026-07-13T18:00:00-07:00');
});
test('event projection retires ended/cancelled records and filters audiences without treating adults as all-ages',async()=>{
 const [r]=await parseSfplEvents(sfpl);const now=new Date('2026-11-13T22:00:00Z');
 const row=finalize(r,{today:'2026-11-13',fetchedAt:now.toISOString()});
 const s=buildDailySnapshot([row],now);expect(s.records).toHaveLength(1);
 expect(filterDailyResources(s.records,{region:'bay-area',category:'events',query:'',audience:'all-ages'},now)).toHaveLength(1);
 expect(buildDailySnapshot([row],new Date('2026-11-14T00:00:00Z')).records).toHaveLength(0);
 expect(buildDailySnapshot([{...row,event:{...row.event!,status:'cancelled'}}],now).records).toHaveLength(0);
 expect(buildDailySnapshot([{...row,event:{...row.event!,status:'sold_out'}}],now).records).toHaveLength(0);
});

test('Petersen free listings require detail evidence and conflicting program hours stay hidden',async()=>{
 const calendar='<article class="events-v2__card" data-date="2026-12-04" data-free="true"><h3 class="events-v2__card-title">Workshop</h3><div class="events-v2__card-meta-row"><span>11:00 AM – 1:00 PM</span><span>Petersen Automotive Museum</span></div><a class="events-v2__card-cta" href="/pages/petersen-event/workshop">View</a></article>';
 const detail=(description:string,schedule='')=>'<h1 class="event-detail__hero-title">Workshop</h1>'+Object.entries({Date:'December 4, 2026',Time:'11:00 AM – 1:00 PM',Location:'Petersen Automotive Museum',Price:'Free'}).map(([k,v])=>'<div class="event-detail__info-item"><span class="event-detail__info-label">'+k+'</span><span class="event-detail__info-value">'+v+'</span></div>').join('')+'<div class="event-detail__description"><p>'+description+'</p></div><div class="event-detail__extras-block--schedule"><p>'+schedule+'</p></div>';
 const parse=async(html:string)=>(await parsePetersenEvents(calendar,{get:async()=>({body:html})}))[0];
 expect((await parsePetersenEvents(calendar))[0].event?.priceKind).toBe('unknown');
 const conditional=await parse(detail('For kids (ages 7-11). The workshop is free with the purchase of museum admission.'));
 expect(conditional.event?.priceKind).toBe('mixed');expect(conditional.eligibility).toContain('7-11');
 const open=await parse(detail('This program is free and open to the community. No registration is required.'));
 expect(open.event?.priceKind).toBe('free');expect(open.event?.booking).toBe('not_required');
 const conflict=await parse(detail('This program is free and open to the community.','11AM - 2 PM'));
 expect(conflict.warnings).toContain('conflicting_event_details');
});
