import {expect,test} from 'bun:test';
import {parseFleetEvents} from './san-diego-events';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const now=new Date('2026-11-26T20:00:00Z');
const list=(slug='test',teaser='')=>`<div class="group-wrapper"><div class="item-title"><a href="/events/${slug}">Science day</a></div><span class="teaser">${teaser}</span><div class="upnext">Dec 4 @ 3:00pm</div></div>`;
function detail({start='2026-12-04T15:00:00',end='2026-12-04T21:00:00',time='Dec 4 at 3:00–9:00pm',body='Free Museum Admission',venue='Fleet Science Center, 1875 El Prado San Diego, California 92101',state='open',extra=''}={}){
 const dates=start.replace(/[-:]/g,'')+'PST/'+end.replace(/[-:]/g,'')+'PST';
 return `<div id="block-flt2021-content"><h1>Science day</h1><div class="field--name-body"><p>${body}</p>${extra}</div></div><div class="view-dates-and-times-eva"><div class="${state} views-row"><div class="views-field-field-subtitle">Science day</div><div class="views-field-field-date-and-time-new">${time}</div><div class="views-field-body">Event description</div><div class="views-field-field-rsvp-ticket-link"></div><a href="https://outlook.live.com/calendar/0/deeplink/compose?startdt=${start}&amp;enddt=${end}&amp;subject=Science%20day&amp;location=${encodeURIComponent(venue)}">Outlook</a><a href="https://www.google.com/calendar/r/eventedit?dates=${dates}">GCal</a></div></div>`;
}
async function parse(html=detail(),index=list()){const calls:string[]=[];const rows=await parseFleetEvents(index,{get:async url=>{calls.push(url);return {body:html}}},now);expect(calls).toEqual(['https://www.fleetscience.org/events/test']);return rows;}
test('Fleet reads explicit same-host dates and publishes San Diego with 48h TTL',async()=>{
 const [r]=await parse();expect(r.regions).toEqual(['san-diego']);expect(r.event?.startsAt).toBe('2026-12-04T15:00:00-08:00');expect(r.event?.endsAt).toBe('2026-12-04T21:00:00-08:00');expect(r.event?.priceKind).toBe('free');expect(r.event?.audiences).toEqual(['unspecified']);
 const row=finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-26'});expect(buildDailySnapshot([row],now).records).toHaveLength(1);expect(buildDailySnapshot([row],new Date(now.getTime()+48*3600000)).records).toHaveLength(0);
});
test('does not assume current year from calendar cards or accept malformed dates',async()=>{
 await expect(parse(detail({start:'12-04T15:00:00'}))).rejects.toThrow();
 await expect(parse(detail({start:'2026-02-30T15:00:00'}))).rejects.toThrow();
});
test('rejects disagreement between visible time, Google, Outlook and list',async()=>{
 await expect(parse(detail({time:'Dec 5 at 3:00–9:00pm'}))).rejects.toThrow();
 await expect(parse(detail({time:'Dec 4 at 4:00–9:00pm'}))).rejects.toThrow();
 await expect(parse(detail().replace('20261204T150000PST','20261204T160000PST'))).rejects.toThrow();
 await expect(parse(detail(),list().replace('3:00pm','4:00pm'))).rejects.toThrow();
});
test('all-day midnight metadata does not invent midnight admission hours',async()=>{
 const [r]=await parse(detail({start:'2026-12-04T00:00:00',end:'2026-12-04T23:59:00',time:'Dec 4 at All day'}),list().replace('3:00pm','12:00am'));
 expect(r.event?.startsAt).toBeNull();expect(r.event?.endsAt).toBeNull();expect(r.event?.date).toBe('2026-12-04');
});
test('conditional free admission remains mixed and exact conditions survive',async()=>{
 const [r]=await parse(detail({body:'Admission is free for one visitor and an accompanying guest. Regular admission rates apply for additional visitors.'}));expect(r.event?.priceKind).toBe('mixed');expect(r.conditions).toContain('additional visitors');
 const [admission]=await parse(detail({body:'The lecture is free with general admission or a Senior Monday ticket.'}));expect(admission.event?.priceKind).toBe('mixed');
});
test('scope excludes off-site accordion age restriction; families are not all ages',async()=>{
 const [r]=await parse(detail({body:'Families are welcome.',extra:'<dl><dt>Other tour</dt><dd><p>Adults 18+ only</p></dd></dl>'}));expect(r.event?.audiences).toEqual(['children']);expect(r.conditions).not.toContain('18+');
 const [senior]=await parse(detail({body:'Discounted admission of $10.'}),list('test','For seniors 65 and better'));expect(senior.event?.audiences).toEqual(['seniors']);expect(senior.event?.ageLabel).toContain('65');
});
test('does not follow off-host detail URLs or publish off-site locations',async()=>{
 let called=false;await expect(parseFleetEvents(list().replace('/events/test','https://example.org/events/test'),{get:async()=>{called=true;return {body:''}}},now)).rejects.toThrow();expect(called).toBe(false);
 expect(await parse(detail({venue:'New York Museum'}))).toHaveLength(0);
 const truncatedSubject=(html:string)=>html.replace('subject=Science%20day','subject=Science');
 expect(await parse(truncatedSubject(detail({venue:'Barley & Sword Brewing North Park'})))).toHaveLength(0);
 await expect(parse(truncatedSubject(detail()))).rejects.toThrow('Fleet calendar title conflict');
});
test('sold-out records cannot enter publication',async()=>{
 const [r]=await parse(detail({state:'sold-out'}));expect(r.event?.status).toBe('sold_out');expect(buildDailySnapshot([finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-26'})],now).records).toHaveLength(0);
});
test('missing calendar structure fails instead of refreshing old records',async()=>{await expect(parseFleetEvents('<main>Changed</main>',{get:async()=>({body:''})},now)).rejects.toThrow();await expect(parse('<h1>Science day</h1>')).rejects.toThrow();});

test('a Fleet listing can show only the next date of a longer program',async()=>{
 const later=detail({start:'2027-01-04T15:00:00',end:'2027-01-04T21:00:00',time:'Jan 4 at 3:00–9:00pm'});
 const dates=later.slice(later.indexOf('<div class="view-dates-and-times-eva">'));
 const rows=await parse(detail()+dates);
 expect(rows.map(row=>row.event?.date)).toEqual(['2026-12-04']);
});
