export const EVENT_TOPICS = ['sports', 'markets', 'science', 'arts', 'outdoors', 'learning', 'community', 'other'] as const;
export type EventTopic = typeof EVENT_TOPICS[number];

export function isEventTopic(value: unknown): value is EventTopic {
  return typeof value === 'string' && (EVENT_TOPICS as readonly string[]).includes(value);
}

const farmersMarket = /\b(?:farmer(?:['’]s|s['’]?)?|farm)\s+(?:(?:and|&)\s+artisans?\s+)?markets?\b|\bmercado de agricultores\b|农夫市集|農夫市集|农贸市场|農貿市場|農墟/iu;

// Lightweight browsing labels inferred from titles, not organizer-provided eligibility.
// Match subjects rather than venues: a library hosts more than reading activities.
const rules: ReadonlyArray<readonly [Exclude<EventTopic, 'other'>, RegExp]> = [
  ['sports', /\b(?:badminton|yonex|tennis|pickleball|basketball|soccer|football|baseball|volleyball|softball|hockey|rugby|swimming|cycling|skating|marathons?|half marathon|road race|running race|fun run|run club|trail run|\d+(?:\.\d+)?k(?:m)? run|yoga|pilates|zumba|exercise(?:s)?|fitness|sports?|tai chi|martial arts|bádminton|fútbol|deportes)\b|羽毛球|羽球|网球|網球|篮球|籃球|足球|排球|乒乓|匹克球|马拉松|馬拉松|跑步|路跑|瑜伽|运动|運動|健身|体育|體育/iu],
  ['markets', farmersMarket],
  ['science', /\b(?:stem|steam|science|scientific|robot(?:s|ics)?|coding|computer(?:s)?|digital|technology|tech|engineering|astronomy|astronomical|telescope|planetarium|tidal forces|3d printing|maker(?:s|space)?|lego)\b|科学|科學|科技|机器人|機器人|编程|編程|天文|數位|数码|電腦|电脑/iu],
  ['arts', /\b(?:art(?:s|ist|ists)?|craft(?:s|ing)?|paint(?:ing)?|draw(?:ing)?|music(?:al)?|concerts?|choir|dance|dancing|film|movie(?:s)?|cinema|theat(?:er|re)|exhibit(?:ion)?|gallery|sculpture|knit(?:ting)?|crochet|sew(?:ing)?|origami|culture|cultural|poetry|poet|photography)\b|艺术|藝術|手工|绘画|繪畫|音乐|音樂|电影|電影|展览|展覽|舞蹈|文化|攝影|摄影/iu],
  ['outdoors', /\b(?:hike|hiking|walk|walking|storywalk|nature|outdoor(?:s)?|garden(?:ing)?|plant(?:s)?|bird(?:s|ing|watching)?|wildlife|trail(?:s)?|farm|caves?|creature)\b|户外|戶外|徒步|自然|园艺|園藝|观鸟|觀鳥/iu],
  ['learning', /\b(?:read(?:ing|er|ers)?|stor(?:y|ies)|storytime|literacy|book(?:s)?|tutor(?:ing)?|homework|language|english|esl|conversation|pronunciation|idioms|writing|college|citizenship|history|historic|lecture)\b|阅读|閱讀|故事|读书|讀書|学习|學習|英语|英語|语言|語言|讲座|講座|历史|歷史|辅导|輔導/iu],
  ['community', /\b(?:community|volunteer(?:s|ing)?|council|legal|clinic|resource fair|job|career|social|meetup|game(?:s|ing)?|chess|mahjong|dungeons|puzzle(?:s)?|bingo|celebration|festival|party)\b|社区|社區|志愿|志願|义工|義工|法律|就业|就業|求职|求職|桌游|桌遊|棋|派对|派對|聚会|聚會/iu],
];

export function getEventTopics(title: string): EventTopic[] {
  if (/^(?:NBA|NHL|NFL|PWHL|AHL) · /i.test(title)) return ['sports'];
  const topics = rules.filter(([, pattern]) => pattern.test(title)).map(([topic]) => topic);
  return topics.length ? topics : ['other'];
}

// Support the everyday search terms people use for organizer titles.
export function eventSearchText(title:string) {
  return title
    .replace(farmersMarket,'farmers market')
    .replace(/羽毛球|羽球|bádminton/giu,'badminton')
    .replace(/尤尼克斯/gu,'yonex');
}
