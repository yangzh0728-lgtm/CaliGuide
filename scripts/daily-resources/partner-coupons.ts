import { plainText } from './html';
import type { Resource } from './model';
export const partnerUrls = {
 chase: 'https://help.doordash.com/en-us/consumers/article/chase-partnership',
 walmart: 'https://www.walmart.com/help/article/walmart-terms-of-use/de696dfa1dd4423bb1005668dd19b845',
 lyft: 'https://help.doordash.com/en-us/consumers/article/dashpass-x-lyft-offers-terms-and-conditions',
};
function match(text: string, pattern: RegExp): RegExpMatchArray {
 const result=text.match(pattern);
 if(!result) throw new Error(`Partner terms changed: ${pattern.source}`);
 return result;
}
function base(sourceId:string,sourceUrl:string,sourceRecordId:string,title:string):Resource {
 return {sourceId,sourceUrl,sourceRecordId,title,category:'coupons',regions:['los-angeles','bay-area'],address:null,schedule:null,eligibility:null,conditions:null,validFrom:null,validTo:null,warnings:['account_and_location_eligibility_required','expiry_not_stated'],evidence:'',tags:['partner-offer','us-wide']};
}
export async function parseChaseDoorDash(html:string):Promise<Resource[]> {
 const text=plainText(html).replace(/\s+/g,' ');
 match(text,/no order minimums tied directly to Chase promos/i);
 const definitions = [
  {id:'reserve-general',name:'Sapphire Reserve / J.P. Morgan Reserve',pattern:/Chase Sapphire Reserve, and J\.P\. Morgan Reserve cardmembers will receive a \$(\d+) monthly promo/i,uses:1,period:'month',orderType:'qualifying_orders'},
  {id:'reserve-grocery',name:'Sapphire Reserve / J.P. Morgan Reserve',pattern:/Chase Sapphire Reserve, and J\.P\. Morgan Reserve cardmembers will receive two \$(\d+) promos per month applicable to eligible non-restaurant orders/i,uses:2,period:'month',orderType:'non_restaurant'},
  {id:'preferred-grocery',name:'Sapphire Preferred',pattern:/Chase Sapphire Preferred cardmembers will receive a monthly \$(\d+) promo applicable to eligible non-restaurant orders/i,uses:1,period:'month',orderType:'non_restaurant'},
  {id:'freedom-slate-grocery',name:'Freedom / Slate',pattern:/Chase Freedom and Slate cardmembers will receive one quarterly \$(\d+) promo applicable to eligible non-restaurant orders/i,uses:1,period:'quarter',orderType:'non_restaurant'},
 ] as const;
 return definitions.map(d=>{
  const amount=Number(match(text,d.pattern)[1]);
  return {...base('chase-doordash',partnerUrls.chase,d.id,`Chase ${d.name} × DoorDash: ${d.uses} × $${amount} / ${d.period}`),
   eligibility:`Eligible US ${d.name} cardholders with the corresponding activated DashPass benefit; pay with the eligible Chase card.`,
   conditions:`${d.orderType === 'non_restaurant' ? 'Non-restaurant orders only. ' : ''}One benefit per eligible order; unused monthly/quarterly discounts do not accumulate. No minimum imposed by the Chase promo itself; DoorDash platform order minimums and fees still apply. ${d.id==='freedom-slate-grocery'?'Complimentary DashPass lasts six months; membership then renews at the paid rate unless canceled.':''}`,
   partnerOffer:{kind:'amount_off',discountAmount:amount,currency:'USD',usesPerPeriod:d.uses,period:d.period,orderType:d.orderType,minimumSpend:null,redeemUrl:'https://www.doordash.com/dashpass',code:null,officialEndAt:null},
   evidence:`Official card-specific terms list ${d.uses} discount(s) of $${amount} per ${d.period}; membership activation and eligible payment are required.`,
  };
 });
}
export async function parseWalmartBurgerKing(html:string):Promise<Resource[]> {
 const text=plainText(html).replace(/\s+/g,' ');
 const percent=Number(match(text,/Walmart\+ provides its trial and paid members with (\d+)% off eligible orders/i)[1]);
 match(text,/no more than one time per day per account/i);
 match(text,/either a Whopper®? or other free item with any purchase once per calendar quarter/i);
 match(text,/Condiments cannot count for the purchase requirement/i);
 const eligibility='Walmart+ trial or paid members with a linked Burger King Royal Perks account at participating US restaurants; excludes AK, HI and US territories.';
 const conditions='Activate in the BK app or bk.com Offers tab before ordering. Excludes third-party delivery; cannot combine with other BK offers. Delivery fees and taxes remain; at least one hour between BK/Walmart+ offers.';
 return [{...base('walmart-burger-king',partnerUrls.walmart,'daily-discount',`Walmart+ × Burger King: ${percent}% off daily`),eligibility,conditions,
  partnerOffer:{kind:'percent_off',percentOff:percent,currency:'USD',usesPerPeriod:1,period:'day',orderType:'eligible_bk_digital_orders',minimumSpend:null,redeemUrl:'https://www.bk.com/walmartplus',code:null,officialEndAt:null},evidence:`Linked members receive ${percent}% off an eligible BK digital order once per day.`},
 {...base('walmart-burger-king',partnerUrls.walmart,'quarterly-gift','Walmart+ × Burger King: quarterly item with purchase'),eligibility,
  conditions:conditions+' A separate qualifying purchase is required. Condiments do not qualify. Choose a Whopper or another offered item; upgrades cost extra.',
  partnerOffer:{kind:'gift_with_purchase',currency:'USD',usesPerPeriod:1,period:'quarter',orderType:'qualifying_purchase',minimumSpend:null,redeemUrl:'https://www.bk.com/walmartplus',code:null,officialEndAt:null},evidence:'Linked members can claim an eligible item with a purchase once each calendar quarter.'}];
}
export async function parseDashPassLyft(html:string):Promise<Resource[]> {
 const text=plainText(html).replace(/\s+/g,' ');
 const credit=match(text,/earn (\d+)% back in Lyft Credits on eligible Lyft rides \(up to \$(\d+) per month\)/i);
 const days=Number(match(text,/Lyft Credits expire (\d+) days after they are earned/i)[1]);
 // Guard the legacy transition explicitly: the old discount is not a new-signup offer.
 match(text,/before November 5, 2026/i);
 match(text,/11:59PM PT on November 11, 2026/i);
 const legacy=match(text,/\$(\d+) off (\d+) Lyft rides:/i);
 match(text,/90 days before linking/i);match(text,/within 14 days of linking/i);
 return [{...base('dashpass-lyft',partnerUrls.lyft,'lyft-go-credits',`DashPass × Lyft Go: ${credit[1]}% ride credits`),validFrom:'2026-11-05',
  eligibility:'Eligible US DashPass members; link accounts and explicitly activate Lyft Go, including confirmation in the Lyft app. Both memberships must stay active.',
  conditions:`Credits are earned from eligible discounted base fares, excluding taxes, tolls, tips and fees; select credits as payment for eligible DoorDash orders or Lyft rides. Maximum $${credit[2]} per month; expire after ${days} days. This is earned promotional credit, not an immediate discount or cash.`,
  partnerOffer:{kind:'earned_credit',percentBack:Number(credit[1]),maximumCreditPerPeriod:Number(credit[2]),creditExpiryDays:days,currency:'USD',usesPerPeriod:null,period:'month',orderType:'eligible_personal_lyft_rides',minimumSpend:null,redeemUrl:'https://www.doordash.com/lyft',code:null,officialEndAt:null},evidence:`The current partnership returns ${credit[1]}% as credits, with a $${credit[2]} monthly cap and ${days}-day credit expiry.`},
 {...base('dashpass-lyft',partnerUrls.lyft,'legacy-two-rides',`Legacy DashPass × Lyft: ${legacy[2]} × $${legacy[1]} off rides`),validTo:'2026-11-11',warnings:['existing_linked_accounts_only','account_and_location_eligibility_required'],
  eligibility:'Only eligible accounts linked on or after 2026-01-31 and before 2026-11-05, with no Lyft ride in the 90 days before linking. Not open to new account linking.',
  conditions:'Redeem within 14 days of linking, before 2026-11-11 23:59 PT, and before activating Lyft Go, whichever comes first. Base fare discount only; taxes, tips and fees remain.',
  partnerOffer:{kind:'amount_off',discountAmount:Number(legacy[1]),currency:'USD',usesPerPeriod:Number(legacy[2]),period:'campaign',orderType:'eligible_legacy_lyft_rides',minimumSpend:null,redeemUrl:'https://www.doordash.com/lyft',code:null,officialEndAt:'2026-11-11T23:59:00-08:00'},evidence:`The legacy ${legacy[2]}-ride offer ends no later than November 11; earlier linking and inactivity restrictions still apply.`}];
}
