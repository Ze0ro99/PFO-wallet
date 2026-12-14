# Portal-specific engineering rules

- Work only on PFO Wallet; do not reintroduce the full Foresight monolith.
- Keep Pi Mainnet and Testnet endpoint selection explicit; never silently fall back or mirror data.
- Never commit secrets, wallet seeds, access tokens, or service-role credentials.
- Preserve source attribution, user consent, IP rights and audit trails.
- Keep payment, execution and privileged writes disabled until separately reviewed and tested.
- Distinguish verified/live capabilities from plans, simulations and drafts.
- Require Arabic RTL and English LTR, responsive layouts and keyboard access.
- Run `npm test`, `npm run lint` and `npm run build` before release.
