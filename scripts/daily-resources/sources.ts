import {proSources} from './pro-games';
import {sportsUrls,parseJuniorBadminton,parseLaRaces,parseBayRaces,parseSanDiegoRaces} from './sports-calendars';
import {marketUrls,parseCcfm,parseClaremontMarket,parseFoodwiseMarkets,parseSdMarkets} from './market-calendars';
import {filoliHolidayCalendar,parseFiloliHolidays} from './filoli-holidays';
import {sanDiegoUrls,parseFleetEvents} from './san-diego-events';
import {artMakingUrls,parseLacmaEvents,parseSfmomaEvents} from './art-making-calendars';
import {gardenCommunityUrls,parseDescansoEvents,parseGggpEvents} from './garden-community-calendars';
import {musicCommunityUrls,parseLaPhilEvents,parseAsianArtEvents} from './music-community-calendars';
import {culturalUrls,parseSkirballEvents,parseCuriodysseyEvents} from './cultural-community-calendars';
import {familyScienceUrls,parseGettyFamilyEvents,parseLawrenceEvents} from './family-science-calendars';
import {scienceNatureUrls,parseChabotEvents,parseArboretumEvents} from './science-nature-calendars';
import {communityUrls,parseLaCountyEvents,parsePresidioEvents} from './community-calendars';
import {artUrls,parseHammerEvents,parseOmcaEvents} from './art-calendars';
import {museumUrls,parseKidspace,parseAcademy,parseDiscoveryMuseum} from './museum-calendars';
import {calendarUrls,parseLaplEvents,parseEastBayParks,parseNhmEvents,parseOaklandEvents} from './event-calendars';
import { parseWestside, parseSecondHarvest, parseLaGarden, parseSfCompost, parseBerkeley, parseGarrod, parseGroceryOutlet, urls } from './adapters';
import type { Resource } from './model';
import { benefitUrls, parsePrimeUber, parseLaBenefits, parseLaPasses, parseBerkeleyTools } from './benefits';
import { partnerUrls, parseChaseDoorDash, parseWalmartBurgerKing, parseDashPassLyft } from './partner-coupons';
import {eventUrls,parseSfplEvents,parsePetersenEvents,type EventContext} from './events';

export interface Source {
  id: string;
  publisher: string;
  pageUrl: string;
  dataUrl: string;
  parse: (body: string, context?:EventContext) => Promise<Resource[]>;
  minRecords: number;
  futureSessionsOnly?: boolean;
}
export const sources: Source[] = [
  ...proSources,
  {id:'ccfm-events',publisher:'California Certified Farmers Markets',pageUrl:marketUrls.la,dataUrl:marketUrls.la,parse:body=>parseCcfm(body),minRecords:1,futureSessionsOnly:true},
  {id:'claremont-market-events',publisher:'The Claremont Forum',pageUrl:marketUrls.claremont,dataUrl:marketUrls.claremont,parse:body=>parseClaremontMarket(body),minRecords:1,futureSessionsOnly:true},
  {id:'foodwise-market-events',publisher:'Foodwise',pageUrl:marketUrls.sf,dataUrl:marketUrls.sf,parse:body=>parseFoodwiseMarkets(body),minRecords:1,futureSessionsOnly:true},
  {id:'sd-market-events',publisher:'San Diego Markets',pageUrl:marketUrls.sd,dataUrl:marketUrls.sd,parse:body=>parseSdMarkets(body),minRecords:1,futureSessionsOnly:true},
  {id:'usab-junior-events',publisher:'USA Badminton',pageUrl:sportsUrls.juniors,dataUrl:sportsUrls.juniors,parse:parseJuniorBadminton,minRecords:1,futureSessionsOnly:true},
  {id:'abwr-events',publisher:'A Better World Running',pageUrl:sportsUrls.la,dataUrl:sportsUrls.la,parse:parseLaRaces,minRecords:1,futureSessionsOnly:true},
  {id:'brazen-events',publisher:'Brazen Racing',pageUrl:sportsUrls.bay,dataUrl:sportsUrls.bay,parse:parseBayRaces,minRecords:1,futureSessionsOnly:true},
  {id:'sdrc-events',publisher:'San Diego Running Co.',pageUrl:sportsUrls.sd,dataUrl:sportsUrls.sd,parse:parseSanDiegoRaces,minRecords:1,futureSessionsOnly:true},
  {id:'filoli-holiday-events',publisher:'Filoli',pageUrl:filoliHolidayCalendar,dataUrl:filoliHolidayCalendar,parse:parseFiloliHolidays,minRecords:0,futureSessionsOnly:true},
  {id:'fleet-events',publisher:'Fleet Science Center',pageUrl:sanDiegoUrls.fleet,dataUrl:sanDiegoUrls.fleet,parse:parseFleetEvents,minRecords:1},
  {id:'lacma-events',publisher:'LACMA',pageUrl:artMakingUrls.lacma,dataUrl:artMakingUrls.lacma,parse:parseLacmaEvents,minRecords:1},
  {id:'sfmoma-events',publisher:'SFMOMA',pageUrl:artMakingUrls.sfmoma,dataUrl:artMakingUrls.sfmoma,parse:parseSfmomaEvents,minRecords:1},
  {id:'descanso-events',publisher:'Descanso Gardens',pageUrl:gardenCommunityUrls.descanso,dataUrl:gardenCommunityUrls.descanso,parse:parseDescansoEvents,minRecords:1},
  {id:'gggp-events',publisher:'Gardens of Golden Gate Park',pageUrl:gardenCommunityUrls.gggp,dataUrl:gardenCommunityUrls.gggp,parse:parseGggpEvents,minRecords:1},
  {id:'laphil-neighborhood-events',publisher:'Los Angeles Philharmonic',pageUrl:musicCommunityUrls.laPhil,dataUrl:musicCommunityUrls.laPhil,parse:parseLaPhilEvents,minRecords:1},
  {id:'asian-art-events',publisher:'Asian Art Museum',pageUrl:musicCommunityUrls.asianArt,dataUrl:musicCommunityUrls.asianArt,parse:parseAsianArtEvents,minRecords:1},
  {id:'skirball-events',publisher:'Skirball Cultural Center',pageUrl:culturalUrls.skirball,dataUrl:culturalUrls.skirball,parse:parseSkirballEvents,minRecords:1},
  {id:'curiodyssey-events',publisher:'CuriOdyssey',pageUrl:culturalUrls.curiodyssey,dataUrl:culturalUrls.curiodyssey,parse:parseCuriodysseyEvents,minRecords:1},
  {id:'getty-family-events',publisher:'Getty',pageUrl:familyScienceUrls.getty,dataUrl:familyScienceUrls.getty,parse:parseGettyFamilyEvents,minRecords:1},
  {id:'lawrence-events',publisher:'Lawrence Hall of Science',pageUrl:familyScienceUrls.lawrence,dataUrl:familyScienceUrls.lawrence,parse:parseLawrenceEvents,minRecords:1,futureSessionsOnly:true},
  {id:'chabot-events',publisher:'Chabot Space & Science Center',pageUrl:scienceNatureUrls.chabot,dataUrl:scienceNatureUrls.chabot,parse:parseChabotEvents,minRecords:1},
  {id:'arboretum-events',publisher:'Los Angeles County Arboretum & Botanic Garden',pageUrl:scienceNatureUrls.arboretum,dataUrl:scienceNatureUrls.arboretum,parse:parseArboretumEvents,minRecords:1},
  {id:'lacounty-events',publisher:'LA County Library',pageUrl:communityUrls.laCounty,dataUrl:communityUrls.laCounty,parse:parseLaCountyEvents,minRecords:1},
  {id:'presidio-events',publisher:'Presidio Trust',pageUrl:communityUrls.presidio,dataUrl:communityUrls.presidio,parse:parsePresidioEvents,minRecords:1},
  {id:'hammer-events',publisher:'Hammer Museum',pageUrl:artUrls.hammer,dataUrl:artUrls.hammer,parse:parseHammerEvents,minRecords:1},
  {id:'omca-events',publisher:'Oakland Museum of California',pageUrl:artUrls.omca,dataUrl:artUrls.omca,parse:parseOmcaEvents,minRecords:1},
  {id:'kidspace-events',publisher:'Kidspace Children’s Museum',pageUrl:museumUrls.kidspace,dataUrl:museumUrls.kidspace,parse:parseKidspace,minRecords:1},
  {id:'calacademy-events',publisher:'California Academy of Sciences',pageUrl:museumUrls.academy,dataUrl:museumUrls.academy,parse:parseAcademy,minRecords:1},
  {id:'discovery-museum-events',publisher:'Bay Area Discovery Museum',pageUrl:museumUrls.discovery,dataUrl:museumUrls.discovery,parse:parseDiscoveryMuseum,minRecords:1},
  {id:'lapl-events',publisher:'Los Angeles Public Library',pageUrl:calendarUrls.lapl,dataUrl:calendarUrls.lapl,parse:parseLaplEvents,minRecords:1},
  {id:'ebparks-events',publisher:'East Bay Regional Park District',pageUrl:calendarUrls.parks,dataUrl:calendarUrls.parks,parse:parseEastBayParks,minRecords:1},
  {id:'nhm-events',publisher:'Natural History Museum of Los Angeles County',pageUrl:calendarUrls.nhm,dataUrl:calendarUrls.nhm,parse:parseNhmEvents,minRecords:1},
  {id:'oakland-events',publisher:'Oakland Public Library',pageUrl:'https://oaklandlibrary.org/events/',dataUrl:calendarUrls.oakland,parse:parseOaklandEvents,minRecords:1},
  {id:'petersen-events',publisher:'Petersen Automotive Museum',pageUrl:eventUrls.petersen,dataUrl:eventUrls.petersen,parse:parsePetersenEvents,minRecords:1},
  {id:'sfpl-events',publisher:'San Francisco Public Library',pageUrl:eventUrls.sfpl,dataUrl:eventUrls.sfpl,parse:parseSfplEvents,minRecords:1},
  { id: 'chase-doordash', publisher: 'DoorDash Help Center', pageUrl: partnerUrls.chase, dataUrl: partnerUrls.chase, parse: parseChaseDoorDash, minRecords: 4 },
  { id: 'walmart-burger-king', publisher: 'Walmart+', pageUrl: partnerUrls.walmart, dataUrl: partnerUrls.walmart, parse: parseWalmartBurgerKing, minRecords: 2 },
  { id: 'dashpass-lyft', publisher: 'DoorDash Help Center', pageUrl: partnerUrls.lyft, dataUrl: partnerUrls.lyft, parse: parseDashPassLyft, minRecords: 2 },
  { id: 'amazon-prime-uber', publisher: 'Amazon official newsroom', pageUrl: benefitUrls.prime, dataUrl: benefitUrls.prime, parse: parsePrimeUber, minRecords: 1 },
  { id: 'la-household-benefits', publisher: 'LA Sanitation & Environment', pageUrl: benefitUrls.laBenefits, dataUrl: benefitUrls.laBenefits, parse: parseLaBenefits, minRecords: 2 },
  { id: 'lapl-culture-passes', publisher: 'Los Angeles Public Library', pageUrl: benefitUrls.laPasses, dataUrl: benefitUrls.laPasses, parse: parseLaPasses, minRecords: 1 },
  { id: 'berkeley-tool-lending', publisher: 'Berkeley Public Library', pageUrl: benefitUrls.berkeleyTools, dataUrl: benefitUrls.berkeleyTools, parse: parseBerkeleyTools, minRecords: 1 },
  { id: 'westside-food', publisher: 'Westside Food Bank', pageUrl: urls.westside, dataUrl: urls.westside, parse: parseWestside, minRecords: 10 },
  { id: 'second-harvest-food', publisher: 'Second Harvest of Silicon Valley', pageUrl: urls.secondHarvest, dataUrl: 'https://www.shfb.org/wp-admin/admin-ajax.php?action=mmfl_get_data', parse: parseSecondHarvest, minRecords: 100 },
  { id: 'la-garden', publisher: 'LA Sanitation & Environment', pageUrl: urls.laGarden, dataUrl: urls.laGarden, parse: parseLaGarden, minRecords: 5 },
  { id: 'sf-compost-events', publisher: 'SF Recreation & Parks', pageUrl: urls.sfCompost, dataUrl: urls.sfCompost, parse: parseSfCompost, minRecords: 1 },
  { id: 'berkeley-compost', publisher: 'City of Berkeley', pageUrl: urls.berkeley, dataUrl: urls.berkeley, parse: parseBerkeley, minRecords: 1 },
  { id: 'garrod-compost', publisher: 'Garrod Farms', pageUrl: urls.garrod, dataUrl: urls.garrod, parse: parseGarrod, minRecords: 1 },
  { id: 'grocery-outlet-coupons', publisher: 'Grocery Outlet', pageUrl: urls.groceryOutlet, dataUrl: urls.groceryOutlet, parse: parseGroceryOutlet, minRecords: 2 },
];

// Validation-only checks: these URLs are never used to manufacture resource records.
export const probes = [
  { id: 'uc-compost-directory', url: urls.ucCompost, note: 'Discovery directory; intermittent 403 and no supplier stock status. Use supplier page instead.' },
  { id: 'la-food-map', url: 'https://api.storepoint.co/v1/163e12f02a0d79/locations', note: 'Official LA Food Bank map backend; check robots before requesting data.' },
  { id: 'sj-garden', url: 'https://www.sanjoseca.gov/your-government/departments-offices/environmental-services/homes-green-tips-resources/gardening-composting', note: 'Official San Jose program; previous probe returned 403.' },
  { id: 'sf-food-locator', url: 'https://foodlocator.sfmfoodbank.org/', note: 'Locator robots URL returned the application HTML; requires review.' },
  { id: 'ralphs-coupons', url: 'https://www.ralphs.com/savings/cl/coupons/', note: 'Dynamic coupon list; HTTP success alone does not validate coupon extraction.' },
  { id: 'go-los-angeles-store', url: 'https://www.groceryoutlet.com/circulars/storeid/450', note: 'Store entry only; does not prove a chain offer applies to this store.' },
  { id: 'go-san-francisco-store', url: 'https://www.groceryoutlet.com/circulars/storeid/306', note: 'Store entry only; does not prove a chain offer applies to this store.' },
];
