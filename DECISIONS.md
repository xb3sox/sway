# Decisions

One entry per decision that would be expensive to reverse. Newest first.

## 2026-11-29 - Chrome and Edge only

- **Decision:** YOVLO ships for Chrome and Edge. The Firefox build, its `gecko` manifest block (with its data-collection declaration) and the Firefox publish step are removed; Edge publishes its own `build:edge` zip.
- **Why:** the launch targets Chrome and Edge (PRD), and a Firefox manifest declaring data collection the store listing doesn't disclose is a mismatch reviewers flag.
- **Alternatives rejected:** keeping Firefox "for later" (an untested build and disclosures to keep in sync).
- **Revisit when:** a Firefox listing is planned; MV3 side-panel support there is the first thing to check.

## YYYY-MM-DD - Title

- **Decision:**
- **Why:**
- **Alternatives rejected:**
- **Revisit when:**
