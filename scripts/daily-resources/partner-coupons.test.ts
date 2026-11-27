import { expect, test } from 'bun:test';
import { parseChaseDoorDash, parseWalmartBurgerKing, parseDashPassLyft } from './partner-coupons';
import { finalize } from './model';
const chase = `<p>Starting October 1, 2026 Chase Sapphire Reserve, and J.P. Morgan Reserve cardmembers will receive a $15 monthly promo, while enrolled in DashPass and using their eligible Chase card at checkout.</p><p>Chase Sapphire Reserve, and J.P. Morgan Reserve cardmembers will receive two $10 promos per month applicable to eligible non-restaurant orders.</p><p>Chase Sapphire Preferred cardmembers will receive a monthly $10 promo applicable to eligible non-restaurant orders.</p><p>Chase Freedom and Slate cardmembers will receive one quarterly $10 promo applicable to eligible non-restaurant orders.</p><p>No, there are no order minimums tied directly to Chase promos. All orders are subject to DoorDash platform wide minimum order requirements.</p>`;
test('Chase retains separate card tiers, frequency and eligible order types', async () => {
 const rows=await parseChaseDoorDash(chase);
 expect(rows).toHaveLength(4);
 expect(rows[0].partnerOffer).toMatchObject({discountAmount:15,usesPerPeriod:1,period:'month',orderType:'qualifying_orders'});
 expect(rows[1].partnerOffer).toMatchObject({discountAmount:10,usesPerPeriod:2,orderType:'non_restaurant'});
 expect(rows[3].partnerOffer?.period).toBe('quarter');
 expect(rows.every(r=>r.conditions?.includes('platform'))).toBe(true);
});
test('Chase parses updated amounts and refuses incomplete terms', async () => {
 expect((await parseChaseDoorDash(chase.replace('$15','$12')))[0].partnerOffer?.discountAmount).toBe(12);
 await expect(parseChaseDoorDash(chase.replace('Chase Freedom and Slate','Other cards'))).rejects.toThrow();
});
test('BK purchase gift is not unconditional free; daily and quarterly terms are separate', async () => {
 const [daily,gift]=await parseWalmartBurgerKing(`<p>Walmart+ provides its trial and paid members with 25% off eligible orders. Excludes third-party delivery. Walmart+ members may redeem the offer no more than one time per day per account.</p><p>Walmart provides its trial and paid members with either a Whopper® or other free item with any purchase once per calendar quarter. Royal Perks Account registration and Walmart+ Membership required. Condiments cannot count for the purchase requirement.</p>`);
 expect(daily.partnerOffer).toMatchObject({percentOff:25,period:'day'});
 expect(gift.partnerOffer?.kind).toBe('gift_with_purchase');
 expect(gift.conditions).toContain('Condiments');
});
test('Lyft transition cutoff and account restrictions prevent promotion to new signups', async () => {
 const html = `<p>Starting November 5, 2026, eligible DashPass members can claim Lyft Go.</p><p>earn 8% back in Lyft Credits on eligible Lyft rides (up to $40 per month)</p><p>Lyft Credits expire 60 days after they are earned.</p><p>If you linked your DoorDash and Lyft accounts before November 5, 2026, existing discounts end at 11:59PM PT on November 11, 2026 or until you activate the Lyft Go benefit (whichever is earlier).</p><p>$10 off 2 Lyft rides: customers who have not booked a Lyft ride in the 90 days before linking. The offer must be redeemed within 14 days of linking.</p>`;
 const [credit,legacy]=await parseDashPassLyft(html);
 expect(credit.partnerOffer).toMatchObject({kind:'earned_credit',percentBack:8,maximumCreditPerPeriod:40,creditExpiryDays:60});
 expect(legacy.validTo).toBe('2026-11-11');
 expect(legacy.eligibility).toContain('before 2026-11-05');
 expect(finalize(legacy,{fetchedAt:'2026-11-12T10:00:00Z',today:'2026-11-12'}).availability).toBe('expired');
});
