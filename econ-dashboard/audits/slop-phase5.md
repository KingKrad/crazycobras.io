# Slop Report: Economy learning dashboard (final round)

**Overall: 97/100** · Clean on security and legal; the remaining items are Low polish and one Medium already in OPEN.md.
**AI-likelihood:** Mixed: the page has a real point of view (one accent colour, a plain system of cards, source-cited numbers), but the seven lessons share one template shape.

Scope: served artifact version 1797531880-a93d, 8 files. Served sha256 for app.js, charts.js, lessons.js, index.html, style.css, note.json equal the local `site/` files. Method: targeted regex sweep for the scanner's rule families (secrets, HTML sinks, eval, client storage, builder fingerprints, stock AI copy, em dashes, placeholders, dead links, trackers, vanity stats) plus a full read of index.html, app.js, charts.js, lessons.js, style.css and note.json. The full scan.py was not run (same method as rounds 1 and 2; ledger ruling 5).

| Category | Score | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Security | 100 | 0 | 0 | 0 | 0 |
| Legal & Compliance | 97 | 0 | 0 | 0 | 1 |
| AI-Slop / Authenticity | 93 | 0 | 0 | 1 | 0 |
| Craft & Quality | 94 | 0 | 0 | 0 | 2 |

## Fix these first
Nothing Critical or High. See A1 (already in OPEN.md) and Q1 (check in step 5.5).

## Why it reads as partly AI-made
No gradient text, no blobs, no emoji, no stock copy: the sweep for "unlock / seamless / leverage / not just" and for em dashes found nothing in learner-facing strings. What gives it away is structure: each of the seven topics has the same three-question, same-length lesson skeleton in `lessons.js`, so the topic pages feel stamped from one mould.

## Findings

### Security
None. No `innerHTML`, `eval`, `document.write`, secrets, or client-side storage in any file (`grep` over app.js, charts.js, lessons.js, index.html returned nothing). Data and note values are written with `textContent`. Saved answers are covered by owner-only database rules for `progress` and `answers`.

### Legal & Compliance
#### L1 · Low · Google Fonts loaded from Google's servers
- **Where:** `index.html:9-11`
- **Why it matters:** sends the visitor's IP to Google; only a concern for an EU audience. The artifact is private to one owner.
- **Fix:** self-host Geist if the page is ever shared. Not applied: not needed for a private page.

Nothing else: no forms collecting personal data, no trackers, no testimonials or vanity numbers; the footer carries "For learning only, not investment advice" and the FRED, S&P, Cboe, ICE and University of Michigan notices.

### AI-Slop / Authenticity
#### A1 · Medium · Seven same-shaped lessons
- **Where:** `lessons.js` (all seven topic entries)
- **Why it matters:** see above. The plan fixes this structure on purpose, so it is listed in `OPEN.md` and not changed.

### Craft & Quality
#### Q1 · Low · FRED links are plain same-tab links
- **Where:** `app.js:408`
- **Evidence:** `h('a', { href: m.fredUrl }, m.id, meta);`
- **Why it matters:** inside the artifact frame a same-tab link may not open FRED. The plan specifies a plain `<a href>`, and I cannot test it from here. Step 5.5 has the user click one. If it fails, add `target="_blank" rel="noopener noreferrer"`.

#### Q2 · Low · No favicon or share image
- **Where:** `index.html` head
- **Why it matters:** default tab icon. Private page, so no link previews are in play.

## What's actually good
- Every number links back to a FRED series with its formula ("Do it yourself").
- Colours pass contrast (accent #b83700 on #f6f6f7, muted #565b63 on panels), focus rings are visible, seg buttons are 44px, and `prefers-reduced-motion` is honoured.
- Answers are never rendered as HTML and the database rules are owner-only.

---
*Automated + manual review of source only. Not legal advice; not a substitute for a penetration test.*
