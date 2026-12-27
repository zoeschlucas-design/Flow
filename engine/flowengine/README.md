# FlowEngine — experimental v0.2

Reusable simulation rules authored in Flow, separate from application UI, storage, and hosting. FlowEarth is the first consumer, not a dependency of the engine.

## Economy transitions

Each module uses Flow host ABI v1. All currency is integer simulated cents. Inputs are ordered; output is a status line followed by decimal integer lines. The same inputs yield the same result.

| Module | Inputs | Outputs |
|---|---|---|
| work.flow | cash, energy, reputation, gross wage, tax | status, cash, energy, reputation |
| rest.flow | cash, energy, rest cost | status, cash, energy |
| bank.flow | cash, bank, signed transfer (positive deposit; negative withdrawal) | status, cash, bank |
| raise.flow | raises, shifts since last raise, requirement, raise cap | status, raises |
| promotion.flow | current rank, max rank, shifts, shift requirement, training, training requirement, education, education requirement | status, rank |
| learning.flow | cash, energy, credits, signed cost (negative = pay), effort, target credits | status, cash, energy, credits |

The trusted host validates all input and output types/ranges and supplies the rules. Work costs 25 energy, adds after-tax pay, and increases reputation; rest costs the configured amount and replenishes energy; banking transfers rather than creates money. Limits and insufficient balances return a status without mutation. The host controls the clock, persistence, identity, and configuration. No real currency or payment system is involved.

This is the initial engine contract, not a complete economy model. Future modules should use versioned commands/events, deterministic replay, and bounded rules. Shared world state, immigration, governments, elections, businesses, investments, family law, inheritance and courts are not implemented yet.

## Rule engine direction

FlowEngine should be independent of the UI and geography. Treat simulation commands as validated inputs to deterministic rules; state transitions may alter multiple related life dimensions (money, energy, experience, education, reputation). Each citizen's server-side transaction commits or rejects the entire update as one unit. The current implementation uses a per-citizen Durable Object and a bounded activity journal, not yet a shared-world ledger.

Planned architecture: versioned entity schemas and rule catalogs for citizens, households, employers, organizations, contracts, goods, property, cities and jurisdictions; a central time/event scheduler; immutable transaction/event records; idempotent commands; coordinated multi-entity transactions for trade, employment and legal decisions; balance invariants and moderation. Add new occupations and ranks by extending configuration, not by rewriting engine code. Cross-player transactions, education prerequisites, dynamic hiring, labor demand, long-term legal relationships and global rule changes are next-stage work and not complete.
