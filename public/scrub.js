// scrub.js — all logic client-side, no network requests

const KILL_LIST_EXACT = new Set([
  "fbclid",
  "gclid",
  "gclsrc",
  "dclid",
  "msclkid",
  "yclid",
  "zanpid",
  "_hsenc",
  "_hsmi",
  "mc_eid",
  "mc_cid",
  "igshid",
  "twclid",
  "vero_id",
  "ref_src",
  "spm",
  "sr_share",
  "si",
]);

function isUtm(name) {
  return /^utm_/i.test(name);
}

// Redirector rules (no fetch; only parse)
const REDIRECTORS = [
  {
    host: ["google.com", "www.google.com"],
    pathStarts: ["/url"],
    params: ["q", "url"],
  },
  {
    host: ["youtube.com", "www.youtube.com"],
    pathStarts: ["/redirect"],
    params: ["q", "url"],
  },
  {
    host: ["l.facebook.com", "lm.facebook.com"],
    pathStarts: ["/l.php"],
    params: ["u", "url"],
  },
  { host: ["l.instagram.com"], pathStarts: ["/"], params: ["u", "url"] },
  { host: ["out.reddit.com"], pathStarts: ["/"], params: ["url", "u"] },
];

function normalizeHostname(h) {
  return String(h || "")
    .toLowerCase()
    .replace(/^www\./, "");
}

function safeDecodeOnce(s) {
  // some services use + for space
  try {
    return decodeURIComponent(String(s).replace(/\+/g, "%20"));
  } catch {
    return String(s);
  }
}

function decodeRecursive(s, max = 3) {
  let cur = String(s);
  for (let i = 0; i < max; i++) {
    const next = safeDecodeOnce(cur);
    if (next === cur) break;
    cur = next;
  }
  return cur;
}

export function normalizeInput(raw) {
  const t = String(raw || "").trim();
  if (!t) return null;

  // Add scheme if missing
  if (
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(t) &&
    /^[\w.-]+\.[a-zA-Z]{2,}/.test(t)
  ) {
    return "https://" + t;
  }
  return t;
}

function tryUnwrap(urlObj) {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname || "/";
  const sp = urlObj.searchParams;

  for (const rule of REDIRECTORS) {
    const hostMatch = rule.host.includes(host);
    if (!hostMatch) continue;

    const pathOk = rule.pathStarts.some((p) => path.startsWith(p));
    if (!pathOk) continue;

    for (const p of rule.params) {
      const v = sp.get(p);
      if (!v) continue;

      const decoded = decodeRecursive(v).trim();

      try {
        return new URL(decoded);
      } catch {
        if (/^[\w.-]+\.[a-zA-Z]{2,}/.test(decoded)) {
          try {
            return new URL("https://" + decoded);
          } catch {}
        }
      }
    }
  }
  return null;
}

export function analyzeRisk(dirtyUrl, cleanUrl) {
  try {
    const dirtyHostname = normalizeHostname(new URL(dirtyUrl).hostname);
    const cleanHostname = normalizeHostname(new URL(cleanUrl).hostname);

    if (dirtyHostname === cleanHostname) return { level: "SAFE" };

    return {
      level: "WARNING",
      message: `Destination changed from ${dirtyHostname} → ${cleanHostname}`,
      dirtyHostname,
      cleanHostname,
    };
  } catch {
    return { level: "ERROR", message: "Invalid URL" };
  }
}

export function scrub(dirtyUrl, options) {
  const opts = {
    removeUtms: true,
    unwrapRedirects: true,
    ...options,
  };

  const res = {
    ok: false,
    input: dirtyUrl,
    output: null,

    removed: [], // { key, values[] }
    kept: [], // keys
    unwrapped: false,
    unwrapChain: [], // hosts we passed through

    risk: null,
    error: null,
  };

  let u;
  try {
    u = new URL(dirtyUrl);
  } catch {
    res.error = "Invalid URL";
    return res;
  }

  const startHost = u.hostname;

  // unwrap up to 4 hops
  if (opts.unwrapRedirects) {
    for (let hop = 0; hop < 4; hop++) {
      const inner = tryUnwrap(u);
      if (!inner) break;
      res.unwrapped = true;
      res.unwrapChain.push(u.hostname);
      u = inner;
    }
  }

  // Remove params
  const sp = u.searchParams;
  const keys = Array.from(new Set(Array.from(sp.keys())));

  for (const key of keys) {
    const lower = key.toLowerCase();

    const killUtm = opts.removeUtms && isUtm(lower);
    const killExact = KILL_LIST_EXACT.has(lower);

    if (killUtm || killExact) {
      const vals = sp.getAll(key);
      sp.delete(key);
      res.removed.push({ key, values: vals });
    } else {
      res.kept.push(key);
    }
  }

  res.output = u.toString();
  res.risk = analyzeRisk(dirtyUrl, res.output);

  // If unwrapped, track original host for transparency
  if (res.unwrapped) res.unwrapChain.unshift(startHost);

  res.ok = true;
  return res;
}

export function hasTrackers(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const sp = u.searchParams;
    for (const [k] of sp.entries()) {
      const lower = k.toLowerCase();
      if (isUtm(lower) || KILL_LIST_EXACT.has(lower)) return true;
    }
    // Also consider redirectors as “dirty”
    return tryUnwrap(u) !== null;
  } catch {
    return false;
  }
}
