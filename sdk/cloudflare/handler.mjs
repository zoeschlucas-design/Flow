import { runFlow, FlowRunError } from './runtime.mjs';

const MAX_REQUEST_BYTES = 4096;
const json = (value, status = 200) => Response.json(value, {
  status, headers: { 'Cache-Control': 'no-store' },
});

async function readJson(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError('Request body required');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new RangeError('Body too large');
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

// Fixed, trusted module; no user-supplied source or Wasm compilation at request time.
export function createPayrollWorker(payrollModule) {
  return {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/health' && request.method === 'GET') return json({ ok: true, sdk: 'flow-cloudflare', abi: 1 });
      if (path !== '/payroll') return json({ error: 'Not found' }, 404);
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
        return json({ error: 'Expected application/json' }, 415);
      }
      let input;
      try { input = await readJson(request); }
      catch (error) { return json({ error: 'Invalid or oversized JSON body' }, error instanceof RangeError ? 413 : 400); }
      if (input === null || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Expected a JSON object' }, 400);
      const { hourlyCents, hoursWorked, taxPercent, employed } = input;
      if (![hourlyCents, hoursWorked, taxPercent].every(Number.isSafeInteger) || typeof employed !== 'boolean') {
        return json({ error: 'Expected integer hourlyCents, hoursWorked, taxPercent and boolean employed' }, 400);
      }
      try {
        const result = JSON.parse(runFlow(payrollModule, [hourlyCents, hoursWorked, taxPercent, employed]));
        return json(result, result.error ? 422 : 200);
      } catch (error) {
        // No input or internal stack details in the public response.
        return json({ error: error instanceof FlowRunError ? 'Flow execution failed' : 'Internal SDK error' }, 500);
      }
    },
  };
}
