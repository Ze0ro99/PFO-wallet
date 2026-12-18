# Security Policy

## Scope

Pi wallet presentation and internal PFO/PFOs points. Keep Pi tokens, seed phrases, signing material, payment receipts, entitlements and private ledger rows out of reports.

The current project is an isolated specialist portal. A feature described in planning material is not evidence that it is enabled or production-ready. Do not assume write access, payment execution, signing, transfers, or privileged integrations are available.

## Reporting a vulnerability

Please do not disclose vulnerabilities in public issues, discussions, pull requests, or screenshots.

Use GitHub's **Private vulnerability reporting** feature for this repository if it is enabled. If it is unavailable, contact the repository owner through GitHub's private contact channel and request a secure reporting route. Do not include secrets, access tokens, wallet credentials, personal data, or production payment identifiers in the initial report.

A useful report includes the affected commit or release, a concise impact statement, sanitized reproduction steps, and the minimum evidence needed to validate the issue.

## Safe testing

Only test systems and data that you own or are explicitly authorized to assess. Avoid destructive testing, denial of service, persistence, data extraction, or actions that could affect real users or funds. Stop testing if you encounter data belonging to another user.

## Supported versions

Security fixes are assessed against the latest code on the default `main` branch. Deployment status and feature enablement must be verified separately; a source change does not imply a production rollout.
