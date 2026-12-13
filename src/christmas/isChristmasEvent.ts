import type { DailyResource } from '../lib/dailyResources';

// Match the organizer's title, not venue names or holiday closure notices in the description.
const christmasTitle = /\b(?:christmas|xmas|yuletide|nutcracker|gingerbread|navidad|navideñ[oa]s?|las posadas|tree lighting|santa claus)\b|聖誕|圣诞/i;
const seasonalActivity = /\b(?:arts?|bojagi|book sales?|cards?|crafts?|concerts?|decorations?|festivals?|fun run|gifts?|ice rink|lights?|markets?|music|ornaments?|parades?|plant lore|sing-along|storytime|teas?|trees?|wreaths?)\b/i;

export function isChristmasEvent(row: DailyResource): boolean {
  if (row.category !== 'events' || !row.event) return false;
  if (christmasTitle.test(row.title)) return true;
  // Generic holiday programming also occurs in spring and summer.
  const month = Number(row.event.date.slice(5, 7));
  return (month === 11 || month === 12 || month === 1) && (
    (/\bholidays?\b/i.test(row.title) && seasonalActivity.test(row.title)) || /\b(?:winter lights|rocking the holidays)\b/i.test(row.title)
  );
}
