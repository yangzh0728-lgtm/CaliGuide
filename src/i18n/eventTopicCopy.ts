import type { LanguageCode } from './translations';
import type { EventTopic } from '../lib/eventTopics';
type Copy = Record<EventTopic | 'all' | 'label', string>;
const en:Copy={label:'Event topics',all:'All events',science:'Science & tech',arts:'Arts & culture',outdoors:'Outdoors & nature',sports:'Sports & fitness',markets:'Farmers & local markets',learning:'Reading & learning',community:'Community & social',other:'Other'};
const cn:Copy={label:'活动主题',all:'全部活动',science:'科学科技',arts:'艺术文化',outdoors:'户外自然',sports:'运动赛事',markets:'农夫市集',learning:'阅读学习',community:'社区交流',other:'其他'};
const tw:Copy={label:'活動主題',all:'全部活動',science:'科學科技',arts:'藝術文化',outdoors:'戶外自然',sports:'運動賽事',markets:'農夫市集',learning:'閱讀學習',community:'社區交流',other:'其他'};
const es:Copy={label:'Temas de eventos',all:'Todos los eventos',science:'Ciencia y tecnología',arts:'Arte y cultura',outdoors:'Naturaleza',sports:'Deportes y ejercicio',markets:'Mercados locales',learning:'Lectura y aprendizaje',community:'Comunidad y encuentros',other:'Otros'};
export const eventTopicCopy:Record<LanguageCode,Copy>={en,'zh-CN':cn,'zh-TW':tw,yue:tw,es};
