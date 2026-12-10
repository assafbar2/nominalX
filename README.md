# NominalX — Launch-Readiness Field Guide & Toolkit

> ***"Sales says the customer is ready to launch. Staging usually tells a different story."***

![NominalX Customer Engineering Journey (Deal Close → Gate 1, Gate 2, Gate 3 → Support & Renewal)](./docs/customer-journey.svg)

**Live Browser Workspace (Vercel, auto-deployed from `main`):** [https://nominalx.vercel.app](https://nominalx.vercel.app)

---

## An Open Field Guide & Reference Toolkit for Customer-Facing Engineering Teams

NominalX is an open field guide, working playbook, and runnable reference codebase built engineer-to-engineer for technical products deployed into technical customer environments. Fork it, steal its sprint contracts, or borrow its Hard Stop and reporting patterns to replace 90-row launch spreadsheets and Day-30 slide decks with real staging checks.

NominalX came out of sitting down with busy engineers who run strategic enterprise deployments for a living. It puts on paper how they actually think and the small, high-stakes details they usually keep in their heads or wrestle into Google Sheets, Monday.com, or Linear. Is it detailed and opinionated? Yes, because real enterprise launches are, and hiding that behind a green status slide is how teams end up on a 2 a.m. bridge call.

**Written for:**
- **Customer-Facing Engineers:** **Sales Engineers**, **Solutions Engineers (SEs) / Solutions Architects (SAs)**, **Forward-Deployed Engineers (FDEs) / Implementation Engineers**, **Customer Success Engineers (CSEs)**, **Technical Account Managers (TAMs)**, and **Support Engineers**.
- **Customer Engineers:** **Backend Engineers**, **Platform / Infrastructure Engineers**, **Security Engineers**, and **On-Call SREs**.

### Why Focus on the Gap Between Deal Close and Support?

Most customer tooling lives at the two ends of the lifecycle: CRM pipelines at **Deal Close**, or reactive ticket queues in **Support** and **Renewal**. Almost nothing practical sits in the middle, where signed technical promises have to turn into a working production deployment. NominalX puts three numbered readiness gates in that middle stretch:

1. **`Gate 1`: `Flight Check · Setup Check` *(Sales-to-FDE Handoff)***: Checks that staging actually matches what Sales sold across parallel stations (`1 of 6`–`6 of 6`, plus any custom checks). `AUTH / SSO`, `RESIDENCY`, and any compliance check marked `hard_stop: true` are **non-waivable Hard Stops**.
2. **`Gate 2`: `Static Fire · Fault Injection` *(Integration & Cutover)***: Breaks things safely before live traffic does by hitting staging with **7 real failure scenarios** (`1 of 7`–`7 of 7`, plus custom probes): duplicate webhooks, out-of-order events, 429 rate-limit bursts, 30-second timeouts, secret rotation, unexpected JSON fields, and clock drift. You fix what breaks and re-run until zero records are lost or corrupted (**`0.0%` corruption, Grade `A`**).
3. **`Gate 3`: `Crew Drill · Live Incident Drill` *(Day-30 Enablement & Handover)***: Rehearses a real 2 a.m. outage before go-live with **3 timed 90-second Day-30 alarms** (`1 of 3`–`3 of 3`). Support and Customer SREs apply real configuration fixes instead of taking multiple-choice quizzes, then generate a **tamper-evident (SHA-256 checksummed) Handover Dossier** and **Customer On-Call Runbook** for live **Support**.

---

## Browser Workspace (`https://nominalx.vercel.app`)

Open **[https://nominalx.vercel.app](https://nominalx.vercel.app)** to try NominalX right in your browser with no backend, no sign-up, and no LLM guesswork. Dark mode is on by default with a 1-click Light toggle, and every screen has `?` tooltips explaining the controls in plain English:

- **First-Run Launchpad & Smart Routing:** First-time visitors (no saved customers in `My Customers`) start on a quick **First-Run Launchpad** that lays out all three gates, the governance rule (Hard Stops vs. time-boxed Risk Waivers vs. Lead FDE → Lead CSE handoff), and three ways to begin: **Set Up Your First Customer**, **Explore 4 Sample Customers**, or **Import `nominalx.yaml`**. Returning visitors who have already added a customer go straight back to their most recent launch, while **`Launchpad`** and **`+ New Customer`** stay handy in the top bar.

![NominalX First-Run Launchpad — three gate cards, plain governance rule, and entry actions](./docs/assets/web-launchpad.png)

- **60-Second B2B Customer Setup Wizard (Zero-LLM):** Works for any B2B technical product (Multi-tenant SaaS, Dedicated Cloud/VPC, Self-Hosted/On-Prem, APIs, Webhooks, Batch/File Imports, Event Streaming, Database/Warehouse Sync, or Installed Agents/SDKs). Answer five plain-language steps and NominalX builds a tailored list of Gate 1 Hard Stops, operational checks, Gate 2 fault tests, and Gate 3 incident drills. Every item explains **"Why we added this"** based on your answers, with toggles, Hard Stop locks, custom item adders, and a **Start from Blank Template** option.

![NominalX Universal B2B Customer Setup Wizard — Step 5 Launch Blueprint Review with Why We Added This rationales](./docs/assets/web-setup-wizard.png)

- **`My Customers` vs. `Sample Accounts` Switcher:** Keeps your real browser launches (`My Customers`, with `+ Add Customer`, `Edit`, `Copy`, and `Del`) separate from four pre-built enterprise sandboxes (`Sample Accounts`: Meridian FinTech, Kestrel Health, Vanguard Retail, Helios Logistics, clearly badged `SAMPLE`). **`Reset Scenario`** only affects `Sample Accounts` and never touches your saved customers.
- **Interactive Manual Gate Checking, Evidence Notes & CLI Graduation:** On any customer in `My Customers`, engineers can mark checks `Pending`, `Pass`, `Fail`, or `Waived` across Gates 1–3 right in the browser. The exact same `@nominalx/core` governance rules apply: **Hard Stops can never be waived**, and operational waivers require a named owner, `≤ 30d` expiry, concrete rollback plan, and a cap of 2 active waivers. Attach per-check **Evidence Notes** (PR links, staging timestamps, screenshot URLs) saved in `localStorage`, watch Readiness Score and Live Launch Deliverables update immediately, and move to automated staging probes whenever you're ready using the inline CLI command (`nominalx check <slug>.nominalx.yaml`).

![NominalX Interactive Manual Gate Checking — Pass/Fail/Waived controls, Hard Stop lock, Evidence Note, and CLI automation hook](./docs/assets/web-interactive-gates.png)

- **Portable Export & Import (`nominalx.yaml` + Workspace `.json`):** Export any customer as a CLI-compatible `<slug>.nominalx.yaml`, back up your whole `My Customers` workspace as `.json`, or import `.yaml`/`.json` files by upload or paste with clear schema validation errors.
- **21-Step Interactive Walkthrough & Contextual `?` Tooltips:** Click **Explore 4 Sample Customers** on the Launchpad or **`Tour`** in the top bar anytime for a guided walkthrough of the whole workflow. Hover or click any **`?`** icon anywhere in the app for short, operational explanations.

---

## Master Lifecycle & Sprint Governance (Deal Close → Gates 1–3 → Support & Renewal)

`Deal Close`, `Support`, and `Renewal & Expansion` bookend the three numbered readiness gates (`Gate 1`, `Gate 2`, `Gate 3`). Each phase runs like a **time-boxed engineering sprint** with **one accountable owner**, paired vendor and customer engineers, concrete integrations, clear boundaries, and an explicit Definition of Done.

| Phase | Goal | Single Accountable Owner | Vendor & Customer Engineers | Connected Integrations | Strict Scope Guardrails (In / Out / Hard Stops) | Reporting & Definition of Done |
|---|---|---|---|---|---|---|
| **Deal Close** *(Bookend · Before Launch Readiness)* | Turn signed technical promises into a schema-valid `nominalx.yaml`. | **Lead Solutions Engineer (SE / SA)** | **Vendor:** Sales Eng, SE/SA, Lead FDE (read-in)<br>**Customer:** Eng Lead, Security Eng | CRM Handoff (`nominalx.yaml`), Jira/Linear | **In:** SSO, residency, HMAC, RPS, P1, RTO targets.<br>**Out:** Commercial pricing, unverified verbal promises.<br>**Hard Stop:** Schema-valid `nominalx.yaml` v1.0 required before Gate 1. | Committed `nominalx.yaml` passing `NominalXConfigSchema` with named engineering owners. |
| **`Gate 1`: `Flight Check · Setup Check`**<br>*Sales-to-FDE Handoff (Sprint 1)* | Prove staging matches what Sales sold across parallel stations (`1 of 6`–`6 of 6` + custom stations). | **Lead Forward-Deployed Engineer (FDE)** | **Vendor:** Lead FDE, SE/SA, Sales Eng, Lead CSE, Support Eng, TAM<br>**Customer:** Platform/Infra, Security, Backend, On-Call SRE | Okta/Entra SSO, AWS/GCP Residency, HMAC Gateway, API Quota Edge, PagerDuty/Slack P1, Terraform/ArgoCD Rollback, Jira/Linear | **In:** Live HTTP/TLS/header/HMAC probes, Sold vs. Observed diffs.<br>**Out:** Waiving Hard Stops, 50k RPS laptop load tests, spreadsheet sign-offs.<br>**Hard Stops:** **`AUTH / SSO` (`1 of 6`), `RESIDENCY` (`2 of 6`), and any `hard_stop: true` custom check are Non-Waivable.** Operational stations allow max **2 active waivers ≤ 30d**. | `flight-check.json`, Live Launch Deliverables; **0 `NO-GO`** stations; all Hard Stops `NOMINAL`. |
| **`Gate 2`: `Static Fire · Fault Injection`**<br>*Integration & Cutover (Sprint 2)* | Break things safely across **7 realistic failure scenarios** (`1 of 7`–`7 of 7` + custom vectors), fix what breaks, and re-run until zero records are lost or corrupted (`0.0%`). | **Lead Forward-Deployed Engineer (FDE)** | **Vendor:** Lead FDE, TAM<br>**Customer:** Backend, Platform/Infra, Security Engineers | HMAC Webhook Gateway, Rate-Limit Gateway, Release Automation | **In:** Automated failure probes (fail-closed), live config diffs, before/after test history.<br>**Out:** Untested prod deploys, LLM-guessed grades, multi-hour soak tests.<br>**Hard Stop:** Any corruption `> 0.0%` locks Gate 2 in `NO-GO` (exit `1`). | `static-fire.json` with **`0.0%` corruption (`Grade A · NOMINAL`)**, all active scenarios passed, before/after delta log. |
| **`Gate 3`: `Crew Drill · Live Incident Drill`**<br>*Day-30 Enablement & Handover (Sprint 3)* | Rehearse a real 2 a.m. outage across **3 timed 90s Day-30 alarms** (`1 of 3`–`3 of 3`), then generate a tamper-evident (SHA-256 checksummed) Handover Dossier & Customer On-Call Runbook. | **Lead Customer Success Engineer (CSE)** *(Crew Drill)*<br>**Lead FDE** *(Handover Sign-Off)* | **Vendor:** Lead CSE, Lead FDE, Support Eng, TAM<br>**Customer:** On-Call SRE, Backend, Security, Customer Eng Lead | Rate-Limit Edge, Okta/Entra SSO, PagerDuty/Slack P1, Jira/Linear | **In:** Live 90s alarm config fixes, SHA-256 verified Handover Dossier, tailored Customer On-Call Runbook.<br>**Out:** Slide-deck trainings, multiple-choice quizzes, unsigned FDE roll-offs.<br>**Hard Stop:** Zero unstabilized Crew Drill alarms allowed prior to FDE roll-off. | `crew-drill.json` (all alarms stabilized with split times) + tamper-evident Handover Dossier (`.md`, `.json`, Slack) + Customer On-Call Runbook. |
| **Support** *(Bookend · Live Operations)* | Run production SLAs off verified Day-1 baselines and close every Operational Waiver before it expires. | **Assigned Lead Support Engineer** | **Vendor:** Support Engineers, TAM, CSE<br>**Customer:** On-Call SREs, Backend/Platform Engineers | PagerDuty/Slack P1, Jira/Linear, Rollback Automation | **In:** Customer On-Call Runbook triage, 1-command `nominalx check` drift checks, waiver closure.<br>**Out:** Re-discovering Sales promises during P1s, silent waiver extensions.<br>**Hard Stop:** Any expired waiver (`today > expires_at`) immediately flags `NO-GO`. | Active Waiver Aging Register closed to `0` active waivers via live `NOMINAL` re-probe. |
| **Renewal & Expansion** *(Bookend · Customer Growth)* | Ground renewals in real operational history and feed expansion workloads back into Deal Close → Gate 1. | **Technical Account Manager (TAM)** | **Vendor:** TAM, Lead CSE, Sales Engineer<br>**Customer:** Customer Engineering, Platform & Security Leads | CRM Handoff (`nominalx.yaml`), Jira/Linear | **In:** Quarterly JSON dossier diffs, zero-waiver discipline, new region/RPS seeding.<br>**Out:** Qualitative health scores without evidence, bypassing Gate 1 Hard Stops.<br>**Hard Stop:** New geographic regions require a fresh Gate 1 `RESIDENCY` pass. | Executive Brief (`exec`) + fresh `nominalx.yaml` for expansion scope. |

---

## Inside the Three Gates

### Gate 1: `Flight Check · Setup Check` — Sales-to-FDE Handoff (`1 of 6` → `6 of 6`)

| Sub-Stage | Station | Policy Class | Accountable Owner | Definition of Done |
|---|---|---|---|---|
| **1 of 6** | `AUTH / SSO` | **HARD STOP (Non-Waivable)** | Lead FDE | Live IdP protocol matches contract (supports OIDC discovery & HTTPS TLS cert TTL inspection), MFA enforced, cert TTL `≥ 30d`, unsigned assertions rejected. |
| **2 of 6** | `RESIDENCY` | **HARD STOP (Non-Waivable)** | Lead FDE | `100%` of `X-Served-Region`, storage buckets, and egress hops stay inside the contracted region allowlist. |
| **3 of 6** | `WEBHOOKS` | Operational Waiver Eligible | Lead FDE | Unsigned and tampered payloads rejected (`401`/`403`), valid HMAC accepted, dual-key `[v1, v2]` rotation ready. |
| **4 of 6** | `QUOTA / RATE` | Operational Waiver Eligible | Lead SE / SA | Provisioned RPS `≥` sold contract and `429` responses emit valid numeric `Retry-After` headers. |
| **5 of 6** | `ALERTING` | Operational Waiver Eligible | Lead CSE | Synthetic P1 probe (`X-NominalX-Probe: true`) acknowledged (`2xx`) within SLA on the active channel. |
| **6 of 6** | `ROLLBACK` | Operational Waiver Eligible | Lead FDE | Versioned artifact rollback dry-run passes within contracted max RTO with zero data loss. |

### Gate 2: `Static Fire · Fault Injection` — Integration & Cutover (`1 of 7` → `7 of 7`)

| Sub-Stage | Failure Scenario | Failure Mode Caught | Definition of Done (`0.0%` Corruption) |
|---|---|---|---|
| **1 of 7** | Duplicate webhook delivery | Double-writes / duplicate ledger mutations | Identical `event_id` replays mutate state once (`body.mutations` / `409` verified, fails closed). |
| **2 of 7** | Out-of-order events (`canceled` before `created`) | Zombie record resurrection | Monotonic version / terminal-state guard preserves `canceled` (`entity_state` / `409` verified, fails closed). |
| **3 of 7** | 429 rate-limit burst | Tight-loop retry storms & silent drops | Honors `Retry-After` with exponential backoff + jitter. |
| **4 of 7** | 30-second upstream timeout | Worker pool exhaustion & `502`/`504` cascade | Clean deadline abort + async retry/DLQ handoff (`202` / `dlq_routed` verified, fails closed). |
| **5 of 7** | Dual HMAC secret rotation | 100% drop during routine secret rotation | Accepts valid `v1` + `v2` signatures; rejects forged payloads. |
| **6 of 7** | Additive / unknown JSON fields | Strict-schema `400`/`422`/`500` crashes | Tolerant reader ignores unknown top-level & nested keys. |
| **7 of 7** | 5-minute clock skew | False drops on clock drift or replay exposure | Accepts valid `±5m` probes; rejects stale `-15m` replay (`401`). |

### Gate 3: `Crew Drill · Live Incident Drill` — Day-30 Enablement & Handover (`1 of 3` → `3 of 3`)

| Sub-Stage | Live Day-30 Alarm (`90s` Clock) | Accountable Owner | Real Config Fix Verified (Zero Quizzes) |
|---|---|---|---|
| **1 of 3** | Runaway ingestion storm spiking quota/spend | Lead CSE | Isolate offending `source_key`, apply per-tenant RPS cap + DLQ overflow, hold green SLA for 3 consecutive ticks. |
| **2 of 3** | SSO certificate expiring within 24 hours | Lead CSE | Promote staged next X.509 fingerprint in dual-cert grace mode; verify live SSO handshake returns `200 NOMINAL` (`TTL > 365d`). |
| **3 of 3** | P1 alerts routing to a dead/archived channel | Lead CSE | Rebind P1 route to verified active ops channel; confirm live synthetic `X-NominalX-Probe` ping returns `200 OK`. |

---

## Live Launch Deliverables (Auto-Generated from Your Gates)

One shared engine (`packages/core/src/reporting.ts` & `packages/core/src/dossier.ts`) generates four live launch documents straight from your Gate 1–3 results, active waivers, and Evidence Notes so engineers stop writing weekly status updates and handover docs by hand.

Each tab in the web app shows **Who reads it**, **When to send it**, a live status badge (**`Blocked by Hard Stop · Draft`**, **`Waivers Open · Draft`**, **`Checks Pending · Draft`**, or **`Ready to Send`**), and one-click **Copy** and **Download `.md`** buttons (matching the CLI's `.md`, `.json`, and Slack `mrkdwn` outputs):

| Deliverable | Who Reads It | When to Send It | CLI Equivalent |
|---|---|---|---|
| **Executive Brief** | VP Engineering, Customer Executives & Account Leadership | Weekly before go-live and at final Go / No-Go review | `nominalx report --type exec` |
| **Weekly Sprint Digest** | Lead FDE, Lead CSE, Solutions Engineers & Customer Engineers | Every sprint standup and Friday engineering sync | `nominalx report --type ops` |
| **Handover Dossier** | Lead FDE, Lead CSE, Support Engineers & Customer Eng Lead | At Gate 3 → live Support sign-off before FDE roll-off (SHA-256 checksummed + Waiver Register) | `nominalx dossier` + `nominalx report --type waivers` |
| **Customer On-Call Runbook** | Support Engineers & Customer On-Call SREs | Day 1 of production cutover and on-call shift onboarding | Included in `nominalx dossier` |

![NominalX Live Launch Deliverables Hub — Executive Brief, Weekly Sprint Digest, Handover Dossier, and Customer On-Call Runbook with Who Reads It, When to Send It, Live Status, and Copy/Download controls](./docs/assets/web-live-launch-deliverables.png)

---

## Real CLI Run & Sample Outputs (*Meridian FinTech*)

Everything below came from running the real `nominalx` CLI locally against `nominalx demo-target --port 4040 --preset meridian` with zero mocks and zero LLM calls. Full raw outputs live in [`docs/examples/meridian-fintech/`](./docs/examples/meridian-fintech/).

### 1. Gate 1: `Flight Check · Setup Check` — Failing Hard Stop Diff → Live Patch → `CONDITIONAL_GO`

![NominalX CLI Gate 1 Flight Check — failing RESIDENCY Hard Stop and WEBHOOKS patched live to CONDITIONAL_GO](./docs/assets/cli-gate1-flight-check.png)

### 2. Gate 2: `Static Fire · Fault Injection` — `37.1%` Grade `F` → Live Handler Patch → `0.0%` Grade `A` `NOMINAL`

![NominalX CLI Gate 2 Static Fire — 37.1% Grade F patched live to 0.0% Grade A NOMINAL](./docs/assets/cli-gate2-static-fire.png)

### 3. Executive Brief, Weekly Sprint Digest (Slack) & Handover Dossier

![NominalX CLI Executive Readiness Report, Slack Operational Digest, and SHA-256 Verified NOMINAL Dossier](./docs/assets/cli-reports-and-dossier.png)

### Sample Output Files

- **Full CLI Run Transcript:** [`docs/examples/meridian-fintech/cli-run-transcript.txt`](./docs/examples/meridian-fintech/cli-run-transcript.txt)
- **Executive Readiness Brief:** [`docs/examples/meridian-fintech/executive-readiness-brief.md`](./docs/examples/meridian-fintech/executive-readiness-brief.md)
- **Operational Sprint Digest (Slack Paste):** [`docs/examples/meridian-fintech/operational-sprint-digest-slack.txt`](./docs/examples/meridian-fintech/operational-sprint-digest-slack.txt)
- **Waiver Aging Register:** [`docs/examples/meridian-fintech/waiver-aging-register.md`](./docs/examples/meridian-fintech/waiver-aging-register.md)
- **Handover Dossier & Customer On-Call Runbook:** [`docs/examples/meridian-fintech/signed-nominal-dossier.md`](./docs/examples/meridian-fintech/signed-nominal-dossier.md)

<details>
<summary><strong>Preview: Executive Brief excerpt</strong> (<code>nominalx report --type exec --format md</code>)</summary>

```markdown
# Executive Readiness Report — Meridian FinTech

> **Master Verdict:** `CONDITIONAL_GO` | **Accountable Owner:** `Lead FDE + Lead CSE` | **Target Go-Live:** `2026-12-01`

## Executive Decision

CONDITIONAL GO — Proceed with Signed NOMINAL WITH WAIVERS Dossier; track 1 active Operational Waiver(s) to closure before 2026-12-15.

| Gate | Metric | Result |
|---|---|---|
| Gate 1: Flight Check · Setup Check | Station Verdict | `CONDITIONAL_GO` (5/6 NOMINAL, 1 WAIVED, 0 NO-GO) |
| Hard Stops (Non-Waivable) | AUTH / SSO & RESIDENCY | AUTH / SSO `NOMINAL` · RESIDENCY `NOMINAL` (Violations: 0) |
| Gate 2: Static Fire · Fault Injection | Resilience Grade & Corruption | Grade `A` · 0.0% (7/7) · Fire #1: 37.1% (Grade F) -> Fire #2: 0.0% (Grade A) |
| Gate 3: Crew Drill · Live Incident Drill | Day-30 Alarm Stabilization | 3/3 stabilized (0 overtime, total 59.6s) |
| Operational Waiver Exposure | Active Cap & Nearest Expiry | `1 / 2` · Nearest expiry: `2026-12-15` (24d left) |
```

</details>

<details>
<summary><strong>Preview: Weekly Sprint Digest (Slack paste)</strong> (<code>nominalx report --type ops --format slack</code>)</summary>

```text
*Operational Sprint & Blocker Digest — Meridian FinTech*
*Phase:* Gate 3: Crew Drill · Live Incident Drill · *Gate:* Handover Sprint: Signed NOMINAL Dossier & Day-1 Runbook · *Owner:* `Lead FDE + Lead CSE` · *Verdict:* `CONDITIONAL_GO`

*Gate 1 Non-Nominal Stations (1):*
> • 6 of 6 `ROLLBACK` [HOLD_WAIVED] (OPERATIONAL WAIVER) — Cut automated blue/green rollback RTO from 11m to <= 5m, or document a bounded Operational Waiver with verified manual failover.
*Digest:* `sha256:a9a8bab759d80329c2efebd6257f2dedbec695ee4a6bf069b1daccad7a78ccfe`
```

</details>

<details>
<summary><strong>Preview: Waiver Aging Register excerpt</strong> (<code>nominalx report --type waivers --format md</code>)</summary>

```markdown
# Active Waiver Aging Register — Meridian FinTech

> **Reference Date:** `2026-11-21` | **Active Cap Utilization:** `1 / 2` | **Max Window:** `<= 30d` | **Hard Stop Violations:** `0`

| Station | Owner | Ticket | Expires At | Days Remaining | Aging Band | Reason | Rollback Plan |
|---|---|---|---|---|---|---|---|
| `ROLLBACK` | `maya.chen@meridian.example` | `MER-4182` | `2026-12-15` | 24d | `HEALTHY` | Automated blue/green ArgoCD cutover ships Sprint 24; verified manual DNS failover active. | Run scripts/dns-failover.sh --cluster eu-central-v18 to revert traffic within 9 minutes. |
```

</details>

<details>
<summary><strong>Preview: Handover Dossier &amp; Customer On-Call Runbook excerpt</strong> (<code>nominalx dossier --format md</code>)</summary>

```markdown
# NominalX Signed Flight Readiness Dossier — Meridian FinTech

> **Verdict:** `NOMINAL WITH WAIVERS` | **Master Launch State:** `CONDITIONAL_GO` | **Verification Digest:** `sha256:7608b6c86a41274b10b204d1d6cd547934c5595b15251a951f216283f90ccfea`

## Stack-Tailored Day-1 Customer Runbook (Into Live Support)

- **Stack:** Cloud `aws` · IdP `okta-saml` · Alerting `pagerduty+slack` · Runtime `node-express`
- **Verified Baselines:** Auth `SAML2` · Regions `[eu-central-1, eu-west-1]` · Quota `50,000 RPS` · P1 `#eng-meridian-p1` · Max RTO `5m`

### 1. Support Day-1 Drift Detection & Contract Re-Verification
nominalx check ./nominalx.yaml
nominalx report --config ./nominalx.yaml --type waivers --format md

### 2. Zero-Downtime Dual-HMAC Key Rotation (node-express)
export NOMINALX_WEBHOOK_SECRET_NEXT="<new_staged_secret>"
nominalx fire --url http://127.0.0.1:4040/webhooks/events --config ./nominalx.yaml
```

</details>

---

## Offline CLI Quickstart (No External Services Needed)

Run the full workflow locally against the built-in buggy staging server (`meridian`, `kestrel`, `vanguard`, or `helios`). Passing `--as-of 2026-11-20` pins the sample clock so the bundled fixture waivers behave identically no matter what date you run the walkthrough.

```bash
pnpm install && pnpm build

# Terminal 1: Start a local staging server reproducing all 6 Gate 1 stations & 7 Gate 2 failure modes
pnpm nominalx demo-target --port 4040 --preset meridian

# Terminal 2: Gate 1 — Flight Check · Setup Check (fails on RESIDENCY Hard Stop & WEBHOOKS)
# Accepts either positional <file> or --config <file>
pnpm nominalx check examples/meridian-fintech/nominalx.yaml --as-of 2026-11-20 --out flight-check.json

# Patch staging residency & dual-HMAC webhook verification live, then re-check
pnpm nominalx demo-patch --port 4040 --fix residency,webhooks
pnpm nominalx check examples/meridian-fintech/nominalx.yaml --as-of 2026-11-20 --out flight-check.json

# Gate 2 — Static Fire · Fault Injection (37.1% Grade F -> live patch -> 0.0% Grade A)
pnpm nominalx fire --url http://127.0.0.1:4040/webhooks/events --config examples/meridian-fintech/nominalx.yaml --out static-fire.json
pnpm nominalx demo-patch --port 4040 --fix idempotency,ordering,dual-hmac
pnpm nominalx fire --url http://127.0.0.1:4040/webhooks/events --config examples/meridian-fintech/nominalx.yaml --out static-fire.json

# Live Launch Deliverables via CLI (md | json | slack)
pnpm nominalx report --config examples/meridian-fintech/nominalx.yaml --type exec --format md --flight-check flight-check.json --static-fire static-fire.json --as-of 2026-11-20
pnpm nominalx report --config examples/meridian-fintech/nominalx.yaml --type ops --format slack --flight-check flight-check.json --static-fire static-fire.json --as-of 2026-11-20
pnpm nominalx report --config examples/meridian-fintech/nominalx.yaml --type waivers --format md --flight-check flight-check.json --as-of 2026-11-20

# Handover Sprint — Tamper-Evident Handover Dossier & Customer On-Call Runbook
pnpm nominalx dossier --config examples/meridian-fintech/nominalx.yaml --flight-check flight-check.json --static-fire static-fire.json --as-of 2026-11-20 --format md --out nominalx-dossier-meridian.md
pnpm nominalx dossier --config examples/meridian-fintech/nominalx.yaml --flight-check flight-check.json --static-fire static-fire.json --as-of 2026-11-20 --format slack
```

### Run & Deploy the Browser Workspace

The live web app runs on **Vercel** at **[https://nominalx.vercel.app](https://nominalx.vercel.app)** and auto-deploys from `main`. Public forks can also turn on the included GitHub Pages workflow (`.github/workflows/pages.yml`) with zero backend infrastructure.

```bash
pnpm --filter @nominalx/web dev      # Local dev server (Dark default + 1-click Light toggle)
pnpm --filter @nominalx/web build    # Static bundle in packages/web/dist/
pnpm --filter @nominalx/web preview  # Preview production static bundle
```

Browser errors, traces, logs, and session replays stay off until `VITE_SENTRY_DSN` is set. Copy `packages/web/.env.example` to `packages/web/.env.local` for a local run. Leave the value empty to keep Sentry off. The local file is gitignored.

---

## Declarative YAML Extensibility (Zero Code Required)

You do **not** need to edit TypeScript to add custom Gate 1 Hard Stops, pass staging auth headers, turn off unused operational stations, add Gate 2 fault-injection tests, or define Gate 3 Day-30 drills. Everything lives in **`nominalx.yaml`** and works identically across the browser workspace, `@nominalx/core`, and the `nominalx` CLI.

- **Full Field Guide & Schema Reference:** [`docs/customization-guide.md`](./docs/customization-guide.md)
- **End-to-End Working Example:** [`examples/custom-payments-api/nominalx.yaml`](./examples/custom-payments-api/nominalx.yaml) (custom `PCI_TOKEN_VAULT` Hard Stop, `malformed_idempotency_key` Gate 2 scenario, and `webhook_dlq_backlog_spike` Gate 3 drill)
- **In-Browser Authoring:** Use the 5-step **Guided Setup Wizard** (`+ New Customer`) to generate a customer blueprint, or click **`Customize`** on any sample account for live 2-way synced `nominalx.yaml` editing and 1-click export.

### What You Can Declare in `nominalx.yaml`

| Extension Block | What It Controls | Governance & Parity |
|---|---|---|
| `environment.headers` | Custom HTTP auth/tenant headers (`env:VAR_NAME` expansion) sent on every Gate 1 and Gate 2 probe | Secrets stay in env vars, never committed to git. |
| `disabled_stations[]` & `custom_stations[]` | Disable unused operational Gate 1 checks (`WEBHOOKS`, `QUOTA_RATE`, `ALERTING`, `ROLLBACK`) and add custom HTTP/header/JSON probes (`PCI_TOKEN_VAULT`, `HIPAA_PHI_ENCRYPTION`, etc.) | Built-in Hard Stops (`AUTH / SSO`, `RESIDENCY`) cannot be disabled or waived; any custom station with `hard_stop: true` is equally **Non-Waivable**. |
| `chaos_overrides.disabled_vectors[]` & `custom_vectors[]` | Enable/disable built-in Gate 2 scenarios (min 1 active) and declare custom fault-injection payloads, expected HTTP status codes, and handler patch diffs | Graded deterministically into `static-fire.json`, before/after delta trails, and Handover Dossier (fail-closed verification). |
| `disabled_alarms[]` & `custom_alarms[]` | Enable/disable built-in Gate 3 alarms (min 1 active) and write custom timed Day-30 P1 drills with symptoms, log streams, and verification proof | Playable live in the 90s Gate 3 console and included in the Customer On-Call Runbook. |
| `sold_contract.*`, `environment.*`, `waivers[]` | Per-customer IdP, allowed regions, HMAC skew, RPS ceiling, P1 ACK SLA, rollback RTO, staging endpoints (`env:VAR_NAME` secrets), and bounded operational waivers (max 2 active, `≤ 30d`) | Enforced identically in manual browser checking and live CLI probes. |

```yaml
# Excerpt from examples/custom-payments-api/nominalx.yaml
custom_stations:
  - code: PCI_TOKEN_VAULT
    label: PCI / Secret Vault
    owner: tobias.keller@apexpayments.example
    hard_stop: true # Non-waivable Hard Stop enforced in schema + CLI + web app
    endpoint: /pci/vault/health
    method: GET
    expected_status: 200
    required_header:
      name: x-pci-vault-mode
      contains: HSM-FIPS-140-3
    required_json_field:
      path: tokenization.pan_isolation
      equals: true
    sold_promise: Cardholder PAN data isolated inside FIPS 140-3 HSM token vault

custom_vectors:
  - id: malformed_idempotency_key
    label: Malformed Idempotency Key
    description: Reject malformed Idempotency-Key payloads with HTTP 400.
    owner: alex.rivera@vendor.io
    method: POST
    expected_status: 400
    patch_id: idempotency-key-validator
    patch_label: Validate Strict UUIDv4 / ASCII Idempotency-Key Format
    patch_summary: Validate idempotency_key format before ledger write and return HTTP 400.
    patch_diff:
      - "- const key = req.body.idempotency_key;"
      - "+ const key = assertValidIdempotencyKey(req.body.idempotency_key);"
```

*(If you fork NominalX and need multi-step protocol clients such as gRPC or mTLS beyond HTTP/header/JSON assertions, extend `packages/cli/src/probes.ts` and `packages/cli/src/chaos.ts` directly.)*

---

## Monorepo Architecture

```text
nominalX/
├── docs/
│   ├── customer-journey.svg              # Deal Close -> Gates 1–3 (The In-Between Gap) -> Support & Renewal diagram
│   ├── customization-guide.md            # Declarative YAML extensibility guide (headers, stations, vectors, alarms)
│   ├── assets/
│   │   ├── web-launchpad.png             # First-Run Launchpad (Dark mode)
│   │   ├── web-setup-wizard.png          # 5-step Universal B2B Customer Setup Wizard (Step 5 Blueprint)
│   │   ├── web-interactive-gates.png     # My Customer interactive Gate 1 checks, Evidence Notes & CLI hook
│   │   ├── web-live-launch-deliverables.png # Live Launch Deliverables (Audience, Timing, Live Status, Copy/MD)
│   │   ├── cli-gate1-flight-check.png    # CLI Gate 1 Flight Check · Setup Check terminal capture
│   │   ├── cli-gate2-static-fire.png     # CLI Gate 2 Static Fire · Fault Injection terminal capture
│   │   └── cli-reports-and-dossier.png   # CLI Executive Brief, Slack Digest & SHA-256 Verified Dossier
│   └── examples/meridian-fintech/        # Real CLI transcript, Executive Brief, Slack Digest, Waiver Register & Dossier
├── examples/                             # Pre-built nominalx.yaml contract seeds
│   ├── meridian-fintech/                 # Payments · EU-Strict · Okta SAML · 50k RPS (default)
│   ├── kestrel-health/                   # HIPAA Healthcare · Entra OIDC · Strict Timeouts
│   ├── vanguard-retail/                  # Peak Commerce · FastAPI · 50k RPS Burst
│   ├── helios-logistics/                 # Global Supply Chain · Near-Launch · 1 Active Waiver
│   └── custom-payments-api/              # Declarative custom Hard Stop, custom vector & custom alarm example
├── packages/
│   ├── core/                             # @nominalx/core — Zero-LLM browser+Node deterministic engine & blueprint generator
│   ├── cli/                              # nominalx — Real HTTP/TLS/HMAC/failure-test CLI + demo-target
│   └── web/                              # @nominalx/web — Static browser workspace (Vercel + optional GitHub Pages)
├── .github/workflows/
│   ├── ci.yml                            # Typecheck, build, unit & E2E tests across all packages
│   └── pages.yml                         # Optional static deployment workflow for GitHub Pages forks
└── THESIS.md                             # Product thesis & architectural principles
```
