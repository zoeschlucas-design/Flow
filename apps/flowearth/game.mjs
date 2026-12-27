import { runFlow } from '../../sdk/cloudflare/runtime.mjs';

export const MAX_BALANCE = 100_000_000_000;
export const CITIES = Object.freeze([
  Object.freeze({ id:'brookfield', name:'Brookfield', state:'Westridge', country:'Northland', description:'A quieter inland town with lower living costs.', wage:9500, tax:950, rest:900 }),
  Object.freeze({ id:'millhaven', name:'Millhaven', state:'Westridge', country:'Northland', description:'A regional manufacturing and trade center.', wage:12500, tax:1875, rest:1500 }),
  Object.freeze({ id:'port-mason', name:'Port Mason', state:'Eastshore', country:'Northland', description:'A busy coastal city with higher pay and expenses.', wage:15500, tax:3100, rest:2400 }),
]);
const cityById = id => CITIES.find(city => city.id === id);
const ACTIONS = new Set(['work','rest','deposit','withdraw']);
const safeInt = (n, low, high) => Number.isSafeInteger(n) && n >= low && n <= high;
export const ERRORS = Object.freeze({
  energy:'You need more energy before working another shift.',
  full:'You are already fully rested.',
  funds:'You do not have enough money for this action.',
  limit:'This account has reached the preview balance limit.',
  unknown:'That action is not supported.',
  reputation:'This citizen has reached the preview experience limit.',
});

export function createCitizen(name, cityId, now = Date.now()) {
  if (typeof name !== 'string') throw new TypeError('Choose a citizen name.');
  name = name.trim();
  if (!/^\p{L}[\p{L}\p{M}\p{N} .'-]{1,31}$/u.test(name)) {
    throw new TypeError('Use 2–32 letters, numbers, spaces, apostrophes or hyphens.');
  }
  if (!cityById(cityId)) throw new TypeError('Choose an available hometown.');
  return { name, cityId, cash:25000, bank:0, energy:100, reputation:0, lastActionAt:0, activity:[{ at:now, kind:'arrival', text:'Registered as a new citizen.' }] };
}

export function parseAction(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !ACTIONS.has(value.action)) {
    throw new TypeError('Choose an available action.');
  }
  const transfers = value.action === 'deposit' || value.action === 'withdraw';
  const amount = transfers ? value.amount : 0;
  if (!safeInt(amount, transfers ? 1 : 0, MAX_BALANCE)) throw new TypeError('Enter a positive amount in whole cents.');
  return { action:value.action, amount };
}

export function transition(modules, citizen, { action, amount }, now = Date.now()) {
  const city = cityById(citizen.cityId);
  if (!city || !safeInt(citizen.cash,0,MAX_BALANCE) || !safeInt(citizen.bank,0,MAX_BALANCE) ||
      !safeInt(citizen.energy,0,100) || !safeInt(citizen.reputation,0,1_000_000)) throw new Error('Invalid stored citizen.');
  if (action === 'work' && citizen.reputation >= 1_000_000) return { status:'reputation', citizen };
  // FlowEngine, not the JavaScript UI, performs the balance and energy transition.
  let name, inputs, keys;
  if (action === 'work') {
    name = 'work'; inputs = [citizen.cash, citizen.energy, citizen.reputation, city.wage, city.tax]; keys = ['cash','energy','reputation'];
  } else if (action === 'rest') {
    name = 'rest'; inputs = [citizen.cash, citizen.energy, city.rest]; keys = ['cash','energy'];
  } else {
    name = 'bank'; inputs = [citizen.cash, citizen.bank, action === 'deposit' ? amount : -amount]; keys = ['cash','bank'];
  }
  const [status, ...values] = runFlow(modules[name], inputs).trimEnd().split('\n');
  if (status !== 'ok') {
    if (!Object.hasOwn(ERRORS,status)) throw new Error('Unknown engine status.');
    return { status, citizen };
  }
  if (values.length !== keys.length) throw new Error('Invalid engine result length.');
  const next = { ...citizen };
  for (const [i,key] of keys.entries()) {
    if (!/^\d+$/.test(values[i])) throw new Error('Malformed engine result.');
    next[key] = Number(values[i]);
  }
  if (!safeInt(next.cash,0,MAX_BALANCE) || !safeInt(next.bank,0,MAX_BALANCE) ||
      !safeInt(next.energy,0,100) || !safeInt(next.reputation,0,1_000_000)) throw new Error('Engine result outside expected range.');
  const fmt = cents => '$' + (cents / 100).toFixed(2);
  const text = action === 'work' ? `Completed a shift: ${fmt(city.wage)} earned, ${fmt(city.tax)} taxed.` :
    action === 'rest' ? `Rested for ${fmt(city.rest)}.` :
    action === 'deposit' ? `Deposited ${fmt(amount)} into savings.` : `Withdrew ${fmt(amount)} from savings.`;
  next.lastActionAt = now;
  next.activity = [{ at:now, kind:action, text }, ...citizen.activity].slice(0,8);
  return { status:'ok', citizen:next };
}
