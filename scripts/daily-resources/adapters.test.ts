import { describe, expect, test } from 'bun:test';
import { parseWestside, parseSecondHarvest, parseLaGarden, parseSfCompost, parseUcCompost, parseGroceryOutlet, parseBerkeley, parseGarrod } from './adapters';
import { finalize, reconcile } from './model';

const context = { fetchedAt: '2026-11-11T04:00:00.000Z', today: '2026-11-10' };
const pantry = `<table id="tablepress-1"><thead><tr><th>PANTRY</th><th>ADDRESS</th><th>ZIP</th><th>DAYS OF OPERATION</th><th>HOURS OF OPERATION</th><th>PHONE</th></tr></thead><tbody><tr><td>Example Pantry</td><td>123 Example St.<br>Los Angeles</td><td>90001</td><td>Monday<br>Wednesday</td><td>10–11 am<br>1–2 pm</td><td>(310) 555-0100</td></tr></tbody></table>`;

describe('source-specific parsing', () => {
  test('Berkeley separates replenishment from pickup times and preserves resident limits', async () => {
    const html = `<main><p>The City of Berkeley provides free compost to Berkeley residents. Compost is available for pickup year-round at the Berkeley Marina.</p><p>Compost loads are delivered every Friday, usually by 6:30 a.m. A second load is delivered on Tuesdays when demand is high in the spring/summer (March-August).</p><p>Note: Community members can pick up compost at any time, subject to availability.</p><p>Location: Berkeley Marina, on the East side of Marina Blvd, just South of the Doubletree Hotel</p><p>The free compost is first-come, first-served, and City staff cannot guarantee or confirm availability of compost. Bring your own shovels.</p></main>`;
    const [row] = await parseBerkeley(html);
    expect(row.materials).toEqual(['compost']);
    expect(row.eligibility).toContain('Berkeley residents');
    expect(row.schedule?.hours).toContain('any time');
    expect(row.schedule?.replenishment).toContain('Friday');
  });
  test('supplier stock notice overrides its general free-compost description', async () => {
    const html = `<h2>Compost</h2><h3>NO COMPOST AT THIS TIME</h3><p>FREE if you load yourself. Available 7 days a week.</p><p>Need help loading? $10 per yard ($20 minimum) Monday-Friday only. Call 408.867.9527 to make a loading appointment.</p><p>Our address is 22645 Garrod Rd., Saratoga CA.</p><p>For your INITIAL VISIT, come between 12-5 pm, and follow signs to the WINERY.</p><p>After your initial visit, you may pick up between 9 am and 5 pm.</p>`;
    const [row] = await parseGarrod(html);
    expect(finalize(row, context).availability).toBe('unavailable');
    expect(row.conditions).toContain('$10');
    expect(row.schedule?.firstVisit).toContain('12-5 pm');
  });
  test('Berkeley mixed blocks keep address separate from the pickup note', async () => {
    const html = `<p>The City of Berkeley provides free compost to Berkeley residents.</p><div>Compost loads are delivered every Friday.</div><p>Note: Community members can pick up compost at any time.<br><br>Location: Berkeley Marina, East side of Marina Blvd</p><p>The free compost is first-come, first-served; bring a shovel.</p>`;
    const [row] = await parseBerkeley(html);
    expect(row.address).toBe('Berkeley Marina, East side of Marina Blvd');
    expect(row.schedule?.hours).not.toContain('Location:');
  });
  test('pantry table retains paired lines, does not treat headers as locations', async () => {
    const rows = await parseWestside(pantry);
    expect(rows).toHaveLength(1);
    expect(rows[0].address).toContain('Los Angeles');
    expect(rows[0].schedule).toEqual({ days: 'Monday\nWednesday', hours: '10–11 am\n1–2 pm' });
    expect(rows[0].eligibility).toBeNull();
  });
  test('missing pantry table is a parser failure, not an empty successful crawl', async () => {
    await expect(parseWestside('<html>Access denied</html>')).rejects.toThrow();
  });
  test('one malformed pantry row fails the source rather than silently dropping a location', async () => {
    await expect(parseWestside(pantry.replace('90001', ''))).rejects.toThrow();
  });
  test('reordered source columns require review instead of mislabeling a phone as hours', async () => {
    await expect(parseWestside(pantry.replace('<th>HOURS OF OPERATION</th><th>PHONE</th>', '<th>PHONE</th><th>HOURS OF OPERATION</th>'))).rejects.toThrow();
  });
  test('food JSON joins campaigns, locations, schedules, and events with restrictions', async () => {
    const data = {
      status: true,
      locations: { l1: { siteId: 'l1', name: 'Example', street: '123 Main', city: 'San Jose', county: 'Santa Clara', state: 'CA', zip: '95112', lat: 37.3, lng: -121.8 } },
      campaigns: { c1: { campaignId: 'c1', siteId: 'l1', CampaignName: 'Example groceries', type: 'Free Groceries', isActive: true, endDate: '2027-06-30', programEligibility: 'Seniors', zipCodeRestrictions: 'Yes', restrictedZipCodes: '95112', documentationReqs: 'Photo ID', siteCapacity: 'Waitlist' } },
      schedules: { s1: { scheduleId: 's1', campaignId: 'c1', daysOfWeek: 'Tuesday', frequency: 'weekly', startTime: '10:00:00.000Z', endTime: '11:00:00.000Z', upcomingEvents: ['e1', 'e2'] } },
      events: { e1: { eventId: 'e1', scheduleId: 's1', status: 'Active', eventDate: '2026-11-17', displayTime: '10am - 11am' }, e2: { eventId: 'e2', scheduleId: 's1', status: 'Cancelled', eventDate: '2026-11-24', displayTime: '10am - 11am' } },
    };
    const rows = await parseSecondHarvest(JSON.stringify(data));
    expect(rows).toHaveLength(1);
    expect(rows[0].eligibility).toMatchObject({ program: 'Seniors', restrictedZipCodes: '95112', documents: 'Photo ID', capacity: 'Waitlist' });
    expect(rows[0].events).toHaveLength(2);
    expect(rows[0].events![1].status).toBe('Cancelled');
    expect(rows[0].schedule).toMatchObject({ timezone: 'America/Los_Angeles' });
    expect(rows[0].warnings).toContain('restricted_or_capacity_limited');
    const finalized = finalize(rows[0], context);
    expect(finalized.upcomingEvents).toHaveLength(1);
    expect(finalized.publicationStatus).toBe('draft');
    data.campaigns.c1.siteId = 'missing';
    await expect(parseSecondHarvest(JSON.stringify(data))).rejects.toThrow();
  });
  test('LA garden keeps resident restrictions and separates delivery days from opening hours', async () => {
    const html = `<main><p>This material is available absolutely FREE to all City of Los Angeles residents. Just bring your own shovel and sturdy containers.</p><div id="pick-up-locations-and-hours"><p>All locations are self-serve.</p><ul><li>Example Site: 123 Test Street, Los Angeles, CA 90001. Open every day, 7:00 a.m. – 5:00 p.m. (Mulch delivered on Wednesdays)</li></ul></div></main>`;
    const [row] = await parseLaGarden(html);
    expect(row.materials).toEqual(['mulch']);
    expect(row.schedule).toMatchObject({ hours: 'every day, 7:00 a.m. – 5:00 p.m.', replenishment: 'Mulch delivered on Wednesdays' });
    expect(row.eligibility).toContain('City of Los Angeles residents');
  });
  test('SF dates come from source year, expired events stay expired; negated mulch is not a material', async () => {
    const html = `<main><div><strong>Free Compost</strong>:</div><div>Date &amp; Time: Tuesdays April 14, October 13. Events start around sunrise and end at sundown.<br>Location: Sunset Circle Parking Lot of Lake Merced (Sunset Boulevard &amp; Lake Merced Boulevard) <a>GOOGLE MAPS</a></div><p>This is a self-serve unstaffed, compost ONLY event. 5-bucket limit per person, no commercial use. There will not be any mulch, seeds plant starts. Please bring your own shovels and containers.</p><img alt="Compost Giveaway event dates for the year 2026"></main>`;
    const rows = await parseSfCompost(html);
    expect(rows).toHaveLength(2);
    expect(rows[1].validTo).toBe('2026-10-13');
    expect(rows[0].materials).toEqual(['compost']);
    expect(finalize(rows[1], context).availability).toBe('expired');
    await expect(parseSfCompost(html.replace('2026', ''))).rejects.toThrow();
  });
  test('LA source sometimes puts two distinct sites in one li separated by br', async () => {
    const html = `<p>This material is available absolutely FREE to all City of Los Angeles residents.</p><div id="pick-up-locations-and-hours"><li>Site One: 123 Main St, Los Angeles, CA 90001. Open every day, 7 am – 5 pm (Mulch delivered on Fridays) .<br>Site Two: 456 Main St, Los Angeles, CA 90002. Open weekdays, 7 am – 3 pm (Mulch delivered on Mondays)</li></div>`;
    const rows = await parseLaGarden(html);
    expect(rows).toHaveLength(2);
    expect(rows[1].postalCode).toBe('90002');
  });
  test('UC list extracts free self-loading, never the adjacent paid supplier', async () => {
    const html = `<main><p><strong>Garrod&nbsp;Farms</strong><br>22645 Garrod Road<br>Saratoga, CA 95070</p><p>FREE compost if you load it yourself, OR $10 per yard ($20 minimum) if they load it for you (Monday-Friday only); make a loading appointment via phone: 408-867-9527</p><p>Paid Supplier<br>705 Other Road</p><p>($20 - $60 per cubic yard)</p></main>`;
    const rows = await parseUcCompost(html);
    expect(rows).toHaveLength(1);
    expect(rows[0].conditions).toContain('if you load it yourself');
    expect(rows[0].conditions).toContain('$10');
    expect(rows[0].address).toContain('95070');
  });
  test('coupon channels stay separate and conflicting email amounts are quarantined', async () => {
    const html = `<p>New email sign-ups receive a coupon for $5 off a $25 purchase!</p><div id="loyalty-content"><h6 class="signup-desc">Download the app; digital offers including a $5 off $25 coupon when you register for the WOW! Crowd</h6></div><div id="email-content"><h6 class="signup-desc">New email sign-ups receive a coupon for $3 off a $25 purchase!</h6></div><select><option>Los Angeles - 123 Example St</option><option>San Francisco - 456 Example St</option></select>`;
    const rows = await parseGroceryOutlet(html);
    expect(rows).toHaveLength(2);
    expect(rows[0].coupon).toMatchObject({ channel: 'app', discount: 5, minimumSpend: 25, code: null });
    expect(rows[0].validTo).toBeNull();
    expect(rows[0].coupon?.storeExamples).toHaveLength(2);
    expect(finalize(rows[0], context).availability).toBe('needs_verification');
    expect(rows[1].coupon?.discount).toBeNull();
    expect(rows[1].warnings).toContain('conflicting_email_offer_amounts');
    expect(finalize(rows[1], context).availability).toBe('needs_verification');
    await expect(parseGroceryOutlet(html.replace(/<select>[^]*?<\/select>/, ''))).rejects.toThrow();
  });
});

describe('normalization and failure retention', () => {
  test('IDs survive schedule updates; local date and future events are not claimed current', async () => {
    const [row] = await parseWestside(pantry);
    expect(finalize(row, context).id).toBe(finalize({ ...row, schedule: { hours: 'changed' } }, context).id);
    expect(finalize({ ...row, validFrom: '2026-11-11' }, context).availability).toBe('upcoming');
  });
  test('end dates are inclusive in California and stale rows retain the original fetch time', async () => {
    const [row] = await parseWestside(pantry);
    expect(finalize({ ...row, validTo: '2026-11-10' }, context).availability).toBe('listed');
    const old = finalize(row, context);
    const result = reconcile([old], [], [{ sourceId: old.sourceId, status: 'failed' }], '2026-11-12');
    expect(result[0].fetchedAt).toBe(context.fetchedAt);
    expect(result[0].availability).toBe('needs_verification');
    expect(result[0].warnings).toContain('source_fetch_failed');
  });
  test('missing records from a successful refresh remain flagged; duplicate IDs do not accumulate', async () => {
    const [row] = await parseWestside(pantry);
    const old = finalize(row, context);
    const current = finalize({ ...row, schedule: { hours: 'updated' } }, context);
    expect(reconcile([old], [current, current], [{ sourceId: old.sourceId, status: 'ok' }], context.today)).toHaveLength(1);
    expect(reconcile([old], [], [{ sourceId: old.sourceId, status: 'ok' }], context.today)[0].warnings).toContain('not_seen_in_latest_fetch');
  });
});
