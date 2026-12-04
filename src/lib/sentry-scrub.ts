import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

// Reset and verification links carry one-time tokens in the URL. Strip them
// from anything sent to Sentry: page URLs, navigation and fetch breadcrumbs.
const TOKEN_PARAM = /([?&](?:token|code|state)=)[^&#\s"]*/gi;

export function scrubUrl(value: string): string {
  return value.replace(TOKEN_PARAM, "$1[removed]");
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request?.url) event.request.url = scrubUrl(event.request.url);
  if (event.request?.query_string) delete event.request.query_string;
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  return event;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  if (breadcrumb.data) {
    for (const key of ["url", "from", "to"]) {
      const value = breadcrumb.data[key];
      if (typeof value === "string") breadcrumb.data[key] = scrubUrl(value);
    }
  }
  if (breadcrumb.message) breadcrumb.message = scrubUrl(breadcrumb.message);
  return breadcrumb;
}
