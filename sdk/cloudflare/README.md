# Flow Cloudflare SDK — v0.1.0 (experimental)

Compile Flow programs into standalone WebAssembly and call them from Cloudflare Workers. The implementation uses Flow's own native bootstrap and pure-Flow Wasm emitter: no Rust, Cargo, WAT translation, or substitute compiler. A small JavaScript adapter provides the HTTP/Workers boundary.

## Build and test

Requirements: Linux x86-64 (or WSL2 x64), Node.js 22+, checked-in Flow bootstrap. From the repository root:

```sh
node sdk/cloudflare/build.mjs
node --test sdk/cloudflare/test.mjs
```

The build validates the bootstrap checksum, rebuilds the native compiler and VM, compiles the Wasm compiler, and creates three example modules in the ignored `sdk/cloudflare/build/` directory. To build your own:

```sh
node sdk/cloudflare/build.mjs path/to/program.flow -o sdk/cloudflare/build/program.wasm
```

Use the existing `scripts/build-and-test.sh` for the full language/compiler regression suite.

## Flow host input

Use an empty prompt and a supported explicit type in Flow:

```flow
Ask "" and save the answer as hourly cents as whole number
Ask "" and save the answer as employed as boolean
Say hourly cents
Say employed
```

Import the compiled file from a Worker and use the SDK adapter:

```js
import program from "./build/program.wasm";
import { runFlow } from "./runtime.mjs";

export default {
  fetch() {
    return new Response(runFlow(program, [1900, true]));
  },
};
```

The host supplies inputs in evaluation order, not by variable name. Supported inputs: UTF-8 text, booleans, safe JS integers, and signed 64-bit BigInts. Convert larger JSON integer *strings* to BigInt explicitly after validation; JS JSON numbers cannot represent all i64 values exactly. Every call gets a fresh instance, with no shared game state. Only import locally compiled, trusted modules; never accept arbitrary Wasm or Flow source from public requests.

## ABI v1

Existing browser exports `run() -> i32`, `memory`, and `length` are preserved. New globals: `flow_abi_version = 1`, `input_ptr`, mutable `input_length`, `input_capacity = 65536`. Write input records at `input_ptr`, set input_length to their total byte count, then run. Little-endian record format: u32 tag, u32 payload byte count, payload bytes. Tags: whole = 1 (signed i64, 8 bytes), text = 3 (UTF-8 bytes), bool = 4 (i64 0 or 1, 8 bytes). Missing/malformed or wrongly typed input returns status 3010; other nonzero execution statuses are propagated as FlowRunError. Output is UTF-8 at memory offset 0 with byte count `length`. Unconsumed input is allowed. Prompted interactive input is not supported in the Wasm target. Modules require no imports, and the existing browser ABI supports programs that don't require input.

## Cloudflare example

`worker.mjs` imports the precompiled payroll module. `GET /health` returns SDK status; `POST /payroll` accepts JSON with whole-number hourlyCents (0–100000), hoursWorked (0–168), taxPercent (0–100), employed (boolean). Result values are decimal strings representing integer cents. This is a simplified simulated payroll, not a real tax calculation.

From `sdk/cloudflare`, with a supported Wrangler v4 installation:

```sh
npx wrangler deploy --dry-run
npx wrangler dev
```

```sh
curl -X POST http://localhost:8787/payroll \
  -H 'Content-Type: application/json' \
  -d '{"hourlyCents":1900,"hoursWorked":40,"taxPercent":15,"employed":true}'
```

Expected response: `{"grossCents":"76000","taxCents":"11400","netCents":"64600"}`.

## Authorization and deployment

The separate CI access check looks for `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (account ID may alternatively be a GitHub Actions variable) available to this repository. If both exist, it makes a read-only Workers API request and reports success or a sanitized status. Nothing is deployed; no secret values, account IDs, worker names or API bodies are printed. The check only runs on a push to the trusted SDK feature branch, never PR code. Other repositories' secrets are not automatically inherited.

Once authorized and tested in Workers, review the sample worker name and deploy intentionally using a minimally scoped token with Workers deployment permission. Do not use a production site's existing Worker name. A successful read check does not prove write access.

## What's not implemented yet

Cloudflare Worker HTTP binding is provided through the JavaScript adapter, not native Flow keywords. D1, Durable Objects, KV, R2, Queues, scheduled events, and direct networking still require SDK bindings. There is no persistent economy engine, account authentication or production deployment in this release. Flow programs should remain bounded; Cloudflare runtime CPU/memory limits still apply. This SDK has local Node host tests and GitHub CI, not a verified live Worker yet.
