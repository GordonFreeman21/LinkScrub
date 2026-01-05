# LinkScrub

**LinkScrub** is a tiny privacy utility that “decontaminates” links by removing common tracking parameters and (optionally) unwrapping redirector/shim URLs.

Metaphor: **Digital Hygiene / Decontamination**

Core values:
- **Privacy First:** all processing is **client-side**. No links are sent to a server.
- **Speed:** instant input/output. No animations that slow utility.
- **Transparency:** shows exactly what was removed and whether the destination changed.

---

## Features

- Removes tracking parameters:
  - `utm_*` (Google Analytics / marketing tags)
  - `fbclid`, `gclid`, `gclsrc`, `dclid`, `msclkid`, `yclid`, `igshid`,
    `_hsenc`, `_hsmi`, `mc_eid`, `mc_cid`, `si`, and more
- Optional **redirect unwrapping** (no network requests):
  - Google: `google.com/url` → reads `q=` or `url=`
  - Facebook: `l.facebook.com/l.php` → reads `u=`
  - Instagram: `l.instagram.com` → reads `u=`
  - YouTube: `youtube.com/redirect` → reads `q=`
  - Reddit: `out.reddit.com` → reads `url=`
- Warns when **destination hostname changes**
- Copy cleaned link with one click
- Paste-to-scrub (scrubs immediately when you paste)

---

## Project structure

```text
linkscrub/
├─ server.js
├─ package.json
└─ public/
   ├─ index.html
   ├─ style.css
   ├─ app.js
   └─ scrub.js
```

## Run on Replit / locally

Install dependencies:

```bash
npm install
```

Start:

```bash
npm start
```

Open the web URL Replit gives you.

## Example “dirty” links to test

UTM tags:

```text
https://example.com/product?utm_source=twitter&utm_medium=social&utm_campaign=spring_launch
```

Common trackers:

```text
https://example.com/?gclid=test123&fbclid=test456
```

Google redirect wrapper:

```text
https://www.google.com/url?q=https%3A%2F%2Fexample.com%2Flanding%3Futm_source%3Dgoogle%26gclid%3Dtest123
```

## Notes on privacy and security

No network requests are made.

No history is stored.

Hostname-change warnings are informational, not a safety guarantee.

## Roadmap

- Browser extension
- More redirectors
