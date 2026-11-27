import {expect,test} from '@playwright/test';
import type {DailyResource} from '../src/lib/dailyResources';
const now='2026-11-11T20:00:00Z';
const base:DailyResource={id:'la-coupon',sourceId:'test',title:'Prime × Uber Eats: 2 × $20',category:'coupons',regions:['los-angeles'],sourceUrl:'https://example.org/offer',redeemUrl:'https://example.org/redeem',address:null,eligibility:['Amazon Prime required'],conditions:['Order on Amazon; $25 minimum.'],schedule:[],deadline:{date:'2026-11-11',at:null,basis:'official'},startsOn:null,checkedAt:now,hideAfter:'2026-11-20T20:00:00Z',confirmationRequired:true,origin:'crawler'};
const records=[base,{...base,id:'bay-food',title:'Bay food pantry',category:'food',regions:['bay-area'],deadline:{date:null,at:null,basis:'not_stated'}},{...base,id:'expired',title:'EXPIRED OFFER',deadline:{date:'2026-11-10',at:null,basis:'official'}}];
test('daily directory is public, filters regions and shows terms and original links',async({page})=>{
 await page.clock.install({time:new Date(now)});
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records}}));
 await page.goto('/daily?lang=zh-CN');
 await expect(page.getByRole('heading',{name:'日常福利，就在身边'})).toBeVisible();
 await page.getByRole('button',{name:'拒绝非必要项',exact:true}).click();
 await expect(page.getByText('EXPIRED OFFER')).toHaveCount(0);
 await page.getByRole('group',{name:'地区',exact:true}).getByRole('button',{name:'湾区',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Bay food pantry'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Prime × Uber Eats: 2 × $20'})).toHaveCount(0);
 await expect(page).toHaveURL(/region=bay-area/);
 await page.reload();
 await expect(page.getByRole('button',{name:'湾区',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('group',{name:'地区',exact:true}).getByRole('button',{name:'洛杉矶',exact:true}).click();
 await page.getByRole('group',{name:'分类',exact:true}).getByRole('button',{name:'优惠券',exact:true}).click();
 await page.getByPlaceholder('搜索优惠、地点或领取条件').fill('Prime');
 await page.getByText('展开详情',{exact:true}).click();
 await expect(page.getByText('Order on Amazon; $25 minimum.')).toBeVisible();
 await expect(page.getByRole('link',{name:'example.org'})).toHaveAttribute('href','https://example.org/offer');
 await expect(page.getByRole('link',{name:'前往领取入口'})).toHaveAttribute('rel','noopener noreferrer');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
test('expired offers disappear while the page stays open without a network refresh',async({page})=>{
 await page.clock.install({time:new Date('2026-11-12T07:59:00Z')});
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records:[base]}}));
 await page.goto('/daily?lang=en');
 await expect(page.getByRole('heading',{name:base.title})).toBeVisible();
 await page.clock.pauseAt(new Date('2026-11-12T07:59:59Z'));
 await expect(page.getByRole('heading',{name:base.title})).toBeVisible();
 await page.clock.fastForward(2000);
 await expect(page.getByRole('heading',{name:base.title})).toHaveCount(0);
 await expect(page.getByText('No matching resources',{exact:true})).toBeVisible();
});
test('API failure gives a retry action and refresh recovers',async({page})=>{
 await page.clock.install({time:new Date(now)});
 let failing=true;
 await page.route('**/api/daily-resources',route=>failing?route.fulfill({status:503,json:{error:'Unavailable'}}):route.fulfill({json:{schemaVersion:1,generatedAt:now,records:[base]}}));
 await page.goto('/daily?lang=en');
 await expect(page.getByRole('alert')).toBeVisible();
 await page.getByRole('button',{name:'Reject non-essential',exact:true}).click();
 failing=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
 await expect(page.getByRole('heading',{name:base.title})).toBeVisible();
});
test('real public API and navigation load the generated source data',async({page,request})=>{
 const response=await request.get('/api/daily-resources');expect(response.status()).toBe(200);expect(response.headers()['cache-control']).toBe('no-store');
 const data=await response.json();expect(Array.isArray(data.records)).toBe(true);
 await page.goto('/daily?lang=en');await expect(page.locator('[data-navigation-tab="daily"]')).toHaveAttribute('aria-current','page');
 await page.getByRole('button',{name:'Reject non-essential',exact:true}).click();
 if (data.records.length > 0) {
  await expect(page.locator('[data-daily-id]').first()).toBeVisible();
 } else {
  await expect(page.getByText('No matching resources',{exact:true})).toBeVisible();
 }
 await page.screenshot({path:`test-results/daily-${test.info().project.name}.png`,fullPage:false});
});
const eventBase:DailyResource={...base,id:'all-ages-event',title:'Museum STEM Night',category:'events',deadline:{date:'2026-11-11',at:null,basis:'official'},event:{date:'2026-11-11',startsAt:'2026-11-11T13:00:00-08:00',endsAt:'2026-11-11T14:00:00-08:00',timeLabel:'1–2 PM',audiences:['all-ages'],ageLabel:'All ages',venue:'Museum',priceKind:'mixed',priceLabel:'$10; under 4 free',booking:'recommended',status:'scheduled'}};
test('events combine region, age and free filters and retain them on reload',async({page})=>{
 await page.clock.install({time:new Date(now)});
 const bayEvent:DailyResource={...eventBase,id:'bay-event',title:'Library Community Art',regions:['bay-area'],event:{...eventBase.event!,priceKind:'free',priceLabel:'Free'}};
 const adultEvent:DailyResource={...bayEvent,id:'adult-event',title:'Adult Workshop',event:{...bayEvent.event!,audiences:['adults'],ageLabel:'Adults'}};
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records:[eventBase,bayEvent,adultEvent]}}));
 await page.goto('/daily?lang=zh-CN');
 await page.getByRole('button',{name:'拒绝非必要项',exact:true}).click();
 await page.getByRole('button',{name:'附近活动',exact:true}).click();
 await page.getByRole('combobox',{name:'适合年龄'}).selectOption('all-ages');
 await expect(page.getByRole('heading',{name:'Adult Workshop'})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Museum STEM Night'})).toBeVisible();
 await page.getByRole('checkbox',{name:'只看免费活动'}).check();
 await expect(page.getByRole('heading',{name:'Museum STEM Night'})).toHaveCount(0);
 await page.getByRole('group',{name:'地区',exact:true}).getByRole('button',{name:'湾区',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Library Community Art'})).toBeVisible();
 await page.getByText('展开详情',{exact:true}).click();
 await expect(page.getByRole('link',{name:'活动详情与报名'})).toHaveAttribute('href',base.redeemUrl!);
 await expect(page.getByRole('link',{name:'example.org'})).toHaveAttribute('href',base.sourceUrl);
 await page.reload();
 await expect(page.getByRole('combobox',{name:'适合年龄'})).toHaveValue('all-ages');
 await expect(page.getByRole('checkbox',{name:'只看免费活动'})).toBeChecked();
 await expect(page).toHaveURL(/region=bay-area/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
test('event ends disappear exactly on time while page remains open',async({page})=>{
 await page.clock.install({time:new Date('2026-11-11T21:59:00Z')});
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records:[eventBase]}}));
 await page.goto('/daily?lang=en&category=events');
 await expect(page.getByRole('heading',{name:'Museum STEM Night'})).toBeVisible();
 await page.clock.pauseAt(new Date('2026-11-11T21:59:59Z'));
 await expect(page.getByRole('heading',{name:'Museum STEM Night'})).toBeVisible();
 await page.clock.fastForward(2000);
 await expect(page.getByRole('heading',{name:'Museum STEM Night'})).toHaveCount(0);
});
test('snapshot events render official time, age and booking details without overflow',async({page,request})=>{
 const snapshot=await (await request.get('/daily/resources.json')).json();
 await page.clock.install({time:new Date(snapshot.generatedAt)});
 await page.route('**/api/daily-resources',route=>route.fulfill({json:snapshot}));
 await page.goto('/daily?lang=zh-CN&category=events&age=all-ages');
 await page.getByRole('button',{name:'拒绝非必要项',exact:true}).click();
 await expect(page.locator('[data-daily-id]').first()).toBeVisible();
 await page.locator('[data-daily-id]').first().getByText('展开详情',{exact:true}).click();
 await expect(page.getByRole('heading',{name:'活动时间'}).first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:`test-results/events-${test.info().project.name}.png`,fullPage:true});
});
test('multi-day events remain visible and show both source dates until the final local day ends',async({page})=>{
 await page.clock.install({time:new Date('2026-11-11T21:59:59Z')});
 const exhibition:DailyResource={...eventBase,title:'Community Exhibition',deadline:{date:'2026-11-11',at:null,basis:'official'},event:{...eventBase.event!,date:'2026-10-01',endDate:'2026-11-11',startsAt:null,endsAt:null,timeLabel:'All Day'}};
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records:[exhibition]}}));
 await page.goto('/daily?lang=en&category=events');
 await expect(page.getByRole('heading',{name:exhibition.title})).toBeVisible();
 await expect(page.getByText('2026-10-01 – 2026-11-11',{exact:true}).first()).toBeVisible();
 await page.clock.fastForward(11*60*60*1000);
 await expect(page.getByRole('heading',{name:exhibition.title})).toHaveCount(0);
});

test('Spanish home navigation opens the public daily directory', async ({page}) => {
 await page.goto('/?lang=es');
 await page.getByRole('button', {name: 'Rechazar lo no esencial', exact: true}).click();
 const diario = page.getByRole('navigation').getByRole('button', {name: 'Diario', exact: true});
 await diario.click();
 await expect(page).toHaveURL(/\/daily(?:[?#]|$)/);
 await expect(page.getByRole('heading', {name: 'Ahorros para el día a día'})).toBeVisible();
 await expect(diario).toHaveAttribute('aria-current', 'page');
});

test('shows crawl time and renders translated source text with a reversible original view', async ({page, request}) => {
  const snapshot = await (await request.get('/daily/resources.json')).json();
  const row: DailyResource = snapshot.records.find((item: DailyResource) =>
    item.conditions.some(text => text.startsWith('Curated by Rosten Woo')));
  // Use the release fixture date so the organizer's event can expire in production.
  const example = row ?? {
    ...eventBase, title:'LA’s Garden', conditions:['Included with admission or membership'],
  };
  const checked = '2026-11-27T07:41:21.200Z';
  const now = new Date(example.checkedAt);
  await page.clock.install({time:now});
  await page.route('**/api/daily-resources', route => route.fulfill({json:{
    schemaVersion:1, generatedAt:now.toISOString(), lastCrawledAt:checked, records:[example],
  }}));
  await page.goto('/daily?lang=zh-CN&category=events');
  await page.getByRole('button',{name:'拒绝非必要项',exact:true}).click();
  const timestamp = page.locator('header time');
  await expect(timestamp).toHaveAttribute('datetime',checked);
  await expect(page.getByRole('heading',{name:'洛杉矶的花园'})).toBeVisible();
  await page.getByText('展开详情',{exact:true}).click();
  if (row) await expect(page.getByText(/由 Rosten Woo 策展/).first()).toBeVisible();
  await page.getByRole('button',{name:'查看原文'}).click();
  await expect(page.getByRole('heading',{name:'LA’s Garden'})).toBeVisible();
  if (row) await expect(page.getByText(/Curated by Rosten Woo/).first()).toBeVisible();
  await page.getByRole('button',{name:'查看译文'}).click();
  await expect(page.getByRole('heading',{name:'洛杉矶的花园'})).toBeVisible();
  await page.getByRole('button',{name:'刷新',exact:true}).click();
  await expect(timestamp).toHaveAttribute('datetime',checked);
});

test('translates a newly crawled card by ID, language and disclosure scope', async ({page}) => {
  await page.clock.install({time:new Date(now)});
  await page.route('**/api/daily-resources', route => route.fulfill({json:{schemaVersion:1,generatedAt:now,records:[base]}}));
  await page.route('**/api/daily-resources?*', route => {
    const query = new URL(route.request().url()).searchParams;
    expect(query.get('id')).toBe(base.id);
    expect(query.get('lang')).toBe('es');
    const dictionary: Record<string,string> = {[base.title]:'Prime y Uber Eats'};
    if (query.get('scope') === 'details') {
      dictionary[base.conditions[0]]='Haz el pedido en Amazon. Mínimo de 25 dólares.';
      dictionary[base.eligibility[0]]='Requiere Amazon Prime.';
    }
    return route.fulfill({json:{checkedAt:base.checkedAt,dictionary}});
  });
  await page.goto('/daily?lang=es');
  await page.getByRole('button',{name:'Rechazar lo no esencial'}).click();
  await expect(page.getByRole('heading',{name:'Prime y Uber Eats'})).toBeVisible();
  await page.getByText('Ver detalles',{exact:true}).click();
  await expect(page.getByText('Requiere Amazon Prime.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ver original'}).click();
  await expect(page.getByText(base.conditions[0],{exact:true})).toBeVisible();
});
