import * as Sentry from "@sentry/react-native";

export const APP_ENV = process.env.EXPO_PUBLIC_APP_ENV ?? "development";
export const SENTRY_CONFIGURED = Boolean(process.env.EXPO_PUBLIC_SENTRY_DSN);
export const DIAGNOSTICS_ENABLED = SENTRY_CONFIGURED && APP_ENV !== "production";

const redactLookupCodes = (text?: string) => text?.replace(/\b[a-f\d]{32}\b/gi, "[lookup code]");

export function initSentry() {
  if (!SENTRY_CONFIGURED) return;

  Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    environment: APP_ENV,
    enableAutoSessionTracking: true,
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableCaptureFailedRequests: false,
    beforeBreadcrumb(crumb) {
      // Only keep breadcrumbs explicitly written by this app with fixed text.
      return crumb.category === "warranty" ? { category: "warranty", message: "Lookup", level: "info" } : null;
    },
    beforeSend(event) {
      delete event.request;
      delete event.user;
      delete event.extra;
      delete event.logentry;
      event.message = redactLookupCodes(event.message);
      event.exception?.values?.forEach((exception) => {
        exception.value = redactLookupCodes(exception.value);
      });
      return event;
    },
  });
}
