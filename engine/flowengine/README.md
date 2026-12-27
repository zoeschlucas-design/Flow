# FlowEngine — experimental v0.1

Reusable simulation rules authored in Flow, separate from application UI, storage, and hosting. FlowEarth is the first consumer, not a dependency of the engine.

## Economy transitions

Each module uses Flow host ABI v1. All currency is integer simulated cents. Inputs are ordered; output is a status line followed by decimal integer lines. The same inputs yield the same result.

| Module | Inputs | Outputs |
|---|---|---|
| work.flow | cash, energy, reputation, gross wage, tax | status, cash, energy, reputation |
| rest.flow | cash, energy, rest cost | status, cash, energy |
| bank.flow | cash, bank, signed transfer (positive deposit; negative withdrawal) | status, cash, bank |

The trusted host validates all input and output types/ranges and supplies the rules. Work costs 25 energy, adds after-tax pay, and increases reputation; rest costs the configured amount and replenishes energy; banking transfers rather than creates money. Limits and insufficient balances return a status without mutation. The host controls the clock, persistence, identity, and configuration. No real currency or payment system is involved.

This is the initial engine contract, not a complete economy model. Future modules should use versioned commands/events, deterministic replay, and bounded rules. Shared world state, immigration, governments, elections, businesses, investments, family law, inheritance and courts are not implemented yet.
