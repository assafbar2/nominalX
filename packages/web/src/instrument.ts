import * as Sentry from "@sentry/react";
import webPackage from "../package.json" with { type: "json" };

const dsn = import.meta.env.VITE_SENTRY_DSN;

if (dsn) {
  const isDev = import.meta.env.DEV;

  Sentry.init({
    dsn,
    environment: isDev ? "development" : "production",
    release: `${webPackage.name}@${webPackage.version}`,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration(),
    ],
    // Development records every trace and session. Production samples both at 0.1.
    // Sessions that hit an error are recorded in either environment.
    tracesSampleRate: isDev ? 1.0 : 0.1,
    replaysSessionSampleRate: isDev ? 1.0 : 0.1,
    replaysOnErrorSampleRate: 1.0,
  });
}
