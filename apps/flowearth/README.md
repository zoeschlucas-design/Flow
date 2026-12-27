# FlowEarth early access — v0.3

FlowEarth is the first app powered by FlowEngine. Eight independently compiled Flow rules execute as WebAssembly through the Cloudflare SDK; the application host controls the clock, storage, job and bank catalogs, schedules, identity and user interface. SQLite-backed Durable Objects persist citizen state and commit state changes and scheduling decisions atomically.

## Run

From repository root, use `node apps/flowearth/build.mjs` and `node --test apps/flowearth/test.mjs`. On Linux x86-64 the build uses the checked-in native Flow seed; Node 22+ required. In this directory, install Wrangler v4 and run `npx wrangler dev`. Run `node smoke.mjs http://127.0.0.1:8787` in another terminal. The smoke test creates and retires a synthetic employed guest citizen.

## Career and banking simulation

- Fourteen occupation tracks with 56 roles, distinct wages, stats, performance, raises and promotions; five college programs unlock professional occupations. Degree programs are intentionally compressed for the preview, not real educational credentials.
- Earnings accrue after each elapsed 24 hours of employment. Regular wages are paid only on the employer's weekly or biweekly payday, measured from hire. No daily wage button. One-time hiring bonuses are separate.
- Hourly hours are based on performance and availability, at most 56 per workweek. Availability updates apply next workweek. Hourly overtime past 40 hours uses a 1.5x multiplier; salaried jobs use fixed weekly pay. Simulated workweeks are anchored to the employment start, with availability mapped by UTC weekday. Industry-inspired frequencies: weekly for logistics, trades and manufacturing; biweekly for many other jobs. Fictional wages, employers and city taxes are game balance settings, not representations of actual employers or legal payroll guidance.
- An employer payroll app permits an advance of at most 40% of accrued net pay, less prior advances. All advances are deducted from the scheduled paycheck. Paper-check users receive advances on a payroll card. Former employers' already earned wages remain due on their original payday.
- Six account products at three fictional banks, minimum opening deposits, eligible direct-deposit accounts, pay cards and cashable checks. Account interest and real bank balance sheets are future rules.
- Daily employment stats and on-the-job training influence performance and eligibility. The 72-hour review interval begins at hire and resets after a successful promotion/raise. Managers approve system-generated weekly rosters; missed approvals reduce performance. Coworkers in rosters are simulated, not other players yet.
- Server time is authoritative; alarm retries or reloads resume from the stored accrual cursor, with bounded catch-up. Existing balances and career progress remain intact; formerly employed citizens begin the new payroll clock at migration, with paper checks as the default payment choice.

Reference calibration: [BLS pay periods by industry](https://www.bls.gov/opub/btn/volume-12/how-frequently-do-private-businesses-pay-workers.htm), [U.S. DOL overtime overview](https://www.dol.gov/agencies/whd/overtime), and [BLS occupational employment and wage statistics](https://www.bls.gov/oes/). All rules, occupations and amounts are simulated and configurable.

The Secure HttpOnly guest cookie lasts 30 days. Progress is server-side. Losing the cookie loses guest access; authenticated accounts and recovery are not implemented. All money is simulated; no real personal information or financial transactions are needed.

## Next milestones

See [FlowEngine roadmap](../../engine/flowengine/README.md) for shared-world economic and life-system requirements. This is still a per-citizen preview, not a shared multiplayer economy. Public launch requires authenticated accounts, moderation, abuse controls, load and expense testing. Daily alarms are scheduled for employed citizens and outstanding pay; Cloudflare resource consumption grows with activity. Clock-based tests simulate multiple weeks; actual scheduled live alarms require elapsed wall time to verify.

The preview CI builds and tests locally in Workers, verifies the active Worker version and existing workers.dev subdomain, deploys only to the intended preview, and performs version-qualified public smoke tests. No unrelated account settings are modified.
