import tls from "node:tls";
import {
  evaluateFlightCheck,
  hmacSha256Hex,
  type CustomStationConfig,
  type FlightCheckResult,
  type NominalXConfig,
  type ObservedAlertingTelemetry,
  type ObservedAuthTelemetry,
  type ObservedCustomStationTelemetry,
  type ObservedEnvironmentTelemetry,
  type ObservedQuotaTelemetry,
  type ObservedResidencyTelemetry,
  type ObservedRollbackTelemetry,
  type ObservedWebhooksTelemetry,
} from "@nominalx/core";
import { resolveEnvironmentHeaders, resolveWebhookSecrets } from "./config.js";

export interface HttpProbeResponse {
  status: number;
  latencyMs: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  rawText: string;
  networkError?: string;
}

async function fetchJsonProbe(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  extraHeaders: Record<string, string> = {},
): Promise<HttpProbeResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const mergedHeaders = {
      ...extraHeaders,
      ...(init.headers as Record<string, string> | undefined),
    };
    const res = await fetch(url, {
      ...init,
      headers: mergedHeaders,
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Date.now() - started);
    const rawText = await res.text();
    const headers: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    let body: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      body = { raw: rawText };
    }
    return { status: res.status, latencyMs, headers, body, rawText };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - started);
    const message =
      err instanceof Error ? err.message : "Network or timeout error";
    return {
      status: 0,
      latencyMs,
      headers: {},
      body: { error: message },
      rawText: "",
      networkError: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function inspectHttpsCertTtlDays(
  baseUrl: string,
  timeoutMs: number,
): Promise<number | null> {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const port = parsed.port ? Number(parsed.port) : 443;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: number | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const socket = tls.connect(
      {
        host: parsed.hostname,
        port,
        servername: parsed.hostname,
        rejectUnauthorized: false,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          if (cert && cert.valid_to) {
            const expiryMs = Date.parse(cert.valid_to);
            if (!Number.isNaN(expiryMs)) {
              const days = Math.floor((expiryMs - Date.now()) / (24 * 60 * 60 * 1000));
              socket.end();
              finish(days);
              return;
            }
          }
        } catch {
          // Ignore TLS cert inspection failure
        }
        socket.end();
        finish(null);
      },
    );

    socket.setTimeout(Math.min(timeoutMs, 3000), () => {
      socket.destroy();
      finish(null);
    });
    socket.on("error", () => {
      socket.destroy();
      finish(null);
    });
  });
}

export function signWebhookPayload(
  secret: string,
  timestampSec: number,
  rawBody: string,
  keyId: string = "v1",
): { signatureHeader: string; timestampHeader: string; keyIdHeader: string } {
  const digest = hmacSha256Hex(secret, `${timestampSec}.${rawBody}`);
  return {
    signatureHeader: `${keyId}=${digest}`,
    timestampHeader: String(timestampSec),
    keyIdHeader: keyId,
  };
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export function getNestedJsonField(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const parts = path.split(".").filter(Boolean);
  let cursor: unknown = obj;
  for (const part of parts) {
    if (cursor === null || typeof cursor !== "object" || Array.isArray(cursor)) {
      return undefined;
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

async function probeCustomStation(
  baseUrl: string,
  accountId: string,
  custom: CustomStationConfig,
  timeoutMs: number,
  envHeaders: Record<string, string>,
): Promise<ObservedCustomStationTelemetry> {
  const expectedStatus = custom.expected_status ?? 200;
  const init: RequestInit = {
    method: custom.method,
    headers: {
      accept: "application/json",
      "x-nominalx-probe": "true",
      "x-nominalx-station": custom.code,
      ...(custom.method === "POST" ? { "content-type": "application/json" } : {}),
    },
    ...(custom.method === "POST"
      ? {
          body: JSON.stringify({
            probe: true,
            station: custom.code,
            account_id: accountId,
          }),
        }
      : {}),
  };

  const res = await fetchJsonProbe(
    joinUrl(baseUrl, custom.endpoint),
    init,
    timeoutMs,
    envHeaders,
  );

  const highlights: string[] = [];
  if (res.networkError) {
    highlights.push(
      `${custom.hard_stop ? "HARD STOP: " : ""}NETWORK_ERROR on ${custom.method} ${custom.endpoint}: ${res.networkError}`,
    );
  }
  const statusMatched = !res.networkError && res.status === expectedStatus;
  if (!res.networkError && !statusMatched) {
    highlights.push(
      `${custom.hard_stop ? "HARD STOP: " : ""}${custom.method} ${custom.endpoint} returned HTTP ${res.status} (expected ${expectedStatus})`,
    );
  }

  let headerMatched = true;
  let observedHeaderValue: string | null = null;
  if (custom.required_header) {
    const headerKey = custom.required_header.name.toLowerCase();
    observedHeaderValue = res.headers[headerKey] ?? null;
    headerMatched =
      !res.networkError &&
      observedHeaderValue !== null &&
      observedHeaderValue.includes(custom.required_header.contains);
    if (!res.networkError && !headerMatched) {
      highlights.push(
        `${custom.hard_stop ? "HARD STOP: " : ""}Header ${custom.required_header.name}="${observedHeaderValue ?? "missing"}" does not contain "${custom.required_header.contains}"`,
      );
    }
  }

  let jsonFieldMatched = true;
  let observedJsonValue: unknown = undefined;
  if (custom.required_json_field) {
    observedJsonValue = getNestedJsonField(
      res.body,
      custom.required_json_field.path,
    );
    jsonFieldMatched =
      !res.networkError && observedJsonValue === custom.required_json_field.equals;
    if (!res.networkError && !jsonFieldMatched) {
      highlights.push(
        `${custom.hard_stop ? "HARD STOP: " : ""}JSON field ${custom.required_json_field.path}=${observedJsonValue === undefined ? "missing" : JSON.stringify(observedJsonValue)} (expected ${JSON.stringify(custom.required_json_field.equals)})`,
      );
    }
  }

  if (highlights.length === 0) {
    const okParts = [`${custom.method} ${custom.endpoint} -> HTTP ${res.status}`];
    if (custom.required_header) {
      okParts.push(`${custom.required_header.name}=${observedHeaderValue}`);
    }
    if (custom.required_json_field) {
      okParts.push(
        `${custom.required_json_field.path}=${JSON.stringify(observedJsonValue)}`,
      );
    }
    highlights.push(okParts.join(" · "));
  }

  return {
    code: custom.code,
    httpStatus: res.status,
    headerMatched,
    observedHeaderValue,
    jsonFieldMatched,
    observedJsonValue,
    evidence: {
      method: custom.method,
      endpoint: custom.endpoint,
      httpStatus: res.status,
      latencyMs: res.latencyMs,
      headers: res.headers,
      payload: res.body,
      highlightLines: highlights,
    },
  };
}

export interface RunLiveFlightCheckOptions {
  referenceDate?: string;
  evaluatedAt?: string;
  timeoutMs?: number;
}

function buildSkippedEvidence(
  method: "GET" | "POST",
  endpoint: string,
): {
  method: "GET" | "POST";
  endpoint: string;
  httpStatus: number;
  latencyMs: number;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
  highlightLines: string[];
} {
  return {
    method,
    endpoint,
    httpStatus: 0,
    latencyMs: 0,
    headers: {},
    payload: { skipped: true },
    highlightLines: ["Station disabled in nominalx.yaml (disabled_stations)"],
  };
}

export async function probeEnvironmentTelemetry(
  config: NominalXConfig,
  timeoutMs: number = 5000,
): Promise<ObservedEnvironmentTelemetry> {
  const baseUrl = config.environment.base_url;
  const ep = config.environment.endpoints;
  const envHeaders = resolveEnvironmentHeaders(config);
  const disabledBuiltIns = new Set(
    (config.disabled_stations ?? []).map((code) => code.trim().toUpperCase()),
  );
  const secrets = disabledBuiltIns.has("WEBHOOKS")
    ? { current: "", next: "" }
    : resolveWebhookSecrets(config);

  const probeAuth = async (): Promise<ObservedAuthTelemetry> => {
    const authRes = await fetchJsonProbe(
      joinUrl(baseUrl, ep.auth_metadata),
      { method: "GET", headers: { accept: "application/json" } },
      timeoutMs,
      envHeaders,
    );
    const looksLikeOidcDiscovery =
      typeof authRes.body.issuer === "string" &&
      (typeof authRes.body.jwks_uri === "string" ||
        typeof authRes.body.authorization_endpoint === "string");
    const observedProtocol = String(
      authRes.body.protocol ??
        authRes.headers["x-auth-protocol"] ??
        (looksLikeOidcDiscovery ? "oidc" : "unknown"),
    );
    const mfaEnforced = Boolean(authRes.body.mfa_enforced ?? false);
    let certTtlDays =
      authRes.body.cert_ttl_days !== undefined && authRes.body.cert_ttl_days !== null
        ? Number(authRes.body.cert_ttl_days)
        : 0;
    if (
      !authRes.networkError &&
      authRes.body.cert_ttl_days === undefined &&
      baseUrl.startsWith("https://")
    ) {
      const tlsDays = await inspectHttpsCertTtlDays(baseUrl, timeoutMs);
      if (tlsDays !== null) {
        certTtlDays = tlsDays;
      }
    }
    const rejectsUnsignedAssertions = Boolean(
      authRes.body.reject_unsigned_assertions ?? false,
    );
    const authHighlights: string[] = [];
    if (authRes.networkError) {
      authHighlights.push(
        `HARD STOP: NETWORK_ERROR on GET ${ep.auth_metadata}: ${authRes.networkError}`,
      );
    } else {
      if (observedProtocol.toLowerCase() !== config.sold_contract.auth.protocol) {
        authHighlights.push(
          `Observed protocol "${observedProtocol}" != sold "${config.sold_contract.auth.protocol}"`,
        );
      }
      if (certTtlDays < config.sold_contract.auth.min_cert_ttl_days) {
        authHighlights.push(
          `HARD STOP: cert_ttl_days=${certTtlDays}d below contract minimum ${config.sold_contract.auth.min_cert_ttl_days}d`,
        );
      }
      if (config.sold_contract.auth.mfa_required && !mfaEnforced) {
        authHighlights.push("HARD STOP: MFA not enforced by IdP");
      }
      if (authHighlights.length === 0) {
        authHighlights.push(
          `protocol=${observedProtocol} · mfa=${mfaEnforced} · cert_ttl_days=${certTtlDays}`,
        );
      }
    }
    return {
      observedProtocol,
      mfaEnforced,
      certTtlDays,
      rejectsUnsignedAssertions,
      idpIssuer:
        typeof authRes.body.idp_issuer === "string"
          ? authRes.body.idp_issuer
          : typeof authRes.body.issuer === "string"
            ? authRes.body.issuer
            : undefined,
      certFingerprint:
        typeof authRes.body.cert_fingerprint === "string"
          ? authRes.body.cert_fingerprint
          : undefined,
      evidence: {
        method: "GET",
        endpoint: ep.auth_metadata,
        httpStatus: authRes.status,
        latencyMs: authRes.latencyMs,
        headers: authRes.headers,
        payload: authRes.body,
        highlightLines: authHighlights,
      },
    };
  };

  const probeResidency = async (): Promise<ObservedResidencyTelemetry> => {
    const resRes = await fetchJsonProbe(
      joinUrl(baseUrl, ep.residency_probe),
      { method: "GET", headers: { accept: "application/json" } },
      timeoutMs,
      envHeaders,
    );
    const observedRegion = String(
      resRes.headers["x-served-region"] ?? resRes.body.region ?? "unknown",
    );
    const storageRegions = Array.isArray(resRes.body.storage_regions)
      ? resRes.body.storage_regions.map(String)
      : [observedRegion];
    const egressRegions = Array.isArray(resRes.body.egress_regions)
      ? resRes.body.egress_regions.map(String)
      : [observedRegion];
    const dnsTarget = String(resRes.body.dns_target ?? new URL(baseUrl).hostname);
    const allowedRegions = new Set(
      config.sold_contract.residency.allowed_regions.map((r) => r.toLowerCase()),
    );
    const resHighlights: string[] = [];
    if (resRes.networkError) {
      resHighlights.push(
        `HARD STOP: NETWORK_ERROR on GET ${ep.residency_probe}: ${resRes.networkError}`,
      );
    } else {
      if (!allowedRegions.has(observedRegion.toLowerCase())) {
        resHighlights.push(
          `HARD STOP: X-Served-Region "${observedRegion}" outside allowed [${config.sold_contract.residency.allowed_regions.join(", ")}]`,
        );
      }
      const leakedStorage = storageRegions.filter(
        (r) => !allowedRegions.has(r.toLowerCase()),
      );
      if (leakedStorage.length > 0) {
        resHighlights.push(
          `HARD STOP: Storage regions leaked outside allowlist: [${leakedStorage.join(", ")}]`,
        );
      }
      if (resHighlights.length === 0) {
        resHighlights.push(
          `X-Served-Region: ${observedRegion} · storage [${storageRegions.join(", ")}]`,
        );
      }
    }
    return {
      observedRegion,
      storageRegions,
      egressRegions,
      dnsTarget,
      evidence: {
        method: "GET",
        endpoint: ep.residency_probe,
        httpStatus: resRes.status,
        latencyMs: resRes.latencyMs,
        headers: resRes.headers,
        payload: resRes.body,
        highlightLines: resHighlights,
      },
    };
  };

  const probeWebhooks = async (): Promise<ObservedWebhooksTelemetry> => {
    if (disabledBuiltIns.has("WEBHOOKS")) {
      return {
        rejectsUnsigned: true,
        rejectsTampered: true,
        acceptsValidHmac: true,
        dualSecretRotationReady: true,
        activeKeyIds: [],
        evidence: buildSkippedEvidence("POST", ep.webhook_ingress),
      };
    }
    const webhookUrl = joinUrl(baseUrl, ep.webhook_ingress);
    const probePayload = JSON.stringify({
      event_id: `evt_gate1_probe_${Date.now()}`,
      type: "nominalx.flight_check.probe",
      entity_id: "ent_flight_check",
      version: 1,
      data: { probe: true },
    });
    const nowSec = Math.floor(Date.now() / 1000);
    const validCurrentSig = signWebhookPayload(
      secrets.current,
      nowSec,
      probePayload,
      "v1",
    );
    const validNextSig = signWebhookPayload(
      secrets.next,
      nowSec,
      probePayload,
      "v2",
    );

    const [unsignedRes, tamperedRes, currentRes, nextRes] = await Promise.all([
      fetchJsonProbe(
        webhookUrl,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-nominalx-probe": "gate1-unsigned",
          },
          body: probePayload,
        },
        timeoutMs,
        envHeaders,
      ),
      fetchJsonProbe(
        webhookUrl,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-nominalx-probe": "gate1-tampered",
            "x-nominalx-signature":
              "v1=deadbeef00000000000000000000000000000000000000000000000000000000",
            "x-nominalx-timestamp": String(nowSec),
            "x-nominalx-key-id": "v1",
          },
          body: probePayload,
        },
        timeoutMs,
        envHeaders,
      ),
      fetchJsonProbe(
        webhookUrl,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-nominalx-probe": "gate1-valid-v1",
            "x-nominalx-signature": validCurrentSig.signatureHeader,
            "x-nominalx-timestamp": validCurrentSig.timestampHeader,
            "x-nominalx-key-id": validCurrentSig.keyIdHeader,
          },
          body: probePayload,
        },
        timeoutMs,
        envHeaders,
      ),
      fetchJsonProbe(
        webhookUrl,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-nominalx-probe": "gate1-valid-v2",
            "x-nominalx-signature": validNextSig.signatureHeader,
            "x-nominalx-timestamp": validNextSig.timestampHeader,
            "x-nominalx-key-id": validNextSig.keyIdHeader,
          },
          body: probePayload,
        },
        timeoutMs,
        envHeaders,
      ),
    ]);

    const rejectsUnsigned =
      unsignedRes.status === 401 || unsignedRes.status === 403;
    const rejectsTampered =
      tamperedRes.status === 401 || tamperedRes.status === 403;
    const acceptsValidHmac =
      currentRes.status >= 200 && currentRes.status < 300;
    const dualSecretRotationReady =
      acceptsValidHmac && nextRes.status >= 200 && nextRes.status < 300;

    const activeKeyIds: string[] = [];
    if (acceptsValidHmac) activeKeyIds.push("v1");
    if (nextRes.status >= 200 && nextRes.status < 300) activeKeyIds.push("v2");

    const whHighlights: string[] = [];
    if (currentRes.networkError) {
      whHighlights.push(
        `NETWORK_ERROR on POST ${ep.webhook_ingress}: ${currentRes.networkError}`,
      );
    } else {
      if (!rejectsUnsigned) {
        whHighlights.push(
          `Unsigned POST ${ep.webhook_ingress} returned ${unsignedRes.status} (expected 401/403)`,
        );
      }
      if (!rejectsTampered) {
        whHighlights.push(
          `Tampered HMAC POST ${ep.webhook_ingress} returned ${tamperedRes.status} (expected 401/403)`,
        );
      }
      if (
        config.sold_contract.webhooks.dual_secret_rotation &&
        !dualSecretRotationReady
      ) {
        whHighlights.push(
          `Staged next HMAC key (v2) returned ${nextRes.status} (expected 2xx for dual-secret rotation)`,
        );
      }
      if (whHighlights.length === 0) {
        whHighlights.push(
          `Unsigned=${unsignedRes.status} · Tampered=${tamperedRes.status} · v1=${currentRes.status} · v2=${nextRes.status}`,
        );
      }
    }

    return {
      rejectsUnsigned,
      rejectsTampered,
      acceptsValidHmac,
      dualSecretRotationReady,
      activeKeyIds,
      evidence: {
        method: "POST",
        endpoint: ep.webhook_ingress,
        httpStatus: currentRes.status,
        latencyMs: currentRes.latencyMs,
        headers: currentRes.headers,
        payload: {
          unsigned_probe_status: unsignedRes.status,
          tampered_probe_status: tamperedRes.status,
          current_key_status: currentRes.status,
          next_key_status: nextRes.status,
          active_key_ids: activeKeyIds,
          ...(currentRes.networkError ? { error: currentRes.networkError } : {}),
        },
        highlightLines: whHighlights,
      },
    };
  };

  const probeQuota = async (): Promise<ObservedQuotaTelemetry> => {
    if (disabledBuiltIns.has("QUOTA_RATE")) {
      return {
        provisionedRps: config.sold_contract.quota.guaranteed_rps,
        returnsRetryAfterHeader: true,
        sampleRetryAfterSeconds: 2,
        burstDropRatePct: 0,
        evidence: buildSkippedEvidence("GET", ep.quota_status),
      };
    }
    const quotaRes = await fetchJsonProbe(
      joinUrl(baseUrl, ep.quota_status),
      { method: "GET", headers: { accept: "application/json" } },
      timeoutMs,
      envHeaders,
    );
    const provisionedRps = Number(
      quotaRes.body.provisioned_rps ??
        quotaRes.headers["x-ratelimit-limit"] ??
        0,
    );
    const retryAfterRaw =
      quotaRes.headers["retry-after"] ??
      (quotaRes.body.sample_retry_after_seconds !== undefined &&
      quotaRes.body.sample_retry_after_seconds !== null
        ? String(quotaRes.body.sample_retry_after_seconds)
        : undefined);
    const returnsRetryAfterHeader =
      !quotaRes.networkError &&
      (Boolean(quotaRes.body.returns_retry_after) ||
        (retryAfterRaw !== undefined && Number(retryAfterRaw) > 0));
    const sampleRetryAfterSeconds =
      retryAfterRaw !== undefined && !Number.isNaN(Number(retryAfterRaw))
        ? Number(retryAfterRaw)
        : null;
    const burstDropRatePct = Number(quotaRes.body.burst_drop_rate_pct ?? 0);
    const quotaHighlights: string[] = [];
    if (quotaRes.networkError) {
      quotaHighlights.push(
        `NETWORK_ERROR on GET ${ep.quota_status}: ${quotaRes.networkError}`,
      );
    } else {
      if (provisionedRps < config.sold_contract.quota.guaranteed_rps) {
        quotaHighlights.push(
          `Provisioned ${provisionedRps} RPS < sold ${config.sold_contract.quota.guaranteed_rps} RPS`,
        );
      }
      if (
        config.sold_contract.quota.require_retry_after_header &&
        !returnsRetryAfterHeader
      ) {
        quotaHighlights.push("Missing numeric Retry-After header on 429 throttle");
      }
      if (quotaHighlights.length === 0) {
        quotaHighlights.push(
          `provisioned_rps=${provisionedRps} · Retry-After=${sampleRetryAfterSeconds ?? "ok"}s`,
        );
      }
    }
    return {
      provisionedRps,
      returnsRetryAfterHeader,
      sampleRetryAfterSeconds,
      burstDropRatePct,
      evidence: {
        method: "GET",
        endpoint: ep.quota_status,
        httpStatus: quotaRes.status,
        latencyMs: quotaRes.latencyMs,
        headers: quotaRes.headers,
        payload: quotaRes.body,
        highlightLines: quotaHighlights,
      },
    };
  };

  const probeAlerting = async (): Promise<ObservedAlertingTelemetry> => {
    if (disabledBuiltIns.has("ALERTING")) {
      return {
        channelActive: true,
        channelName: config.sold_contract.alerting.p1_channel,
        ackLatencyMs: 0,
        providerStatus: "SKIPPED",
        evidence: buildSkippedEvidence("POST", ep.alert_sink),
      };
    }
    const alertRes = await fetchJsonProbe(
      joinUrl(baseUrl, ep.alert_sink),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-nominalx-probe": "true",
        },
        body: JSON.stringify({
          probe: true,
          severity: "P1",
          account_id: config.account.id,
          expected_channel: config.sold_contract.alerting.p1_channel,
        }),
      },
      timeoutMs,
      envHeaders,
    );
    const channelActive =
      !alertRes.networkError &&
      alertRes.status >= 200 &&
      alertRes.status < 300 &&
      Boolean(alertRes.body.channel_active ?? true);
    const channelName = String(
      alertRes.body.channel_name ?? config.sold_contract.alerting.p1_channel,
    );
    const ackLatencyMs = Number(
      alertRes.body.ack_latency_ms ?? alertRes.latencyMs,
    );
    const providerStatus = String(
      alertRes.networkError ??
        alertRes.body.provider_status ??
        alertRes.body.error ??
        `${alertRes.status} ${channelActive ? "OK" : "FAILED"}`,
    );
    const alertHighlights: string[] = [];
    if (alertRes.networkError) {
      alertHighlights.push(
        `NETWORK_ERROR on POST ${ep.alert_sink}: ${alertRes.networkError}`,
      );
    } else if (!channelActive) {
      alertHighlights.push(
        `POST ${ep.alert_sink} returned ${alertRes.status}: ${providerStatus}`,
      );
    } else if (ackLatencyMs > config.sold_contract.alerting.max_ack_ms) {
      alertHighlights.push(
        `ACK latency ${ackLatencyMs}ms exceeds contract max ${config.sold_contract.alerting.max_ack_ms}ms`,
      );
    } else {
      alertHighlights.push(
        `Synthetic P1 ACK ${ackLatencyMs}ms on ${channelName}`,
      );
    }
    return {
      channelActive,
      channelName,
      ackLatencyMs,
      providerStatus,
      evidence: {
        method: "POST",
        endpoint: ep.alert_sink,
        httpStatus: alertRes.status,
        latencyMs: alertRes.latencyMs,
        headers: alertRes.headers,
        payload: alertRes.body,
        highlightLines: alertHighlights,
      },
    };
  };

  const probeRollback = async (): Promise<ObservedRollbackTelemetry> => {
    if (disabledBuiltIns.has("ROLLBACK")) {
      return {
        dryRunPassed: true,
        observedRtoMinutes: 0,
        artifactVersion: "skipped",
        dataLossDetected: false,
        evidence: buildSkippedEvidence("POST", ep.rollback_check),
      };
    }
    const rollbackRes = await fetchJsonProbe(
      joinUrl(baseUrl, ep.rollback_check),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-nominalx-probe": "true",
        },
        body: JSON.stringify({ dry_run: true, account_id: config.account.id }),
      },
      timeoutMs,
      envHeaders,
    );
    const dryRunPassed =
      !rollbackRes.networkError &&
      rollbackRes.status >= 200 &&
      rollbackRes.status < 300 &&
      Boolean(rollbackRes.body.dry_run_passed ?? false);
    const observedRtoMinutes = Number(
      rollbackRes.body.observed_rto_minutes ?? 999,
    );
    const artifactVersion = String(
      rollbackRes.body.artifact_version ?? "unknown",
    );
    const dataLossDetected = Boolean(rollbackRes.body.data_loss_detected ?? false);
    const rollbackHighlights: string[] = [];
    if (rollbackRes.networkError) {
      rollbackHighlights.push(
        `NETWORK_ERROR on POST ${ep.rollback_check}: ${rollbackRes.networkError}`,
      );
    } else if (
      !dryRunPassed ||
      observedRtoMinutes > config.sold_contract.rollback.max_rto_minutes
    ) {
      rollbackHighlights.push(
        `dry_run_passed=${dryRunPassed} · observed_rto_minutes=${observedRtoMinutes}m (max ${config.sold_contract.rollback.max_rto_minutes}m)`,
      );
    } else {
      rollbackHighlights.push(
        `Dry-run rollback passed in ${observedRtoMinutes}m (artifact ${artifactVersion})`,
      );
    }
    return {
      dryRunPassed,
      observedRtoMinutes,
      artifactVersion,
      dataLossDetected,
      evidence: {
        method: "POST",
        endpoint: ep.rollback_check,
        httpStatus: rollbackRes.status,
        latencyMs: rollbackRes.latencyMs,
        headers: rollbackRes.headers,
        payload: rollbackRes.body,
        highlightLines: rollbackHighlights,
      },
    };
  };

  // Run all active Gate 1 stations (built-in + custom) in parallel with per-station fault isolation
  const [auth, residency, webhooks, quota, alerting, rollback, customEntries] =
    await Promise.all([
      probeAuth(),
      probeResidency(),
      probeWebhooks(),
      probeQuota(),
      probeAlerting(),
      probeRollback(),
      Promise.all(
        (config.custom_stations ?? []).map(async (custom) => [
          custom.code,
          await probeCustomStation(
            baseUrl,
            config.account.id,
            custom,
            timeoutMs,
            envHeaders,
          ),
        ] as const),
      ),
    ]);

  const customStationsObs: Record<string, ObservedCustomStationTelemetry> = {};
  for (const [code, obs] of customEntries) {
    customStationsObs[code] = obs;
  }

  return {
    auth,
    residency,
    webhooks,
    quota,
    alerting,
    rollback,
    customStations:
      Object.keys(customStationsObs).length > 0 ? customStationsObs : undefined,
  };
}

export async function runLiveFlightCheck(
  config: NominalXConfig,
  options: RunLiveFlightCheckOptions = {},
): Promise<FlightCheckResult> {
  const observed = await probeEnvironmentTelemetry(
    config,
    options.timeoutMs ?? 5000,
  );
  return evaluateFlightCheck(config, observed, {
    referenceDate: options.referenceDate,
    evaluatedAt: options.evaluatedAt,
  });
}
