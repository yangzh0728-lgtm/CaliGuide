import type { LanguageCode } from './translations';

const en={
  label:'Filter by league', all:'All sports', NBA:'Basketball', NHL:'Hockey', NFL:'Football', PWHL:"Women’s hockey", AHL:'Hockey',
  watch:'Watch live', tickets:'Schedule & tickets', search:'Search teams, sports or venues',
};
const tw={
  label:'篩選聯賽', all:'全部運動', NBA:'籃球', NHL:'冰球', NFL:'美式足球', PWHL:'女子冰球', AHL:'冰球',
  watch:'現場觀賽', tickets:'賽程與票務', search:'搜尋球隊、運動或場館',
};
export const proSportsCopy:Record<LanguageCode,typeof en>={
  en, 'zh-TW':tw, yue:tw,
  'zh-CN':{label:'筛选联赛',all:'全部运动',NBA:'篮球',NHL:'冰球',NFL:'美式橄榄球',PWHL:'女子冰球',AHL:'冰球',
    watch:'现场观赛',tickets:'赛程与票务',search:'搜索球队、运动或场馆'},
  es:{label:'Filtrar por liga',all:'Todos los deportes',NBA:'Baloncesto',NHL:'Hockey',NFL:'Fútbol americano',PWHL:'Hockey femenino',AHL:'Hockey',
    watch:'En las gradas',tickets:'Calendario y entradas',search:'Buscar equipos, deportes o estadios'},
};

// Index both the organizer's team names and common local names without changing source titles.
const teams:Record<string,[string,string]>={
  'Los Angeles Lakers':['洛杉矶湖人','洛杉磯湖人'],'LA Clippers':['洛杉矶快船','洛杉磯快艇'],
  'Golden State Warriors':['金州勇士','金州勇士'],'Los Angeles Kings':['洛杉矶国王','洛杉磯國王'],
  'San Jose Sharks':['圣何塞鲨鱼','聖荷西鯊魚'],'San Jose Sea Lions':['圣何塞海狮','聖荷西海獅'],
  'San Diego Gulls':['圣地亚哥海鸥','聖地牙哥海鷗'],'San Francisco 49ers':['旧金山49人','舊金山49人'],
  'Los Angeles Rams':['洛杉矶公羊','洛杉磯公羊'],'Los Angeles Chargers':['洛杉矶闪电','洛杉磯閃電'],
  'New Orleans Pelicans':['新奥尔良鹈鹕','紐奧良鵜鶘'],'Indiana Pacers':['印第安纳步行者','印第安納溜馬'],
  'Denver Nuggets':['丹佛掘金','丹佛金塊'],'Philadelphia 76ers':['费城76人','費城76人'],
  'Memphis Grizzlies':['孟菲斯灰熊','曼菲斯灰熊'],'Houston Rockets':['休斯顿火箭','休士頓火箭'],
  'Boston Celtics':['波士顿凯尔特人','波士頓塞爾提克'],'Detroit Pistons':['底特律活塞','底特律活塞'],
  'Orlando Magic':['奥兰多魔术','奧蘭多魔術'],'Milwaukee Bucks':['密尔沃基雄鹿','密爾瓦基公鹿'],
  'Sacramento Kings':['萨克拉门托国王','沙加緬度國王'],'Washington Wizards':['华盛顿奇才','華盛頓巫師'],
  'Oklahoma City Thunder':['俄克拉荷马城雷霆','奧克拉荷馬市雷霆'],'Phoenix Suns':['菲尼克斯太阳','鳳凰城太陽'],
  'San Antonio Spurs':['圣安东尼奥马刺','聖安東尼奧馬刺'],'Dallas Mavericks':['达拉斯独行侠','達拉斯獨行俠'],
  'Brooklyn Nets':['布鲁克林篮网','布魯克林籃網'],'Charlotte Hornets':['夏洛特黄蜂','夏洛特黃蜂'],
  'Philadelphia Eagles':['费城老鹰','費城老鷹'],'Dallas Cowboys':['达拉斯牛仔','達拉斯牛仔'],
  'Utah Mammoth':['犹他猛犸象','猶他猛獁象'],'Toronto Maple Leafs':['多伦多枫叶','多倫多楓葉'],
  'New Jersey Devils':['新泽西魔鬼','紐澤西魔鬼'],'Philadelphia Flyers':['费城飞人','費城飛人'],
  'Washington Capitals':['华盛顿首都','華盛頓首都'],'Dallas Stars':['达拉斯星','達拉斯星'],
  'New York Rangers':['纽约游骑兵','紐約遊騎兵'],'St. Louis Blues':['圣路易斯蓝调','聖路易藍調'],
  'Seattle Kraken':['西雅图海怪','西雅圖海怪'],Canucks:['温哥华加人','溫哥華加人'],
  'Golden Knights':['维加斯金骑士','維加斯金騎士'],Oilers:['埃德蒙顿油人','艾德蒙頓油人'],
  Predators:['纳什维尔掠夺者','納許維爾掠奪者'],Blackhawks:['芝加哥黑鹰','芝加哥黑鷹'],
  'New York Sirens':['纽约海妖','紐約海妖'],'Boston Fleet':['波士顿舰队','波士頓艦隊'],
  'Vegas Vanguards':['维加斯先锋','維加斯先鋒'],'Montréal Victoire':['蒙特利尔胜利','蒙特婁勝利'],
  'Hamilton Havoc':['汉密尔顿狂潮','漢密爾頓狂潮'],'Toronto Sceptres':['多伦多权杖','多倫多權杖'],
  'Coachella Valley Firebirds':['科切拉谷火鸟','科切拉谷火鳥'],'Tucson Roadrunners':['图森走鹃','圖森走鵑'],
  'San Jose Barracuda':['圣何塞梭鱼','聖荷西梭魚'],'Springfield Thunderbirds':['斯普林菲尔德雷鸟','春田雷鳥'],
  'Bakersfield Condors':['贝克斯菲尔德神鹰','貝克斯菲爾德神鷹'],'Colorado Eagles':['科罗拉多雄鹰','科羅拉多雄鷹'],
};
const shortNames=new Map(Object.entries(teams).map(([name,pair])=>[name.replace(/^(Utah|Toronto|New Jersey|Philadelphia|Washington|Dallas|New York) /,''),pair]));
export function gameTitle(text:string,language:LanguageCode){
  const match=text.match(/^(NBA|NHL|NFL|PWHL|AHL) · (.+) vs (.+)$/);
  if(!match)return undefined;
  if(language==='en'||language==='es')return text;
  const team=(name:string)=>shortNames.get(name)?.[language==='zh-CN'?0:1] ??
    (Object.hasOwn(teams,name)?teams[name][language==='zh-CN'?0:1]:name);
  return match[1]+' · '+team(match[2])+' vs '+team(match[3]);
}
