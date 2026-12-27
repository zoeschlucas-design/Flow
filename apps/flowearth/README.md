# FlowEarth early access

FlowEarth is the first app powered by FlowEngine, a deterministic simulation engine written in Flow. The language compiler emits Wasm from six independent engine modules. The Cloudflare SDK adapts typed inputs and outputs. FlowEarth supplies its own city configuration, guest identity, HTTP and UI; SQLite-backed Durable Objects store citizens and apply atomic transactions.

## Run
From repository root: `node apps/flowearth/build.mjs`, then `node --test apps/flowearth/test.mjs`. On Linux x86-64 the build uses the checked-in native Flow seed; Node 22+ required. In this directory, install Wrangler v4 and run `npx wrangler dev`. Run `node smoke.mjs http://127.0.0.1:8787` in another terminal to exercise the service. The smoke test creates a synthetic guest citizen.

The preview uses a Secure HttpOnly guest cookie with a 30-day lifetime. Progress is stored server-side across page reloads, not in localStorage. Losing the cookie loses access to the guest citizen. No password/account recovery yet. No real personal information is needed or requested. All money is simulated; no real financial transactions are possible.

The three town names, nine career tracks (36 roles), pay rates, promotion gates, and rules are temporary design choices. The preview accelerates careers with a few shifts and lessons per rank. Every new occupation starts at entry level; previous careers retain progress. School credentials are fictional and not accredited. Existing citizens retain their old balances and history and start unemployed until selecting an occupation. Each citizen has separate state; this is **not yet a shared multiplayer world**. Future work: authenticated accounts, shared world/region state, migration, trade, jobs, firms, legal relationships, elections, laws, investments, and audit logs. A public launch will need abuse controls, user-account lifecycle, moderation, and load/cost testing.

Deploy intentionally with the account's approved Workers credentials. The preview CI workflow verifies the active Worker version against the intended prior deployment and checks the existing workers.dev subdomain; it will not overwrite another project or change account settings.
