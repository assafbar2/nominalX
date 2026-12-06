# NominalX: Thesis & Architecture

> *Sales says the customer is ready to launch. Staging usually tells a different story.*

## The Gap Between Deal Close and Support

```text
[Deal Close] -> [Gate 1: Handoff] -> [Gate 2: Cutover] -> [Gate 3: Handover] -> [Support] -> [Renewal]
                    _____________________________________________________/
                                              /
                              The unverified gap (Gates 1 -> 3)
```

Most customer software sits at the two edges of the relationship: pre-sales CRM at **Deal Close**, or reactive ticketing once the customer is in **Support** and heading toward **Renewal**. Almost nothing runnable sits in the middle, where signed technical promises actually have to survive production traffic:

- **Gate 1 (Sales-to-FDE handoff):** What Sales promised during discovery (EU residency, SAML SSO, 50k RPS, a 5-minute rollback plan) runs head-first into what is actually deployed on Day 1.
- **Gate 2 (Integration & cutover):** Launches still get tracked in 90-row spreadsheets where "staging looked fine" hides missing HMAC checks, duplicate webhook writes, 429 retry storms, and silent region leaks.
- **Gate 3 (Day-30 enablement & handover):** Customer enablement defaults to slide decks and multiple-choice quizzes that nobody remembers during their first 2 a.m. page.

**NominalX** swaps the spreadsheet and the slide deck for a three-gate launch readiness system you can actually run against staging.

---

## The Three Gates

### Gate 1 — `Flight Check · Setup Check` (Sales-to-FDE Handoff)
- Diffs **what Sales sold** against **what staging actually returns**.
- Probes 6 parallel stations (`AUTH / SSO`, `RESIDENCY`, `WEBHOOKS`, `QUOTA / RATE`, `ALERTING`, `ROLLBACK`) plus any custom checks declared in `nominalx.yaml`.
- Every station lands in **`NOMINAL`** (pass), **`NO-GO`** (with the exact failing header or payload), or **`HOLD / WAIVED`** (a time-boxed operational Risk Waiver with a named owner, expiry date, and rollback plan).
- `AUTH / SSO`, `RESIDENCY`, and any custom check marked `hard_stop: true` are **non-waivable Hard Stops**.

### Gate 2 — `Static Fire · Fault Injection` (Integration & Cutover)
- Throws **7 real failure scenarios** at staging before live traffic does, tracking live packet counts and corruption rates:
  1. Duplicate webhook delivery (idempotency check)
  2. Out-of-order events (`canceled` arriving before `created`)
  3. 429 rate-limit burst (exponential backoff vs. retry storm)
  4. 30-second upstream timeout (clean abort vs. worker exhaustion)
  5. Dual HMAC secret rotation (zero-downtime rotation vs. 100% drop)
  6. Additive / unknown JSON fields (tolerant reader vs. strict-schema crash)
  7. 5-minute clock skew (replay-window tolerance)
- Probes fail closed if a staging target returns `200 OK` without exposing verification telemetry. Patch the handler and re-run until corruption hits `0.0%` (Grade `A`).

### Gate 3 — `Crew Drill · Live Incident Drill` (Day-30 Enablement & Handover)
- Before the FDE rolls off, Support and the customer's on-call engineers work through **3 live 90-second Day-30 alarms**:
  1. Runaway ingestion storm spiking quota and spend
  2. SSO certificate expiring within 24 hours
  3. P1 alerts routing to a dead or archived channel
- No multiple-choice quizzes. Read the live logs, apply the real config fix, and stabilize the metric before the clock runs out.

### Final Output — Tamper-Evident Handover Dossier & Day-1 Runbook
- Station-by-station Go/No-Go verdict, Gate 2 resilience grade (`A`–`F`), active Risk Waivers with owners and expiry dates, Crew Drill split times, a SHA-256 verification digest, and an auto-generated **Customer On-Call Runbook** tailored to that account's stack and waivers.
- Exportable as Markdown, JSON, or a ready-to-paste Slack update.

---

## One Engine, Two Surfaces

1. **Real CLI (`nominalx`):** Runs deterministic HTTP, TLS certificate, OIDC/SAML, residency, webhook HMAC, and failure-injection probes against any staging endpoint (`nominalx check nominalx.yaml`, `nominalx fire --url ...`, `nominalx dossier`). Zero LLM dependency.
2. **Browser Workspace:** Static web app hosted on Vercel with no backend or sign-up. Comes pre-loaded with 4 realistic enterprise accounts (*Meridian FinTech*, *Kestrel Health*, *Vanguard Retail*, *Helios Logistics*) plus a 60-second setup wizard so you can track real customer launches or walk through all three gates right in the browser.
