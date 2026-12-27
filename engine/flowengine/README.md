# FlowEngine — experimental v0.13

Reusable deterministic simulation rules authored in Flow, independent of app UI, hosting and persistent storage. FlowEarth is the first consumer.

## Rule contract

Flow host ABI v1: ordered typed inputs; status line followed by decimal integer outputs. Currency is integer simulated cents. The trusted host validates inputs, outputs, ranges, time and jurisdiction rules.

| Module | Purpose |
|---|---|
| work.flow | Legacy immediate-wage rule (not invoked by FlowEarth regular payroll) |
| rest.flow | Bounded energy replenishment and rest expense |
| bank.flow | Transfer balances, reject insufficient funds |
| raise.flow | Raise caps, experience and performance requirements |
| promotion.flow | Rank, experience, training, education and performance gates |
| learning.flow | Bounded training or study credits, energy and cost |
| pay.flow | Bounded credit to a simulated payment instrument |
| assessment.flow | Bounded integer-cents assessments by basis points (used by financial and obligation systems) |
| benefits.flow | Integer payroll deductions, employer retirement matching and health premium |
| stat.flow | Configurable bounded daily stat gain |

Clock-driven payroll is currently orchestrated by the host around the compiled Flow rules. In v0.13, each city owns a shared SQLite ledger, citizen records, employer budgets, player companies and payroll escrow. Transfers execute the genuine Flow bank rule; the host orchestrates transaction scope, scheduling and persistence. Original citizen DOs route existing identities and idempotently import their frozen snapshots. This is an initial shared city ledger with a resumable cross-city citizen relocation protocol, not a full cross-city economy. Finite bank working capital funds savings interest and personal loans, and payment behavior updates simulated credit. Payroll benefit deductions compile to a ninth genuine Flow Wasm module, and city ledger transfers preserve funded retirement assets and health premiums. Commerce, municipal bonds, rental deposit escrow, voluntary civil settlements and effective-dated payroll tax voting use the same local ledger. A tenth genuine Flow rule computes basis-point assessments, used in the new property, lending, insurance, market and court/family simulation layers. These are city-local first implementations; global coordination and production account security are pending.

## Roadmap — detailed life simulator

Implement these as versioned reusable event-driven rules, not separate hard-coded mini-games. The list below is planned work, not a claim of implementation.

1. **Shared ledger and identities (city-local ledger implemented, cross-city and authenticated accounts pending):** authenticated citizens; immutable double-entry transactions; entity IDs for citizens, employers, households, organizations, banks and governments; shared positions, vacancies, balances and employment contracts; idempotent commands, recovery, and audit logs. Shard by entity/jurisdiction, use coordinated multi-entity transfers and ensure conservation of funds. Prove correctness and measure scale with realistic workloads.
2. **Employment operations (initial hiring, manual/automatic timecards, current-shift leave, warnings and company-funded payroll implemented):** labor demand, employer budgets, applications/interviews, hiring decisions, qualifications and background checks, full/part-time and contract work, multiple jobs and schedule conflicts, actual shared player rosters, demand forecasts, staffing requirements, manager approval deadlines and delegation, shift swaps and coverage, clock-in/out, breaks, tardiness, absences and no-shows, work quality, customer satisfaction, disciplinary warnings and termination, promotions, transfers, raises, performance appraisals, training and certifications. Include workplace incidents and labor disputes, configurable by jurisdiction.
3. **Payroll (tax withholding and wage escrow implemented, broader benefits pending):** employer-specific calendars and cutoff dates, gross vs net pay, overtime, differentials, tips, commissions, bonuses, paid holidays, PTO/sick/family leave, expense reimbursements, garnishments, union dues, multiple withholding categories, tax reporting, pay stubs, benefit premiums, health insurance, retirement plans and matching, end-of-employment wages. Track employer liabilities and payroll funding; prevent duplicate advances and payouts; allow lawful policy changes through governance.
4. **Financial institutions:** bank balance sheets, deposits, interest, fees, statements, cards, loans, credit scores, defaults, secured property, mortgages, insurance, investment markets, dividends, business financing, bankruptcy and protection against exploitation. Money must move through the shared ledger.
5. **Education and household life:** school admissions, courses, tuition, scholarships, student loans, apprenticeship, credentials, skill decay and continuing education; housing, utilities, transport, groceries, consumption, health, relationships, marriage, divorce, dependents, wills, inheritance and estate administration.
6. **Geography and citizenship:** neighborhoods, municipalities, states, countries and regions; zoning, housing supply, travel, residency, immigration, naturalization and jurisdiction-specific obligations; infrastructure, local economies, trade, and population.
7. **Government, law and civic life:** offices, elections, proposals, voting, legislative processes, courts, civil disputes, contracts, taxes, public services, budgets, regulation, appeals and evolving laws. Rule changes apply through versioned effective dates and audited decisions.
8. **Operations:** event replay, schema migrations, observability, anti-abuse protections, moderation, privacy, testing of money and time invariants; load simulations and Cloudflare cost evaluation before any claim of large-scale capacity.

The eventual goal is interdependent life systems whose consequences propagate across people, organizations and jurisdictions. Cloudflare hosting and Flow compilation have been demonstrated, but large-scale shared-world performance has not yet been established.
