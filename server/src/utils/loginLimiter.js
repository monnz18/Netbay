// Slows down password guessing. Kept in memory, so there is nothing to install
// and nothing to set up. The counters reset when the server restarts.
//
// Two limits apply to every login attempt, both counted per computer (IP address):
//   - per name:  5 failed tries for the same username / account number
//   - per IP:   20 failed tries for any names
// After that the computer is blocked until the window ends. A correct login
// clears the per-name counter but not the per-IP one.

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_NAME = 5;
const MAX_PER_IP = 20;

function createLimiter({ now = Date.now, windowMs = WINDOW_MS, maxPerName = MAX_PER_NAME, maxPerIp = MAX_PER_IP } = {}) {
  const buckets = new Map(); // key -> { count, start }

  function live(key) {
    const bucket = buckets.get(key);
    if (!bucket) return null;
    if (now() - bucket.start >= windowMs) {
      buckets.delete(key);
      return null;
    }
    return bucket;
  }

  const nameKey = (scope, ip, name) => `n|${scope}|${ip}|${String(name).toLowerCase()}`;
  const ipKey = (scope, ip) => `i|${scope}|${ip}`;

  return {
    // Is this computer currently blocked? Call this BEFORE checking the password.
    check(scope, ip, name) {
      const waits = [];
      const byName = live(nameKey(scope, ip, name));
      if (byName && byName.count >= maxPerName) waits.push(byName.start + windowMs - now());
      const byIp = live(ipKey(scope, ip));
      if (byIp && byIp.count >= maxPerIp) waits.push(byIp.start + windowMs - now());
      if (waits.length === 0) return { blocked: false };
      return { blocked: true, retryAfterSec: Math.max(1, Math.ceil(Math.max(...waits) / 1000)) };
    },

    // Count a wrong password. Returns { justLocked: true } on the try that locks it.
    fail(scope, ip, name) {
      let justLocked = false;
      for (const [key, max] of [
        [nameKey(scope, ip, name), maxPerName],
        [ipKey(scope, ip), maxPerIp]
      ]) {
        const bucket = live(key) || { count: 0, start: now() };
        bucket.count += 1;
        buckets.set(key, bucket);
        if (bucket.count === max) justLocked = true;
      }
      return { justLocked };
    },

    // A correct password clears the counter for that name
    succeed(scope, ip, name) {
      buckets.delete(nameKey(scope, ip, name));
    },

    // Drop old counters so memory does not grow
    sweep() {
      for (const key of [...buckets.keys()]) live(key);
    }
  };
}

const limiter = createLimiter();
setInterval(() => limiter.sweep(), 10 * 60 * 1000).unref();

// Message for a blocked try
function blockedMessage(retryAfterSec) {
  const minutes = Math.ceil(retryAfterSec / 60);
  return `Too many failed attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

module.exports = { limiter, createLimiter, blockedMessage };
