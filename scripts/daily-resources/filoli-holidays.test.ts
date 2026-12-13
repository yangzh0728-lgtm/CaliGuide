import { expect, test } from 'bun:test';
import { parseFiloliHolidays } from './filoli-holidays';

const title = 'Flora Party: Holiday Wreaths';
const calendar = '<main><h1>Holidays at Filoli</h1><h3 data-hm-section="panel-title"><a href="/whats-on/events/flora-party-holiday-wreaths/">'+title+'</a><a href="https://example.org/tickets">Tickets</a></h3></main>';
function detail(day='2026-12-11') {
  const event = { '@type':'Event', name:title, startDate:day+'T00:00:00', endDate:day+'T00:00:00', eventStatus:'https://schema.org/EventScheduled', location:{address:{addressLocality:'Woodside, CA',streetAddress:'86 Cañada Rd'}} };
  const metadata = '<script type="application/ld+json">'+JSON.stringify(event)+'</script>';
  return '<main>'+metadata+metadata+'<h1>'+title+'</h1><ul class="icon-list strong"><li>Dec 11th 2026: 10am - 12pm<br><details><summary>More dates</summary><br>Dec 11th 2026: 2pm - 4pm</details></li><li>Tickets: $160, includes General Admission</li><li>Members receive 10% off</li></ul></main>';
}
test('uses the visible sessions, keeps paid member terms and reads only organizer details', async()=>{
  const rows=await parseFiloliHolidays(calendar,{get:async url=>{
    expect(url).toBe('https://filoli.org/whats-on/events/flora-party-holiday-wreaths/');
    return {body:detail()};
  }});
  expect(rows.map(r=>r.event?.startsAt)).toEqual(['2026-12-11T10:00:00-08:00','2026-12-11T14:00:00-08:00']);
  expect(rows[0].event?.priceKind).toBe('paid');
  expect(rows[0].conditions).toContain('Members receive 10% off');
  expect(rows[0].event?.audiences).toEqual(['unspecified']);
});
test('rejects conflicting official dates and honors visible sellouts',async()=>{
  await expect(parseFiloliHolidays(calendar,{get:async()=>({body:detail('2026-12-12')})})).rejects.toThrow('conflicts');
  const rows=await parseFiloliHolidays(calendar,{get:async()=>({body:detail().replace('</main>','<p>Sold out</p></main>')})});
  expect(rows.every(r=>r.event?.status==='sold_out')).toBe(true);
});
