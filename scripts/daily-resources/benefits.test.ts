import { expect, test } from 'bun:test';
import { parsePrimeUber, parseLaBenefits, parseLaPasses, parseBerkeleyTools } from './benefits';
import { finalize } from './model';
const prime = `<script type="application/ld+json">{"datePublished":"2026-11-05T11:00:00Z"}</script><p>New benefit for U.S. Prime members. Prime members can get started with $20 off the first two Uber Eats orders of $25 or more eligible for the first 14 days.</p><p>Available through Amazon.com and in the Amazon Shopping app. Prime Visa gets 5% back through December 5, 2026.</p>`;
test('Prime extracts per-order amount, uses, threshold and duration without confusing Visa expiry', async () => {
  const [row] = await parsePrimeUber(prime);
  expect(row.promotion).toMatchObject({ discountPerOrder: 20, maximumUses: 2, minimumSpend: 25, maximumTotalDiscount: 40, durationDays: 14, estimatedEndDate: '2026-11-18', expiryBasis: 'inferred_from_launch_duration' });
  expect(row.validTo).toBeNull();
  expect(row.regions).toHaveLength(2);
  expect(finalize(row, { fetchedAt: '2026-11-11T00:00:00Z', today: '2026-11-10' }).availability).toBe('needs_verification');
});
test('Prime amounts come from source and missing campaign text fails closed', async () => {
  expect((await parsePrimeUber(prime.replace('$20', '$15')))[0].promotion?.maximumTotalDiscount).toBe(30);
  await expect(parsePrimeUber('<p>Prime Visa gets 5% back.</p>')).rejects.toThrow();
});
test('free items and services stay distinct from purchase rebates', async () => {
  const rows = await parseLaBenefits(`<h2>Free Water Conservation Items</h2><p>You can request completely free water conservation items, like specialized showerheads and faucet aerators, sent right to your home from LADWP.</p><a href="https://www.ladwp.com/items">Request Free Conservation Items</a><p>LADWP's LEAP provides residential customers with a free landscape design and helps you navigate the upgrade process.</p><a href="https://www.ladwp.com/leap">Learn more about LEAP</a><p>Get cash back on a new washer.</p>`);
  expect(rows.map(r => r.category)).toEqual(['free-goods', 'services']);
  expect(rows[0].benefit?.kind).toBe('giveaway');
  expect(rows[1].benefit?.kind).toBe('free_service');
});
test('culture passes preserve mixed pricing and card restrictions', async () => {
  const [row] = await parseLaPasses(`<p>Reserve free or low-cost passes.</p><p>This program is available to Los Angeles residents 18 and over with an LAPL card in good standing.</p><p>We are unable to accept e-cards.</p><p>You must reside within zip codes 90000 - 93599 to be eligible.</p><p>Student Success cards are not eligible.</p>`);
  expect(row.benefit?.kind).toBe('free_or_discounted_admission');
  expect(row.eligibility).toContain('90000');
  expect(row.eligibility).toContain('Student Success');
});
test('borrowing is not a giveaway; unknown loan fee and damage fees remain visible', async () => {
  const [row] = await parseBerkeleyTools(`<p>Only residents or property owners of the city of Berkeley over the age of 18 are eligible to borrow tools. No more than 10 items may be borrowed at any one time.</p><p>Tools have a loan period of 7 days. The Library charges a replacement fee for lost or damaged tools.</p>`);
  expect(row.benefit).toMatchObject({ kind: 'loan', price: 'not_stated', returnRequired: true });
  expect(row.conditions).toContain('replacement fee');
});
