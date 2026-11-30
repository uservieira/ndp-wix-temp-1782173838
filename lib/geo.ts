// Service-area personalization. The server always renders the default city
// (what Google indexes); the browser swaps in the visitor's city from
// /api/geo only when it is on this whitelist.
// Whitelist: places within 30 miles (straight line) of Lake Buena Vista, FL,
// plus every city the site shows (city pages, service area, project cities),
// so no city we name falls back to Orlando.
export const DEFAULT_GEO_CITY = 'Orlando';

export const GEO_CITY_WHITELIST = [
  'Lake Buena Vista', 'Celebration', 'Doctor Phillips', 'Windermere', 'Hunters Creek', 'Four Corners',
  'Intercession City', 'Reunion', 'ChampionsGate', 'Loughman', 'Meadow Woods', 'Kissimmee', 'Belle Isle',
  'Ocoee', 'Winter Garden', 'Oakland', 'Pine Hills', 'Orlando', 'Davenport', 'Montverde', 'Minneola',
  'Clermont', 'Poinciana', 'St. Cloud', 'Winter Park', 'Maitland', 'Haines City', 'Apopka',
  'Altamonte Springs', 'Groveland', 'Polk City', 'Casselberry', 'Lake Alfred', 'Lake Hamilton', 'Mascotte',
  'Winter Springs', 'Dundee', 'Auburndale', 'Oviedo', 'Harmony', 'Winter Haven', 'Alafaya',
  // Shown on the site but past 30 miles: Lakeland city page and jobs, Viera project.
  'Lakeland', 'Viera',
] as const;

const norm = (s: string) => s.toLowerCase().replace(/^saint /, 'st. ').replace(/^st /, 'st. ').replace(/[^a-z. ]/g, '').trim();
const BY_KEY = new Map<string, string>(GEO_CITY_WHITELIST.map((c) => [norm(c), c]));
BY_KEY.set('championsgate', 'ChampionsGate');
BY_KEY.set('champions gate', 'ChampionsGate');

/** Returns the canonical whitelisted city name, or null. */
export function whitelistedCity(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let s = raw;
  try { s = decodeURIComponent(raw); } catch {}
  return BY_KEY.get(norm(s)) ?? null;
}

/** Default-rendered city span; the client script personalizes it. */
export function geoCityHtml(): string {
  return `<span data-geo-city>${DEFAULT_GEO_CITY}</span>`;
}

export const SERVICE_AREA_DEFAULT = `${DEFAULT_GEO_CITY} and surrounding areas`;
export const SERVICE_AREA_LLM = `${DEFAULT_GEO_CITY} and surrounding areas (about 30 miles)`;

// Inline client script: skip city pages (they keep their own city), fetch once per session.
// Inline client script: skip city pages (they keep their own city), fetch once per session.
// Re-queries the spans on each apply (hydration can replace nodes) and re-applies after load.
export const GEO_CLIENT_SCRIPT = `(function(){try{if(!document.querySelector('[data-geo-city]'))return;var cp=document.querySelector('article.city-page[data-city]');if(cp&&cp.getAttribute('data-city')!=='central-florida')return;var city='';function apply(){if(!city)return;var els=document.querySelectorAll('[data-geo-city]');for(var i=0;i<els.length;i++)if(els[i].textContent!==city)els[i].textContent=city;}function set(c){city=c||'';apply();addEventListener('load',apply);setTimeout(apply,1500);setTimeout(apply,4000);}var k='ndp_geo_city',v=null;try{v=sessionStorage.getItem(k)}catch(e){}if(v!==null){set(v);return;}fetch('/api/geo',{cache:'no-store'}).then(function(r){return r.ok?r.json():{}}).then(function(j){var c=j&&j.city||'';try{sessionStorage.setItem(k,c)}catch(e){}set(c);}).catch(function(){});}catch(e){}})();`;
