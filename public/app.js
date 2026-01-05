import { normalizeInput, scrub, hasTrackers } from "./scrub.js";

const dirtyEl = document.getElementById("dirty");
const cleanEl = document.getElementById("clean");
const scrubBtn = document.getElementById("scrubBtn");
const scrubBtnText = document.getElementById("scrubBtnText");

const copyBtn = document.getElementById("copyBtn");
const copyIcon = document.getElementById("copyIcon");
const copyOk = document.getElementById("copyOk");

const optUtm = document.getElementById("optUtm");
const optUnwrap = document.getElementById("optUnwrap");

const outputZone = document.getElementById("outputZone");
const resultPill = document.getElementById("resultPill");

const diffText = document.getElementById("diffText");
const chips = document.getElementById("chips");

const domainAlert = document.getElementById("domainAlert");
const domainAlertText = document.getElementById("domainAlertText");

const detectMsg = document.getElementById("detectMsg");
const hintRight = document.getElementById("hintRight");

let didScrub = false;
let lastScrubInput = "";

function clearOutput() {
  outputZone.hidden = true;
  domainAlert.hidden = true;

  cleanEl.value = "";
  diffText.textContent = "";
  chips.innerHTML = "";

  copyBtn.disabled = true;
  copyOk.hidden = true;
  copyIcon.hidden = false;

  if (resultPill) resultPill.hidden = true;
}

function setResultStatus(level) {
  if (!resultPill) return;

  resultPill.hidden = false;
  resultPill.classList.remove("pill--safe", "pill--warn", "pill--err");

  if (level === "SAFE") {
    resultPill.textContent = "SAFE";
    resultPill.classList.add("pill--safe");
  } else if (level === "WARNING") {
    resultPill.textContent = "WARNING";
    resultPill.classList.add("pill--warn");
  } else {
    resultPill.textContent = "ERROR";
    resultPill.classList.add("pill--err");
  }
}

function renderRemovedChips(removed) {
  chips.innerHTML = "";
  for (const r of removed) {
    const el = document.createElement("span");
    el.className = "chip chip--deleted";
    el.textContent = r.key;
    chips.appendChild(el);
  }
}

function buildDiffLine(r) {
  const parts = [];

  if (r.removed.length) {
    parts.push(`Removed: ${r.removed.map(x => x.key).join(", ")}`);
  } else {
    parts.push("Removed: none");
  }

  if (r.unwrapped) {
    const chain = r.unwrapChain.map(h => h.replace(/^www\./, "")).join(" → ");
    parts.push(`Unwrapped redirect: ${chain}`);
  }

  return parts.join(". ") + ".";
}

function showDomainWarningOnlyAfterScrub(risk) {
  // Hide by default unless: scrub was clicked AND risk is WARNING
  if (!didScrub) {
    domainAlert.hidden = true;
    return;
  }

  if (risk && risk.level === "WARNING") {
    domainAlert.hidden = false;

    const orig = (risk.dirtyHostname || "").replace(/^www\./, "");
    const dest = (risk.cleanHostname || "").replace(/^www\./, "");

    domainAlertText.textContent =
      `Original: ${orig}\n→ Actual: ${dest}`;
  } else {
    domainAlert.hidden = true;
  }
}

function looksValidUrl(raw) {
  const n = normalizeInput(raw);
  if (!n) return false;
  try { new URL(n); return true; } catch { return false; }
}

function updateDirtyState() {
  const raw = dirtyEl.value.trim();
  const n = normalizeInput(raw);

  const valid = looksValidUrl(raw);
  scrubBtn.disabled = !valid;

  // Anytime the input changes away from the last scrubbed value, reset result UI
  if (didScrub && raw !== lastScrubInput) {
    didScrub = false;
    clearOutput();
  }

  if (!valid) {
    detectMsg.textContent = raw ? "No URL detected." : "Paste a URL to start.";
    hintRight.textContent = "";
    dirtyEl.classList.remove("isDirty");
    // ensure warning never shows when invalid/empty
    domainAlert.hidden = true;
    return;
  }

  detectMsg.textContent = "Ready.";

  const tracker = hasTrackers(n);
  dirtyEl.classList.toggle("isDirty", tracker);

  hintRight.textContent = tracker ? "tracking detected" : "";
}

async function doScrub() {
  const raw = dirtyEl.value.trim();
  const n = normalizeInput(raw);
  if (!n) return;

  didScrub = true;
  lastScrubInput = raw;

  const result = scrub(n, {
    removeUtms: optUtm.checked,
    unwrapRedirects: optUnwrap.checked
  });

  if (!result.ok) {
    setResultStatus("ERROR");
    detectMsg.textContent = result.error || "Invalid URL";
    clearOutput();
    return;
  }

  // Output always appears after scrub
  outputZone.hidden = false;
  cleanEl.value = result.output;
  copyBtn.disabled = !result.output;

  // Result pill next to output
  setResultStatus(result.risk?.level || "SAFE");

  // Domain warning ONLY after scrub + only if changed
  showDomainWarningOnlyAfterScrub(result.risk);

  // Diff report + chips
  diffText.textContent = buildDiffLine(result);
  renderRemovedChips(result.removed);

  // Button micro: checkmark state for 0.5s (text swap)
  scrubBtnText.textContent = "Scrubbed";
  setTimeout(() => (scrubBtnText.textContent = "Scrub Link"), 500);

  // Copy icon reset
  copyOk.hidden = true;
  copyIcon.hidden = false;
}

async function copyClean() {
  const txt = cleanEl.value || "";
  if (!txt) return;

  try {
    await navigator.clipboard.writeText(txt);
    copyIcon.hidden = true;
    copyOk.hidden = false;
    setTimeout(() => {
      copyOk.hidden = true;
      copyIcon.hidden = false;
    }, 500);
  } catch {
    cleanEl.focus();
    cleanEl.select();
  }
}

// Autofocus
dirtyEl.focus();

// Paste-to-scrub
dirtyEl.addEventListener("paste", () => {
  setTimeout(() => {
    updateDirtyState();
    if (!scrubBtn.disabled) doScrub();
  }, 0);
});

// Type-to-detect
dirtyEl.addEventListener("input", () => {
  updateDirtyState();
});

// Click scrub
scrubBtn.addEventListener("click", () => doScrub());

// Toggle options: only re-scrub if we already scrubbed and input unchanged
optUtm.addEventListener("change", () => {
  updateDirtyState();
  if (didScrub && !scrubBtn.disabled) doScrub();
});
optUnwrap.addEventListener("change", () => {
  updateDirtyState();
  if (didScrub && !scrubBtn.disabled) doScrub();
});

// Copy
copyBtn.addEventListener("click", copyClean);

// Init
clearOutput();
updateDirtyState();