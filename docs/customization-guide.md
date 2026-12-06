# Customizing NominalX (`nominalx.yaml`)

You don't need to edit TypeScript to tailor NominalX to your product or customer stack. You can declare custom Gate 1 stations (including non-waivable Hard Stops), disable optional built-in checks, configure staging auth headers, add Gate 2 fault-injection probes, and write custom Gate 3 Day-30 drills right inside **`nominalx.yaml`**.

Every extension runs the same way in **`@nominalx/core`**, the **`nominalx` CLI**, and the **browser workspace**.

---

## 1. Gate 1: Custom Stations, Auth Headers & Disabled Optional Checks

### Staging Auth Headers (`environment.headers`)

Most real enterprise staging environments require auth headers. Declare them under `environment.headers` using `env:VAR_NAME` so secrets never end up in git:

```yaml
environment:
  base_url: "https://staging.customer.example"
  headers:
    Authorization: "env:STAGING_BEARER_TOKEN"
    X-Tenant-Id: "meridian-eu"
```

The CLI expands `env:*` references at runtime and sends those headers on every Gate 1 and Gate 2 probe.

### Disabling Optional Built-In Stations (`disabled_stations`)

If a customer does not use one of the four operational built-in stations (for example, a batch/SFTP integration with no webhooks), you can disable it explicitly:

```yaml
disabled_stations:
  - "WEBHOOKS"
```

- Allowed values: `WEBHOOKS`, `QUOTA_RATE`, `ALERTING`, `ROLLBACK`.
- Built-in Hard Stops (`AUTH_SSO` and `RESIDENCY`) **cannot** be disabled through `disabled_stations`. Schema validation rejects any attempt to bypass them.

### Custom Stations (`custom_stations`)

Add product-specific or compliance-specific HTTP checks alongside the built-in stations:

- Set `hard_stop: true` to make a custom station a **non-waivable Hard Stop**, enforced identically to `AUTH / SSO` and `RESIDENCY`. Any waiver targeting a `hard_stop: true` station is rejected by both `parseNominalXConfigYaml()` and `nominalx check` (`HARD_STOP_WAIVER_FORBIDDEN`, exit code `1`).
- Set `hard_stop: false` (default) for operational checks that can carry a bounded Operational Waiver (max 2 active per account, named owner, `<= 30` days, concrete rollback plan).

```yaml
custom_stations:
  - code: "PCI_TOKEN_VAULT"
    label: "PCI / Secret Vault"
    owner: "tobias.keller@apexpayments.example"
    hard_stop: true
    endpoint: "/pci/vault/health"
    method: "GET"
    expected_status: 200
    required_header:
      name: "x-pci-vault-mode"
      contains: "HSM-FIPS-140-3"
    required_json_field:
      path: "tokenization.pan_isolation"
      equals: true
    sold_promise: "Cardholder PAN data isolated inside FIPS 140-3 HSM token vault (Hard Stop · non-waivable)"
    initial_status: "NO_GO"
    failure_evidence: "GET /pci/vault/health returned x-pci-vault-mode=software-fallback & tokenization.pan_isolation=false"
    fix_summary: "Bind HSM-FIPS-140-3 vault cluster and enforce PAN tokenization isolation on staging ingress"
```

When `nominalx check` runs, it probes all active stations in parallel over HTTP, isolates per-station network or timeout failures (so one dead endpoint marks only that station `NO-GO` instead of aborting the whole run), checks `expected_status`, `required_header`, and `required_json_field`, and numbers active stations `1 of N` through `N of N`.

---

## 2. Gate 2: Fault-Injection Overrides & Custom Scenarios (`chaos_overrides`, `custom_vectors`)

Turn off built-in Gate 2 scenarios that do not apply to your product (at least 1 vector must stay active) and add custom HTTP fault probes. Enabled built-ins plus custom scenarios are numbered `1 of N` through `N of N` and rolled into overall corruption `%` and Resilience Grade (`A`–`F`).

Note on fail-closed verification: `duplicate_webhook`, `out_of_order`, and `upstream_timeout_30s` fail closed if a staging target returns `200 OK` without exposing verification telemetry (`body.mutations` / `x-nominalx-mutations` or HTTP `409` on duplicates; `body.entity_state` / `x-nominalx-entity-state` or HTTP `409` on stale events; HTTP `202` or `dlq_routed` / `aborted_at_deadline` on simulated stalls). That prevents a dumb `200 OK` handler from earning a false Grade `A`.

```yaml
chaos_overrides:
  disabled_vectors: []

custom_vectors:
  - id: "malformed_idempotency_key"
    label: "Malformed Idempotency Key"
    description: "Reject malformed or overly long Idempotency-Key payloads with HTTP 400 instead of 500 or double-charging."
    owner: "alex.rivera@vendor.io"
    endpoint_override: "/webhooks/events"
    method: "POST"
    payload:
      event_id: "evt_bad_idem_probe"
      idempotency_key: "!!!invalid key with spaces & 256+ chars!!!"
      type: "payment.capture"
      amount_cents: 19900
    expected_status: 400
    weight: 100
    patch_id: "idempotency-key-validator"
    patch_label: "Validate Strict UUIDv4 / ASCII Idempotency-Key Format"
    patch_summary: "Validate idempotency_key against ^[A-Za-z0-9_-]{8,64}$ before ledger write and return HTTP 400 on malformed keys."
    patch_diff:
      - "- const key = req.body.idempotency_key;"
      - "+ const key = assertValidIdempotencyKey(req.body.idempotency_key); // returns 400 on malformed"
```

---

## 3. Gate 3: Custom Day-30 Incident Drills (`disabled_alarms`, `custom_alarms`)

Turn off built-in alarms (at least 1 must remain active) or author custom timed P1 drills. Custom alarms work immediately in the browser workspace's Crew Drill console and show up in the Handover Dossier and Customer On-Call Runbook.

```yaml
disabled_alarms: []

custom_alarms:
  - id: "webhook_dlq_backlog_spike"
    title: "Webhook DLQ Backlog Spike"
    owner: "priya.nair@vendor.io"
    timer_seconds: 90
    metric_label: "DLQ Backlog Depth"
    trigger_symptom: "ALERT P1: Payment webhook DLQ depth spiked to 480 messages (> 25 SLA floor) after downstream timeout wave."
    log_lines:
      - "DLQ_CONSUMER_PAUSED queue=payments-webhooks-dlq depth=480 oldest_age_sec=412"
      - "ROOT_CAUSE: poisoned batch partition #3 blocking consumer worker pool"
    remediation_label: "Quarantine Poison Batch & Enable Parallel DLQ Drain"
    remediation_detail: "Move malformed partition #3 messages to quarantine bucket and enable 4x bounded DLQ replay workers."
    verification_proof: "200 OK · DLQ backlog drained from 480 -> 4 msgs (< 25 SLA) · 3/3 consecutive green ticks verified"
```

---

## 4. Working Sample Fixture & In-Browser Editor

- **Working CLI Fixture:** [`examples/custom-payments-api/nominalx.yaml`](../examples/custom-payments-api/nominalx.yaml)
- **Browser Workspace:** Click **Customize** in the top bar to add or remove Gate 1 stations, toggle or add Gate 2 failure scenarios, toggle or add Gate 3 alarms, or edit the live 2-way synced `nominalx.yaml` directly (including **Load Custom Payments Example** and **Download nominalx.yaml**).
- **CLI Commands:**

```bash
nominalx check examples/custom-payments-api/nominalx.yaml --as-of 2026-11-20
nominalx fire --url http://127.0.0.1:4040/webhooks/events --config examples/custom-payments-api/nominalx.yaml
nominalx report --config examples/custom-payments-api/nominalx.yaml --type exec --format md --as-of 2026-11-20
nominalx dossier --config examples/custom-payments-api/nominalx.yaml --format md --as-of 2026-11-20
```
