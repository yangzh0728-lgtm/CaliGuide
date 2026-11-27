import { clean, decode, plainText, select } from './html';
import type { Resource } from './model';

export const benefitUrls = {
  prime: 'https://press.aboutamazon.com/2026/11/amazon-launches-partnership-with-uber-eats-featuring-0-delivery-fee-for-prime-members',
  laBenefits: 'https://sanitation.lacity.gov/services/find-residential-discounts-and-rebates',
  laPasses: 'https://www.lapl.org/explore-la',
  berkeleyTools: 'https://www.berkeleypubliclibrary.org/locations/tool-lending-library/borrowing-tools',
};
function base(sourceId: string, sourceUrl: string, category: Resource['category'], regions: Resource['regions']): Resource {
  return { sourceId, sourceUrl, category, regions, sourceRecordId: sourceId, title: '', address: null, schedule: null, eligibility: null, conditions: null, validFrom: null, validTo: null, warnings: [], evidence: '' };
}
function required<T>(value: T | null | undefined | false, field: string): T {
  if (!value) throw new Error(`Source layout or terms changed: missing ${field}`);
  return value;
}
export async function parsePrimeUber(html: string): Promise<Resource[]> {
  const text = plainText(html).replace(/\s+/g, ' ');
  const offer = required(text.match(/\$(\d+(?:\.\d+)?) off the first (two|\d+) Uber Eats (?:restaurant )?orders of \$(\d+(?:\.\d+)?) or more eligible for the first (\d+) days/i), 'Prime introductory offer');
  required(/U\.S\. Prime members/i.test(text) && /Amazon Shopping app/i.test(text), 'US membership and Amazon channel');
  const published = required(html.match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})T/), 'publication date')[1];
  const discount = Number(offer[1]), uses = offer[2] === 'two' ? 2 : Number(offer[2]), minimum = Number(offer[3]), days = Number(offer[4]);
  if (days < 1 || days > 366 || uses < 1 || uses > 100 || minimum <= 0 || discount <= 0) throw new Error('Unexpected promotion values');
  const estimatedEndDate = new Date(Date.parse(published + 'T00:00:00Z') + (days - 1) * 86400000).toISOString().slice(0, 10);
  return [{ ...base('amazon-prime-uber', benefitUrls.prime, 'coupons', ['los-angeles', 'bay-area']),
    title: `Amazon Prime × Uber Eats: $${discount} off each of first ${uses} $${minimum}+ orders`,
    eligibility: 'U.S. Prime members; participating restaurants and delivery coverage must be checked for the user’s address.',
    conditions: 'Order through Amazon.com/ubereats or the Amazon Shopping app. The introductory discount applies to the first qualifying orders in that channel. Check the displayed offer before payment; taxes, tips and other fees may remain. Prime Visa cashback is a separate offer.',
    tags: ['delivery', 'restaurants', 'membership', 'limited-time', 'us-wide'], validFrom: published,
    promotion: { discountPerOrder: discount, minimumSpend: minimum, maximumUses: uses, maximumTotalDiscount: discount * uses, currency: 'USD', membership: 'Amazon Prime (US)', redemptionChannel: 'Amazon website / Amazon Shopping app', redeemUrl: 'https://www.amazon.com/ubereats', durationDays: days, estimatedEndDate, expiryBasis: 'inferred_from_launch_duration', officialEndAt: null, code: null },
    warnings: ['expiry_inferred_not_confirmed', 'address_and_account_eligibility_required'],
    evidence: `$${discount} per eligible order; first ${uses} orders; $${minimum} minimum; ${days}-day launch promotion. Exact cutoff is not stated in this announcement.`,
  }];
}
export async function parseLaBenefits(html: string): Promise<Resource[]> {
  const text = plainText(html).replace(/\s+/g, ' ');
  required(/completely free water conservation items/i.test(text) && /showerheads and faucet aerators/i.test(text), 'free conservation goods');
  required(/LEAP provides residential customers with a free landscape design/i.test(text), 'free LEAP design');
  const links = await select(html, 'a');
  function destination(pattern: RegExp) {
    const href = decode(required(links.find(a => pattern.test(a.text))?.attrs.href, 'request link'));
    const url = new URL(href);
    if (url.protocol !== 'https:' || url.hostname !== 'www.ladwp.com') throw new Error('Unexpected benefit destination');
    return url.href;
  }
  return [{ ...base('la-household-benefits', benefitUrls.laBenefits, 'free-goods', ['los-angeles']), sourceRecordId: 'water-saving-items',
    title: 'LADWP free water-saving household items', materials: ['showerheads', 'faucet aerators'], tags: ['household', 'utilities'],
    benefit: { kind: 'giveaway', price: 'free', redeemUrl: destination(/Request Free Conservation Items/i) },
    eligibility: 'LADWP program; confirm customer eligibility and item limits on the request page.',
    conditions: 'The city lists home delivery of free conservation items; availability and fulfillment require a request.',
    warnings: ['request_and_stock_confirmation_required'], evidence: 'City program page lists free showerheads and faucet aerators delivered to homes.'
  }, { ...base('la-household-benefits', benefitUrls.laBenefits, 'services', ['los-angeles']), sourceRecordId: 'leap-design',
    title: 'LADWP LEAP free landscape design', tags: ['water-saving', 'garden', 'design'],
    benefit: { kind: 'free_service', price: 'free', redeemUrl: destination(/Learn more about LEAP/i) },
    eligibility: 'LADWP residential customers; confirm project qualifications with LEAP.',
    conditions: 'Free design assistance; this does not mean construction, plants or a landscaping project are free.',
    warnings: ['application_required'], evidence: 'City program page identifies LEAP residential landscape design as free.'
  }];
}
export async function parseLaPasses(html: string): Promise<Resource[]> {
  const lines = plainText(html).split('\n').map(clean);
  const eligibility = lines.filter(s => /Los Angeles residents 18|unable to accept e-cards|zip codes 90000|Student Success cards are not eligible/.test(s));
  required(/free or low-cost passes/i.test(lines.join(' ')) && eligibility.length >= 3, 'pass pricing and eligibility');
  return [{ ...base('lapl-culture-passes', benefitUrls.laPasses, 'culture', ['los-angeles']), title: 'Explore L.A. / Discover & Go museum and attraction passes',
    eligibility: eligibility.join(' '), tags: ['library', 'museums', 'family'],
    benefit: { kind: 'free_or_discounted_admission', price: 'mixed', redeemUrl: 'https://lapl.discoverandgo.net/' },
    conditions: 'Reserve with an eligible library card. Price, party size, availability and dates vary by attraction and pass; some passes have a cost.',
    warnings: ['reservation_required', 'not_all_passes_free'], evidence: 'LAPL offers free and discounted attraction passes, subject to card and residence requirements.' }];
}
export async function parseBerkeleyTools(html: string): Promise<Resource[]> {
  const lines = plainText(html).split('\n').map(clean);
  const eligibility = required(lines.find(s => /Only residents or property owners of the city of Berkeley/.test(s)), 'tool eligibility');
  const conditions = required(lines.find(s => /loan period of 7 days/.test(s) && /replacement fee/.test(s)), 'loan and damage terms');
  return [{ ...base('berkeley-tool-lending', benefitUrls.berkeleyTools, 'borrowing', ['bay-area']), title: 'Berkeley Public Library tool borrowing',
    eligibility, conditions, schedule: { loanDays: 7 }, tags: ['library', 'tools', 'repair', 'garden'],
    benefit: { kind: 'loan', price: 'not_stated', returnRequired: true, redeemUrl: benefitUrls.berkeleyTools },
    warnings: ['loan_fee_not_stated', 'stock_and_registration_confirmation_required'],
    evidence: 'Berkeley residents or property owners over 18 can borrow tools under the library’s registration and return rules.' }];
}
