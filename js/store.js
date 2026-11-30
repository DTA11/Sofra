import { ING } from './data/ingredients.js';

const KEY = 'sofra.v1';

export function defaults() {
  const pantry = {};
  Object.values(ING).forEach((g) => { if (g.st) pantry[g.id] = 1; });
  return {
    v: 1,
    lang: (navigator.language || 'bs').toLowerCase().startsWith('en') ? 'en' : 'bs',
    household: 4,
    styles: { domaca: 3, tjestenina: 1, evropska: 1, vojnicka: 0, rostilj: 1, svijet: 1 },
    dislikes: [], // "Ne volimo": ingredient ids the planner avoids
    rules: { beef: 2, chicken: 3, lamb: 1, pork: 1, fish: 2 },
    noRepeatWeeks: 2,
    weekdayMax: 90,
    leftovers: true,
    soup: 1,           // supa before lunch: 0 never · 1 sometimes · 2 always (where it fits)
    sides: true,       // a salad, yoghurt or sauerkraut beside lunch
    meals: { breakfast: true, lunch: true, dinner: true, snack: false },
    packSnack: true,   // Užina: on weekdays a cold snack to pack (yesterday's leftovers first)
    dinnerLeft: false,
    breakfastMax: 20,
    noCookBreakfast: false, // weekdays: assembled breakfast from shop products
    dinnerMax: 45,
    dessertsPerWeek: 2,
    posnoDays: [],     // weekdays 0=Mon … 6=Sun; used only in the fasting modes
    posnoFish: false,  // Orthodox fast: fish allowed on fasting days
    noPork: false,
    preferKid: false,
    meatless: 0,       // 0–3: meatless days (3 = vegetarian)
    health: 0,         // 0–3: prefer dishes with grade A/B
    jufka: 'home',     // pite: 'home' = hand-stretched jufke (dough steps added) · 'shop' = bought sheets
    ways: {},          // recipe id → chosen way of making it (index into r.ways), e.g. musaka with or without frying
    equipment: { oven: 1, pressure: 1, sac: 0, kazan: 0, grill: 0 },
    mode: 'normal',    // normal | ramazan | katolicki | pravoslavni
    range: 'week',     // plan length: dish | day | week | month
    guide: { done: false, pantry: false, shop: false }, // first-steps guide
    pantry,            // id -> 1 (have) ; zimnica: number of jars
    favs: [],
    plan: null,        // { id, start: 'YYYY-MM-DD', days: [{ dishes:[{id, role, serv, left}], cooked }] }
    history: [],       // [{ id, date }]
    shop: { checked: {}, extra: [] },
  };
}

let state;
// older versions stored a weight per country; turn that into planner styles once
function migrate(d) {
  if (d && !d.styles && d.cuisines) {
    const c = d.cuisines;
    const home = Math.max(0, ...['bosanska', 'balkan', 'srpska', 'hrvatska', 'slovenska', 'bugarska', 'svakodnevno'].map((k) => Number(c[k]) || 0));
    d.styles = { domaca: home || 3, italian: Number(c.italian) || 0, french: Number(c.french) || 0, jna: Number(c.jna) || 0 };
  }
  const y = d && d.styles;
  if (y && ('italian' in y || 'french' in y || 'jna' in y)) { // first style names → dish types
    const it = Number(y.italian) || 0, fr = Number(y.french) || 0;
    d.styles = { domaca: Number(y.domaca) || 0, tjestenina: it, evropska: Math.max(it, fr), vojnicka: Number(y.jna) || 0 };
  }
  if (d) delete d.cuisines;
  // fasting days used to be a separate setting with strict (no meat, dairy, eggs) days: that is the Orthodox fast mode now
  if (d && (!d.mode || d.mode === 'normal') && Array.isArray(d.posnoDays) && d.posnoDays.length) d.mode = 'pravoslavni';
  // "Čorba uz svaki ručak" (on/off) became "Supa uz ručak" (never / sometimes / always)
  if (d && 'soupDaily' in d) { if (d.soup == null) d.soup = d.soupDaily ? 2 : 1; delete d.soupDaily; }
  return d;
}
function fill(d) {
  const s = { ...defaults(), ...migrate(d) };
  s.meals = { ...defaults().meals, ...(d.meals || {}) };
  s.styles = { ...defaults().styles, ...(d.styles || {}) };
  if (d.health == null && d.healthier) s.health = 2; // old on/off switch
  delete s.healthier;
  // people who already had a plan before the guide existed don't need it
  s.guide = { ...defaults().guide, ...(d.guide || (d.plan ? { done: true, pantry: true, shop: true } : {})) };
  return s;
}
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? fill(JSON.parse(raw)) : defaults();
  } catch { state = defaults(); }
  return state;
}
export const S = () => state;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
}
export function replace(next) { state = fill(next); save(); }
export function exportJSON() { return JSON.stringify({ app: 'sofra', exported: new Date().toISOString(), data: state }, null, 1); }
export function importJSON(text) {
  const obj = JSON.parse(text);
  const data = obj && obj.app === 'sofra' ? obj.data : obj;
  if (!data || typeof data !== 'object' || !('pantry' in data)) throw new Error('bad');
  replace(data);
}
export function resetAll() { localStorage.removeItem(KEY); state = defaults(); save(); }

export const has = (id) => !!(state.pantry[id]);
export function setHave(id, on) {
  const g = ING[id];
  if (on) state.pantry[id] = g && g.z ? Math.max(1, Number(state.pantry[id]) || 0) : 1;
  else delete state.pantry[id];
}
export function toggleFav(id) {
  const i = state.favs.indexOf(id);
  if (i >= 0) state.favs.splice(i, 1); else state.favs.push(id);
  save();
}
