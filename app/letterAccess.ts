import "server-only";

// A single release instant in India, independent of the server's time zone.
const release = Date.parse("2027-01-01T00:00:00+05:30");

export function letterWaitMs() {
  return process.env.NODE_ENV === "production"
    ? Math.max(0, release - Date.now())
    : 0;
}
