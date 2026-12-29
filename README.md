# Cosy Corner

Ordering, checkout, bill printing and receipt download. Plain HTML, CSS and JavaScript,
no build step. **All payments are demos.**

## Set up

1. Make a folder `cosy-corner` with four folders inside: `config`, `data`, `css`, `js`.
2. Save each file to the path below.
3. Double-click `index.html`. Fonts need internet; everything else works offline.

```
cosy-corner/
├── index.html              page shell and <template> blocks (receipt styles live here)
├── README.md
├── config/store.config.js  brand, currency, tax, service, payments, timings
├── data/menu.js            dishes, pictures, customisation groups, highlight
├── data/quotes.js          ticker lines
├── css/tokens.css          colours, type, spacing
├── css/base.css            buttons, cards, inputs, dialogs
├── css/effects.css         motion (off for reduced-motion users)
├── css/layout.css          page, drawer, checkout
├── css/print.css           paper output
├── js/dom.js               templates and event routing
├── js/state.js             cart, history, popularity, browser storage
├── js/billing.js           pricing, totals, demo QR, receipts
├── js/render.js            element builders
└── js/app.js               start-up, events, checkout
```

Scripts share the `CC` namespace and must load in the order listed in `index.html`.

## Common edits

| To change | Edit |
|---|---|
| Price, dish, picture | `data/menu.js`: `price` in rupees; `image` takes a photo URL; `available: false` hides |
| Chef's Highlight | put `highlight: true` on one dish |
| Options and add-ons | `CC.optionGroups` in `data/menu.js`, then list the group key in a dish's `options` |
| Quotes | `data/quotes.js`; speed is `quotes.intervalMs` in the config |
| Tax | `tax.rate`; `splitInto: []` prints one line |
| Service charge | `service.rate`; `0` removes it. Check local law before adding it by default |
| Currency | `currency.code` and `locale`, then re-enter all prices |

Buttons use `data-action="name"`; add a matching entry to `clickActions` in `js/app.js`.

## Good to know

- **Most chosen** counts only orders placed in this browser. It is not shared between devices.
  Clear the `cosyCorner.popularity.v1` storage key to reset it.
- Orders are not sent to a kitchen or server. Real payments need a payment provider and a
  server that recalculates totals. Never collect card numbers in this code.
- The demo QR cannot be scanned.
- In the print window, choose "Save as PDF" and turn off browser headers and footers.
- Some in-app browsers block printing and downloads.
