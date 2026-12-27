# FlowEarth simulation roadmap

## Product principle
A persistent text-based life simulator in which choices, behavior, time, local laws, institutions and other citizens have meaningful consequences. FlowEngine is an independent simulation product; FlowEarth is its first game. Prefer data-driven rules and interoperable systems over hardcoded one-off features. Model the consequences of life events at a level that is useful and playable rather than promising a perfect replica of reality.

## Working in preview
- A fictional world geography of regions, two countries, states and towns; configurable local wages, taxes, and living costs.
- Persisted anonymous citizens, cash, savings, energy, reputation, work, rest, banking.
- Fourteen configurable occupation tracks / 56 ranks, five college programs, six bank products. New occupations start at entry level unless prior career progress exists; job-specific daily stats, performance, weekly schedules (up to 56 hours), 72-hour reviews, training, degree prerequisites, weekly or biweekly regular pay, earned-wage advances, one-time sign-on bonuses, direct deposit, paycards and paper checks. Managers approve projected weekly rosters of real local colleagues. Prior career progress and balances persist on switching.
- FlowEngine WebAssembly modules validate and perform core transitions. The game host uses an atomic SQLite-backed Durable Object transaction for each citizen.
- City-local shared double-entry ledger, employer funding, payroll escrow, taxes, capital-funded companies, hiring actual local players, limited owner draws, company dissolution, optional manual timecards, leave and attendance warnings. Player company wholesale supply and customer sales now provide operating revenue; four rental classes, rental deposits and monthly arrears, hunger/hygiene, municipal bonds, city tax proposals, mayoral elections, mutual-consent marriage, divorce, will registration and voluntary civil claim settlement are implemented in v0.5. v0.6 adds two countries, domestic and international residency permits, cross-city relocation, naturalization, bank-funded personal loans, credit scores, monthly savings interest and loan repayments. v0.7 adds itemized pay statements, funded retirement contributions and matching, health premiums and simulated clinic claims, actual staff rosters, employer termination with final wage protection, and funded unemployment benefits. Parallel v0.13 preview adds initial title/secured lending and vehicle systems, recurring bills, weather and inventory events, civil contract hearings and appeals, families/aging/retirement, voluntary legacy allocations, stock/charter markets and district governance/trade. Broad cross-city commerce, bank balance sheets, automatic estate execution, comprehensive criminal courts and actual multi-jurisdiction governance remain unimplemented. Money and credentials are fictional; simplified game rules.

## Priority implementation layers

1. Identity and temporal foundation: durable player accounts, citizen identity and household IDs, age and time, calendars, jobs and contracts, stable world/location IDs, idempotent action requests, audit events, permissions, abuse controls and observability.
2. Shared economy: employer/payroll records, job openings, dynamic wage offers, labor supply/demand, work schedules, unemployment, education/skills/credentials, hiring/firing, companies, production, inventories, shortages, trade, shopping, bank accounts, lending/interest, credit, insurance, investments, securities markets, housing/rent/mortgages, taxes and public budgets. All simulated money stays in the economy.
3. Geography: regions, countries, states/provinces, towns/cities, districts, addresses, infrastructure, utilities, transport, borders, visas, citizenship, immigration and emigration.
4. Government: local and national institutions, constitutions, laws and policy rules, parties, offices, elections, campaigns, referenda and player-initiated proposals/votes, term limits, public finance and services.
5. Legal: contracts, property, licenses, civil disputes, courts, fines, appeals, due process, corrections, claims and insurance, corporate structures, marriage, divorce, inheritance, wills and estates.
6. Personal life: education pathways, school and apprenticeship, families and consensual relationships, households, childcare, aging, health, rest, food, hobbies, leisure, social reputation and networks, life events, travel, housing, and long-term personal decisions.
7. Expanded world: resource flows, business cycles, technological change, infrastructure development, environmental impacts, natural events, news, local cultures and regional differences.
8. Developer product: documented versioned engine/event contracts, world rule configuration, extensions and SDKs, example worlds, simulation testing/replay/benchmarking, deployment adapters, commercial distribution and licensing decisions.

## Required engine invariants
- A command has an actor, entity references, rule version, validated arguments, logical time and idempotency key.
- A rule returns a reasoned rejection or a proposed bounded transition and events; the canonical store commits atomically.
- Resources must conserve across transfers; never allow negative balances where no authorized credit exists. Money issuance, collection, credit creation and destruction require explicit rules.
- Multi-entity actions (trade, employment, taxes, marriage, votes, property) require coordinated commits and conflict resolution, not isolated per-citizen writes.
- Critical records and vote outcomes require immutable audit events and deterministic replay. External timestamps and randomness should be captured as explicit inputs.
- State schemas are versioned. Migrations preserve prior player progress; no silent resets.
- Separate sandbox/sample rule presets from authoritative world configuration; all changes undergo rule and regression tests.
- Shared world scheduling should process bounded batches and backpressure. Avoid one global lock or a single unbounded database write queue.
- No real-money payments, legal advice, accredited qualifications or real-world government functions are implied by the simulation.

See the [engine design and detailed subsystem backlog](README.md) for additional employment, payroll, banking and life-system requirements.

## Next milestone
Expand the city ledger to commerce, housing, government, civil agreements, benefits and investment markets; add authenticated identity and cross-city transfer protocols. Jobs are actual city postings and player companies can employ other citizens. Expand systems incrementally under the same contract.
