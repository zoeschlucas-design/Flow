import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCompiler, compileFlow } from '../../sdk/cloudflare/build.mjs';
const app = dirname(fileURLToPath(import.meta.url));
const engine = resolve(app,'../../engine/flowengine');
const compiler = buildCompiler();
for (const name of ['work','rest','bank','raise','promotion','learning','pay','stat','benefits','assessment']) compileFlow(compiler, resolve(engine,name+'.flow'), resolve(app,'build',name+'.wasm'));
