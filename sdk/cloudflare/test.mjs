import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { encodeInputs, runFlow, FlowRunError } from './runtime.mjs';
import { createPayrollWorker } from './handler.mjs';
const moduleFor = name => new WebAssembly.Module(readFileSync(new URL(`./build/${name}.wasm`, import.meta.url)));
const echo = moduleFor('echo'), payroll = moduleFor('payroll'), overflow = moduleFor('overflow');
const worker = createPayrollWorker(payroll);

test('typed input, UTF-8, function input and signed integer precision', () => {
  assert.equal(runFlow(echo, ['héllo', -9223372036854775808n, true, '世界']), 'héllo世界\n-9223372036854775808\ntrue\n');
  assert.equal(runFlow(echo, ['', 9223372036854775807n, false, 'test']), 'test\n9223372036854775807\nfalse\n');
});
test('fresh instances, payroll, input rejection and exact rounding', () => {
  assert.deepEqual(JSON.parse(runFlow(payroll, [1900, 40, 15, true])), { grossCents:'76000', taxCents:'11400', netCents:'64600' });
  assert.deepEqual(JSON.parse(runFlow(payroll, [101, 1, 99, true])), { grossCents:'101', taxCents:'99', netCents:'2' });
  assert.ok(JSON.parse(runFlow(payroll, [1900, 40, 15, false])).error);
});
test('missing or wrongly typed record fails cleanly in compiled Flow', () => {
  for (const inputs of [[], ['text', 'not an integer'], ['text', 1, false]]) {
    assert.throws(() => runFlow(echo, inputs), e => e instanceof FlowRunError && e.status === 3010);
  }
});
test('rejects oversized input, out-of-range whole numbers, unsafe numbers', () => {
  for (const value of ['a'.repeat(65529), 'é'.repeat(32765), 1n << 63n]) assert.throws(() => encodeInputs([value]), RangeError);
  for (const value of [1.5, Number.MAX_SAFE_INTEGER+1, null, {}]) assert.throws(() => encodeInputs([value]), TypeError);
  assert.equal(encodeInputs(['a'.repeat(65528)]).length, 65536);
});
test('malformed raw ABI length/tag/numeric payload fails inside Wasm', () => {
  const mutations = [
    e => { e.input_length.value = 65537; },
    e => { e.input_length.value = -1; },
    e => { e.input_length.value = 7; },
    e => { const v = new DataView(e.memory.buffer, e.input_ptr.value); v.setUint32(0, 3, true); v.setUint32(4, 65535, true); e.input_length.value = 8; },
  ];
  for (const change of mutations) {
    const e = new WebAssembly.Instance(echo).exports;
    change(e);
    assert.equal(e.run(), 3010);
  }
});
test('checked integer overflow returns status, not wrapped value', () => {
  assert.throws(() => runFlow(overflow, [9223372036854775807n]), e => e instanceof FlowRunError && e.status === 3001);
  assert.equal(runFlow(overflow, [41]), '42\n');
});
const post = (body, type = 'application/json') => worker.fetch(new Request('https://example.test/payroll', { method:'POST', body, headers:{'Content-Type':type} }));
test('worker routes and input validation', async () => {
  assert.equal((await worker.fetch(new Request('https://example.test/health'))).status, 200);
  assert.equal((await worker.fetch(new Request('https://example.test/'))).status, 404);
  assert.equal((await worker.fetch(new Request('https://example.test/payroll'))).status, 405);
  const r = await post(JSON.stringify({ hourlyCents:1900, hoursWorked:40, taxPercent:15, employed:true }));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { grossCents:'76000', taxCents:'11400', netCents:'64600' });
  assert.equal((await post('{}')).status, 400);
  assert.equal((await post('not JSON')).status, 400);
  assert.equal((await post('{}', 'text/plain')).status, 415);
  assert.equal((await post(' '.repeat(4097))).status, 413);
  assert.equal((await post(JSON.stringify({ hourlyCents:1900, hoursWorked:40, taxPercent:101, employed:true }))).status, 422);
});
