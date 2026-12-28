// Registration boundary for independent simulation layers. CityEconomy hosts
// all mutations in the same synchronous SQLite transaction as existing life.
import * as property from './property-world.mjs';
import * as justice from './justice-family.mjs';
import * as markets from './markets-governance.mjs';
import * as mobile from './mobile.mjs';
import * as production from './production.mjs';
import * as civicJustice from './civic-justice.mjs';
import * as planner from './planner.mjs';
import * as exploration from './exploration.mjs';

const register=(key,prefix,m)=>Object.freeze({
 key, init:m['init'+prefix], settle:m['settle'+prefix], nextDue:m['next'+prefix+'Due'],
 public:m[key+'Public'], market:m[key+'Market'], parse:m['parse'+prefix+'Action'],
 has:m['is'+prefix+'Action'], action:m[key+'Action'], moveBlock:m[key+'MoveBlock'], ui:m[key+'UI']
});
export const extensions=Object.freeze([
 register('propertyWorld','PropertyWorld',property),
 register('justiceFamily','JusticeFamily',justice),
 register('marketsGovernance','MarketsGovernance',markets),
 register('mobile','Mobile',mobile),
 register('production','Production',production),
 register('civicJustice','CivicJustice',civicJustice),
 register('planner','Planner',planner),
 register('exploration','Exploration',exploration)
]);
for(const layer of extensions){
 for(const name of ['init','settle','nextDue','public','market','parse','has','action','moveBlock']){
  if(typeof layer[name]!=='function')throw new Error('Missing extension hook: '+layer.key+'.'+name);
 }
 if(!Array.isArray(layer.ui))throw new Error('Missing extension portal configuration: '+layer.key);
}
export const extensionUI=extensions.map(x=>({key:x.key,sections:x.ui}));
export function parseExtensionAction(a){
 for(const extension of extensions){const parsed=extension.parse(a);if(parsed)return parsed;}
 return null;
}
