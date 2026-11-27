import type { Resource } from './model';
import { clean, plainText, select } from './html';

export const urls = {
  westside: 'https://www.wsfb.org/our-services/need-food-help/',
  secondHarvest: 'https://www.shfb.org/get-food/',
  laGarden: 'https://sanitation.lacity.gov/services/free-mulch-and-topgro-compost',
  sfCompost: 'https://recpark.sf.gov/1181/Urban-Agriculture-Program',
  ucCompost: 'https://ucanr.edu/county/santa-clara-county-cooperative-extension/where-get-compost',
  groceryOutlet: 'https://www.groceryoutlet.com/app',
  berkeley: 'https://berkeleyca.gov/city-services/trash-recycling/free-compost-program',
  garrod: 'https://garrodfarms.com/hay-compost-firewood/',
};
const base = (sourceId: string, sourceUrl: string, category: Resource['category'], regions: Resource['regions']): Resource => ({
  sourceId, sourceUrl, category, regions, sourceRecordId: '', title: '', address: null, schedule: null, eligibility: null,
  conditions: null, validFrom: null, validTo: null, warnings: [], evidence: '',
});
const requireValue = (value: unknown, message: string): void => { if (!value) throw new Error(`Source format changed: ${message}`); };
const optional = (value: unknown): string | null => typeof value === 'string' && value.trim() ? plainText(value) : null;

export async function parseBerkeley(html: string): Promise<Resource[]> {
  const paragraphs = plainText(html).split('\n').map(line => line.trim()).filter(Boolean);
  const eligibility = paragraphs.find(p => p.startsWith('The City of Berkeley provides free compost to Berkeley residents.'));
  const replenishment = paragraphs.find(p => p.startsWith('Compost loads are delivered every Friday'));
  const hours = paragraphs.find(p => p.startsWith('Note: Community members can pick up compost'));
  const address = paragraphs.find(p => p.startsWith('Location: Berkeley Marina'))?.replace(/^Location:\s*/, '');
  const conditions = paragraphs.find(p => p.startsWith('The free compost is first-come, first-served'));
  requireValue(eligibility && replenishment && hours && address && conditions, 'Berkeley compost fields');
  return [{ ...base('berkeley-compost', urls.berkeley, 'garden', ['bay-area']), sourceRecordId: 'berkeley-marina', title: 'Berkeley Marina free compost', address: address!, materials: ['compost'],
    eligibility: eligibility!, conditions: conditions!, schedule: { hours, replenishment }, warnings: ['stock_not_verified'], evidence: [eligibility, address, hours, replenishment, conditions].join('\n') }];
}

export async function parseGarrod(html: string): Promise<Resource[]> {
  const items = (await select(html, 'p, li, h2, h3')).map(p => p.text);
  const free = items.find(p => p.startsWith('FREE if you load yourself.'));
  const conditions = items.find(p => p.startsWith('Need help loading?'));
  const address = items.find(p => p.startsWith('Our address is '))?.replace(/^Our address is /, '');
  const firstVisit = items.find(p => /^For your INITIAL VISIT/i.test(p));
  const repeatVisit = items.find(p => /^After your initial visit/i.test(p));
  const noStock = items.find(p => /NO COMPOST AT THIS TIME/i.test(p));
  requireValue(free && conditions && address && firstVisit && repeatVisit, 'Garrod compost instructions');
  return [{ ...base('garrod-compost', urls.garrod, 'garden', ['bay-area']), sourceRecordId: 'garrod-farms', title: 'Garrod Farms self-load compost', address: address!, materials: ['compost'],
    conditions: conditions!, schedule: { general: free, firstVisit, repeatVisit }, warnings: ['self_loading_required_for_free', 'eligibility_not_stated', ...(noStock ? ['source_reports_unavailable'] : ['stock_not_verified'])],
    evidence: [noStock, free, conditions, address, firstVisit, repeatVisit].filter(Boolean).join('\n') }];
}

export async function parseWestside(html: string): Promise<Resource[]> {
  const headers = await select(html, '#tablepress-1 thead th');
  const expectedHeaders = ['PANTRY', 'ADDRESS', 'ZIP', 'DAYS OF OPERATION', 'HOURS OF OPERATION', 'PHONE'];
  requireValue(headers.length === expectedHeaders.length && headers.every((h, i) => h.text.replace(/\s+/g, ' ') === expectedHeaders[i]), 'Westside table headers');
  // Each row has six columns. Parsing each column independently preserves multiline day/time pairs.
  const columns = await Promise.all([1, 2, 3, 4, 5, 6].map(n => select(html, `#tablepress-1 tbody tr td:nth-child(${n})`)));
  requireValue(columns[0].length > 0 && columns.every(c => c.length === columns[0].length), 'Westside table shape');
  return columns[0].map((cell, index) => {
    const c = columns.map(col => col[index].text);
    requireValue(c[0] && c[1] && /^\d{5}$/.test(c[2]), 'Westside name/address/ZIP');
    return { ...base('westside-food', urls.westside, 'food', ['los-angeles']), sourceRecordId: `${c[0]}|${c[1]}|${c[2]}`.replace(/\s+/g, ' '),
      title: cell.text, address: c[1], postalCode: c[2], phone: c[5] || null, schedule: { days: c[3], hours: c[4] },
      conditions: 'Call the pantry to confirm hours and eligibility before visiting.', warnings: ['eligibility_not_stated', ...(!c[3] || !c[4] ? ['schedule_not_stated'] : [])], evidence: c.join(' | ') };
  });
}

export async function parseSecondHarvest(body: string): Promise<Resource[]> {
  const data = JSON.parse(body);
  for (const key of ['locations', 'campaigns', 'schedules', 'events']) requireValue(data[key] && typeof data[key] === 'object' && !Array.isArray(data[key]), `Second Harvest ${key}`);
  requireValue(data.status === true && Object.keys(data.campaigns).length, 'Second Harvest successful nonempty response');
  const records: Resource[] = [];
  for (const campaign of Object.values(data.campaigns) as Array<{ [key: string]: any }>) {
    const loc = data.locations[campaign.siteId];
    requireValue(loc && campaign.campaignId && campaign.CampaignName && loc.street && loc.zip, 'Second Harvest campaign/location join');
    const schedules = Object.values(data.schedules).filter((s: any) => s.campaignId === campaign.campaignId) as Array<{ [key: string]: any }>;
    const events: NonNullable<Resource['events']> = [];
    for (const schedule of schedules) {
      for (const id of schedule.upcomingEvents ?? []) {
        const event = data.events[id];
        requireValue(event && event.eventDate && event.status, 'Second Harvest event join');
        events.push({ date: event.eventDate, time: optional(event.displayTime), status: event.status });
      }
    }
    const eligibility = { program: optional(campaign.programEligibility), income: optional(campaign.incomeEligibilityReqs), documents: optional(campaign.documentationReqs), zipRestrictions: optional(campaign.zipCodeRestrictions), restrictedZipCodes: optional(campaign.restrictedZipCodes), capacity: optional(campaign.siteCapacity) };
    const restricted = (eligibility.program && eligibility.program !== 'All') || (eligibility.capacity && eligibility.capacity !== 'Open') || (eligibility.zipRestrictions && eligibility.zipRestrictions !== 'None');
    records.push({ ...base('second-harvest-food', urls.secondHarvest, 'food', ['bay-area']),
      sourceRecordId: campaign.campaignId, sourceUrl: `${urls.secondHarvest}?campaignId=${encodeURIComponent(campaign.campaignId)}&detailSiteId=${encodeURIComponent(campaign.siteId)}`,
      title: campaign.CampaignName, address: `${loc.street}, ${loc.city}, ${loc.state} ${loc.zip}`, postalCode: loc.zip,
      coordinates: Number.isFinite(loc.lat) && Number.isFinite(loc.lng) ? { lat: loc.lat, lng: loc.lng } : null,
      eligibility, conditions: [campaign.specialInstructions, campaign.infoForNewClients, campaign.howOftenCanClientsGo, campaign.distributionAccess, campaign.neighborFamPickupInst].map(optional).filter(Boolean).join('\n'),
      schedule: { timezone: 'America/Los_Angeles', type: campaign.type, recurrences: schedules.map(s => ({ days: s.daysOfWeek ?? null, frequency: s.frequency ?? null, occurrence: s.weeklyOccurrence ?? null, startDate: s.startDate ?? null, endDate: s.endDate ?? null, sourceStartTime: s.startTime ?? null, sourceEndTime: s.endTime ?? null, details: optional(s.details) })), note: 'Use event displayTime for local times; raw Salesforce time-only values are retained without UTC conversion.' },
      events, validFrom: optional(campaign.startDate), validTo: optional(campaign.endDate),
      warnings: [...(campaign.isActive !== true ? ['inactive_program'] : []), ...(restricted ? ['restricted_or_capacity_limited'] : []), ...(!schedules.length ? ['schedule_not_stated'] : [])],
      evidence: JSON.stringify({ campaignId: campaign.campaignId, siteId: campaign.siteId, type: campaign.type, eligibility, isActive: campaign.isActive }),
    });
  }
  return records;
}

export async function parseLaGarden(html: string): Promise<Resource[]> {
  const paragraphs = await select(html, 'p');
  const eligibility = paragraphs.find(p => /absolutely FREE to all City of Los Angeles residents/i.test(p.text))?.text;
  requireValue(eligibility, 'LA resident eligibility');
  const locations = await select(html, '#pick-up-locations-and-hours li');
  requireValue(locations.length, 'LA garden locations');
  return locations.flatMap(row => row.text.split(/\n(?=[^:\n]+:\s)/)).map(text => {
    const match = text.match(/^([^:]+):\s*(.+?\bCA\s+(\d{5}))\.\s*Open\s+(.+?)\s*\(([^)]+)\)\s*\.?\s*$/);
    requireValue(match, 'LA garden address/hours');
    const [, title, address, zip, hours, replenishment] = match!;
    return { ...base('la-garden', urls.laGarden, 'garden', ['los-angeles']), sourceRecordId: `${title}|${address}`, title, address, postalCode: zip,
      materials: /Compost and Mulch available/i.test(replenishment) ? ['compost', 'mulch'] : ['mulch'],
      schedule: { hours, replenishment }, eligibility: eligibility!, conditions: 'Self-serve; bring your own shovel and sturdy containers. Availability is not guaranteed.',
      warnings: ['stock_not_verified'], evidence: text };
  });
}

export async function parseSfCompost(html: string): Promise<Resource[]> {
  const text = plainText(html);
  const yearImage = (await select(html, 'img')).map(e => e.attrs.alt ?? '').find(alt => /Compost Giveaway event dates for the year \d{4}/i.test(alt));
  const year = yearImage?.match(/\d{4}/)?.[0];
  requireValue(year, 'SF compost year explicitly stated in image alt');
  const section = text.slice(text.indexOf('Free Compost:'));
  const dates = section.match(/Date & Time:\s*([^]*?)Events start/)?.[1];
  const address = section.match(/Location:\s*([^]*?)(?:GOOGLE MAPS|APPLE MAPS|\n)/)?.[1]?.trim();
  const conditions = section.match(/This is a self-serve[^]*?Please bring your own shovels and containers\./)?.[0];
  requireValue(dates && address && conditions, 'SF dates/location/conditions');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const matches = [...dates!.matchAll(new RegExp(`(${months.join('|')})\\s+(\\d{1,2})`, 'g'))];
  requireValue(matches.length, 'SF explicit dates');
  return matches.map(match => {
    const date = `${year}-${String(months.indexOf(match[1]) + 1).padStart(2, '0')}-${match[2].padStart(2, '0')}`;
    return { ...base('sf-compost-events', urls.sfCompost, 'garden', ['bay-area']), sourceRecordId: `lake-merced:${date}`,
      title: 'Lake Merced free compost giveaway', address: address!, materials: ['compost'],
      schedule: { date, hours: 'Around sunrise to sundown; while supplies last', timezone: 'America/Los_Angeles' },
      conditions: clean(conditions!), validFrom: date, validTo: date, warnings: ['stock_not_verified', 'eligibility_not_stated'], evidence: `${yearImage}; ${dates}; ${address}; ${clean(conditions!)}` };
  });
}

export async function parseUcCompost(html: string): Promise<Resource[]> {
  const paragraphs = await select(html, 'p');
  const index = paragraphs.findIndex(p => /^Garrod\s+Farms\b/.test(p.text));
  const location = paragraphs[index]?.text;
  const conditions = paragraphs[index + 1]?.text;
  requireValue(index >= 0 && /FREE\s+compost if you load it yourself/i.test(conditions ?? ''), 'UC free self-load compost');
  const lines = location.split('\n');
  requireValue(lines.length >= 3 && /95070/.test(location), 'UC Garrod address');
  return [{ ...base('uc-compost', urls.ucCompost, 'garden', ['bay-area']), sourceRecordId: 'garrod-farms', title: lines[0], address: lines.slice(1).join(', '), postalCode: '95070',
    materials: ['compost'], conditions, phone: conditions.match(/\d{3}-\d{3}-\d{4}/)?.[0] ?? null,
    warnings: ['stock_not_verified', 'confirm_with_operator', 'self_loading_required_for_free', 'eligibility_not_stated', 'schedule_not_stated'], evidence: `${location}\n${conditions}` }];
}

export async function parseGroceryOutlet(html: string): Promise<Resource[]> {
  const app = (await select(html, '#loyalty-content .signup-desc'))[0]?.text;
  const email = (await select(html, '#email-content .signup-desc'))[0]?.text;
  requireValue(app && email, 'Grocery Outlet channel-specific descriptions');
  const amount = (text: string) => text.match(/\$(\d+(?:\.\d{2})?)\s+off\s+(?:a\s+)?\$(\d+(?:\.\d{2})?)/i);
  const appOffer = amount(app!);
  const emailOffer = amount(email!);
  requireValue(appOffer && emailOffer, 'Grocery Outlet offer amounts');
  const emailTexts = (await select(html, 'p, h6')).map(p => p.text.replace(/\s+/g, ' ')).filter(t => /email sign-ups receive a/i.test(t));
  const emailAmounts = new Set(emailTexts.map(amount).filter(Boolean).map(m => `${m![1]}|${m![2]}`));
  const conflict = emailAmounts.size > 1;
  const storeExamples = [...new Set((await select(html, 'option')).map(o => o.text).filter(t => /^(Los Angeles|San Francisco) -/.test(t)))];
  const regions: Resource['regions'] = [];
  if (storeExamples.some(t => t.startsWith('Los Angeles -'))) regions.push('los-angeles');
  if (storeExamples.some(t => t.startsWith('San Francisco -'))) regions.push('bay-area');
  requireValue(regions.length, 'Grocery Outlet target-region store entries');
  return (['app', 'email'] as const).map(channel => {
    const offer = channel === 'app' ? appOffer! : emailOffer!;
    return { ...base('grocery-outlet-coupons', urls.groceryOutlet, 'coupons', regions),
      sourceRecordId: `welcome-${channel}`, title: `Grocery Outlet new ${channel} sign-up offer`,
      coupon: { channel, discount: channel === 'email' && conflict ? null : Number(offer[1]), minimumSpend: Number(offer[2]), currency: 'USD', code: null, storeApplicability: 'confirm_with_store', storeExamples },
      eligibility: channel === 'app' ? 'New WOW! Crowd app registration; confirm eligibility in the official app.' : 'New email sign-up; confirm the issued offer.',
      conditions: 'An offer introduction, not a redeemable coupon code. Confirm exclusions, participating store and expiry on the coupon issued by Grocery Outlet.',
      warnings: ['expiry_not_stated', 'store_applicability_unverified', ...(channel === 'email' && conflict ? ['conflicting_email_offer_amounts'] : [])],
      evidence: channel === 'app' ? app! : [...new Set(emailTexts)].join('\n'),
    };
  });
}
