// Plain wording for errors people can't act on. A failed network request (no internet, a flaky connection) or a
// server function that simply errored should never show technical text such as "Failed to fetch" or
// "Edge Function X failed (500)". Messages the server wrote for the person (e.g. "Incorrect password") are kept.
export const GENERIC_ERROR = "Something went wrong. Please check your internet connection and try again.";

const TECHNICAL = /failed to fetch|load failed|networkerror|network request failed|network error|fetch failed|edge function|functionsfetcherror|functionshttperror|err_internet|timed? ?out|aborted/i;

export function isTechnicalMessage(message) {
  return typeof message === "string" && TECHNICAL.test(message);
}

// Returns the message to show for an error: the generic one when the error is a network / technical failure
// (or the device is offline), otherwise the error's own message (or `fallback`).
export function friendlyError(error, fallback = GENERIC_ERROR) {
  const message = typeof error === "string" ? error : error?.message;
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (offline || !message || isTechnicalMessage(message)) return fallback;
  return message;
}
