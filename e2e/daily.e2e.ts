import {expect,test} from '@playwright/test';
import sourcePhrases from '../src/i18n/dailySourcePhrases.json' with {type: 'json'};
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
 await expect(page.getByRole('button',{name:'附近活动',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'日常资源',exact:true}).click();
 await expect(page).toHaveURL(/category=all/);
 await page.reload();
 await expect(page.getByRole('button',{name:'日常资源',exact:true})).toHaveAttribute('aria-pressed','true');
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
 await page.goto('/daily?lang=en&category=coupons');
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
 await page.goto('/daily?lang=en&category=all');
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
 if (data.records.some((row:DailyResource)=>row.category==='events')) {
  await expect(page.locator('[data-daily-id]').first()).toBeVisible();
 } else {
  await expect(page.getByText('No upcoming events match these filters',{exact:true})).toBeVisible();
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
 await expect(page.getByRole('button',{name:'附近活动',exact:true})).toHaveAttribute('aria-pressed','true');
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
 await expect(page).toHaveURL(/category=events/);
 await expect(page.getByRole('heading', {name: 'Ahorros para el día a día'})).toBeVisible();
 await expect(diario).toHaveAttribute('aria-current', 'page');
});

test('shows crawl time and renders translated source text with a reversible original view', async ({page}) => {
  const description = Object.keys(sourcePhrases).find(text => text.startsWith('Curated by Rosten Woo'))!;
  const example = {...eventBase, title:'LA’s Garden', conditions:[description]};
  const checked = '2026-11-11T17:19:35Z';
  let lastCrawledAt: string | undefined = checked;
  await page.clock.install({time:new Date(now)});
  await page.route('**/api/daily-resources', route => route.fulfill({json:{
    schemaVersion:1, generatedAt:now, lastCrawledAt, records:[example],
  }}));
  await page.goto('/daily?lang=zh-CN&category=events');
  await page.getByRole('button',{name:'拒绝非必要项',exact:true}).click();
  const timestamp = page.locator('header time');
  await expect(page.locator('header').getByText('上次采集时间',{exact:true})).toBeInViewport();
  await expect(timestamp).toBeInViewport();
  await expect(timestamp).toContainText('09:19');
  await expect(timestamp).toHaveAttribute('datetime',checked);
  await expect(page.getByRole('heading',{name:'洛杉矶的花园'})).toBeVisible();
  await page.getByText('展开详情',{exact:true}).click();
  await expect(page.getByText(/由 Rosten Woo 策展/).first()).toBeVisible();
  await page.getByRole('button',{name:'查看原文'}).click();
  await expect(page.getByRole('heading',{name:'LA’s Garden'})).toBeVisible();
  await expect(page.getByText(/Curated by Rosten Woo/).first()).toBeVisible();
  await page.getByRole('button',{name:'查看译文'}).click();
  await expect(page.getByRole('heading',{name:'洛杉矶的花园'})).toBeVisible();
  await page.getByRole('button',{name:'刷新',exact:true}).click();
  await expect(timestamp).toHaveAttribute('datetime',checked);
  await page.getByRole('button',{name:'湾区',exact:true}).click();
  await expect(timestamp).toHaveAttribute('datetime',checked);
  await page.getByRole('button',{name:'日常资源',exact:true}).click();
  await expect(timestamp).toBeInViewport();
  lastCrawledAt = '2026-11-11T19:20:00Z';
  await page.getByRole('button',{name:'刷新',exact:true}).click();
  await expect(timestamp).toHaveAttribute('datetime',lastCrawledAt);
  await expect(timestamp).toContainText('11:20');
  lastCrawledAt = undefined;
  await page.getByRole('button',{name:'刷新',exact:true}).click();
  await expect(page.locator('header').getByText('暂无时间记录')).toBeVisible();
  await expect(timestamp).toHaveCount(0);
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
  await page.goto('/daily?lang=es&category=all');
  await page.getByRole('button',{name:'Rechazar lo no esencial'}).click();
  await page.locator('[data-daily-id]').first().scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading',{name:'Prime y Uber Eats'})).toBeVisible();
  await page.getByText('Ver detalles',{exact:true}).click();
  await expect(page.getByText('Requiere Amazon Prime.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ver original'}).click();
  await expect(page.getByText(base.conditions[0],{exact:true})).toBeVisible();
});

test('Christmas events use the live Daily snapshot outside the local preview',async({page,baseURL})=>{
  await page.clock.install({time:new Date(now)});
  const bay={...eventBase,id:'bay-christmas',title:'Old-Fashioned Christmas',regions:['bay-area']};
  const la={...eventBase,id:'la-christmas',title:'Holiday LED Greeting Cards'};
  const closed={...bay,id:'closed',title:'Sold-out Christmas Concert',event:{...bay.event!,status:'sold_out'}};
  await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,lastCrawledAt:now,records:[bay,la,eventBase,closed]}}));
  const publicView=new URL('/daily?lang=en&view=christmas&region=bay-area',baseURL);
  publicView.hostname='daily.localhost'; // Loopback alias outside the Christmas preview hostname list.
  await page.goto(publicView.href);
  await page.getByRole('button',{name:'Reject non-essential',exact:true}).click();
  const special=page.getByRole('button',{name:'Christmas events',exact:true});
  await expect(special).toHaveAttribute('aria-pressed','true');
  const cards=page.locator('article[data-daily-id]');
  await expect(cards).toHaveCount(1);
  await expect(cards.getByRole('heading')).toHaveText(bay.title);
  await expect(cards.getByRole('link',{name:'example.org'})).toHaveAttribute('href',bay.sourceUrl);
  await page.getByRole('button',{name:'Los Angeles',exact:true}).click();
  await expect(cards.getByRole('heading')).toHaveText(la.title);
  await page.reload();
  await expect(cards.getByRole('heading')).toHaveText(la.title);
  await page.getByRole('button',{name:'Nearby events',exact:true}).click();
  await expect(page.getByRole('heading',{name:eventBase.title})).toBeVisible();
  await expect(page).not.toHaveURL(/view=christmas/);
});

test('Nearby events opens first and filters sports and farmers markets by region and search',async({page})=>{
 await page.clock.install({time:new Date(now)});
 const rows=['YONEX LA International Series 2026','Calabasas Farmers Market','Claremont Farmers & Artisans Market'].map((title,i)=>({...eventBase,id:'new-'+i,title}));
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records:rows}}));
 await page.goto('/daily?lang=en&region=los-angeles');
 await page.getByRole('button',{name:'Reject non-essential',exact:true}).click();
 await expect(page.getByRole('button',{name:'Nearby events',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Sports & fitness',exact:true}).click();
 await expect(page.locator('[data-daily-id]')).toHaveCount(1);
 await expect(page.getByRole('heading',{name:rows[0].title})).toBeVisible();
 await page.getByRole('button',{name:'Farmers & local markets',exact:true}).click();
 await expect(page.locator('[data-daily-id]')).toHaveCount(2);
 await page.getByPlaceholder('Search events or venues').fill('Claremont farm market');
 await expect(page.locator('[data-daily-id]')).toHaveCount(1);
 await expect(page).toHaveURL(/topic=markets/);
 await page.reload();
 await expect(page.getByRole('heading',{name:rows[2].title})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('sports league selection persists, matches Chinese team names and clears on topic change',async({page})=>{
 await page.clock.install({time:new Date(now)});
 const games=[{league:'NBA',title:'NBA · Los Angeles Lakers vs Denver Nuggets'},{league:'NHL',title:'NHL · San Jose Sharks vs Canucks'}]
   .map(({league,title})=>({...eventBase,id:league,title,event:{...eventBase.event!,league,priceKind:'unknown',booking:'unknown'}}));
 await page.route('**/api/daily-resources',route=>route.fulfill({json:{schemaVersion:1,generatedAt:now,records:games}}));
 await page.goto('/daily?lang=zh-CN&topic=sports');
 await page.getByRole('button',{name:'拒绝非必要项',exact:true}).click();
 await page.getByRole('button',{name:'NBA · 篮球',exact:true}).click();
 await expect(page).toHaveURL(/league=NBA/);
 await expect(page.locator('[data-daily-id]')).toHaveCount(1);
 await page.getByPlaceholder('搜索球队、运动或场馆').fill('湖人');
 await page.reload();
 await expect(page.getByRole('heading',{name:/洛杉矶湖人/})).toBeVisible();
 await expect(page.getByText('现场观赛',{exact:true})).toBeVisible();
 await page.getByPlaceholder('搜索球队、运动或场馆').clear();
 await page.getByRole('button',{name:'NHL · 冰球',exact:true}).click();
 await expect(page.getByRole('heading',{name:/圣何塞鲨鱼/})).toBeVisible();
 await expect(page.locator('[data-daily-id]')).toHaveCount(1);
 await page.getByRole('button',{name:'全部活动',exact:true}).click();
 await expect(page).not.toHaveURL(/league=/);
 await expect(page.locator('[data-daily-id]')).toHaveCount(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
