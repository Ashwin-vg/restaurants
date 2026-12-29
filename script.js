/*
 * COSY CORNER - team guide (no build step; keep the 3 files together and open index.html)
 *
 *   Price or dish ....... MENU_ITEMS: `price` is in major units (rupees). `available: false` hides.
 *   New dish ............ add an entry with a unique id; category tabs are generated.
 *   Photo ............... set `image` to a URL you have the right to use, and update `alt`.
 *   Tax / service ....... STORE_CONFIG.tax and .service (rate 0 removes the charge).
 *   Currency ............ STORE_CONFIG.currency; re-enter prices, nothing is converted.
 *   Brand details ....... STORE_CONFIG.brand (blank address, phone and tax ID are not printed).
 *   Payments ............ ALL ARE DEMOS. Going live needs a payment provider and a server that
 *                         recalculates totals and confirms payment. Never collect card numbers here.
 *
 * styles.css: Tokens, Base, Layout, Print (receipt styles are in #receipt-template in index.html).
 * script.js:  Config & Menu, State, Billing & QR, Render, App.
 * Orders stay in this browser; nothing is sent to a kitchen or server.
 */
(() => {
'use strict';

/* ====================================================================
   Config & Menu: edit prices, taxes, photos and dishes here
   ==================================================================== */
/**
 * Store settings: the single source of truth for brand, money, charges and storage.
 *
 * @typedef {{ id: string, asksForTable: boolean, requiresTable: boolean }} DiningMode
 *
 * @typedef {Object} StoreConfig
 * @property {{ name: string, tagline: string, mark: string, address: string, phone: string,
 *              taxId: string, taxIdLabel: string, thanks: string }} brand  Blank fields are not printed.
 * @property {{ code: string, locale: string }} currency  ISO 4217 code and BCP 47 locale.
 * @property {{ label: string, rate: number, enabledByDefault: boolean }} service  rate 0 removes it.
 * @property {{ label: string, rate: number, splitInto: string[], appliesToService: boolean }} tax
 *           splitInto lists equal components shown on the bill; [] shows a single line.
 * @property {DiningMode[]} diningModes  The first entry is the default.
 * @property {{ maxQuantity: number, historyLimit: number, tableMaxLength: number, notesMaxLength: number }} limits
 * @property {{ prefix: string }} orderId
 * @property {{ textWidth: number }} receipt  Characters per line in the .txt receipt.
 * @property {{ cart: string, history: string }} storageKeys
 * @property {{ handle: string, timeoutSeconds: number }} upi  Demo values only.
 * @property {{ id: string, label: string, status: string, action: string, refPrefix: string }[]} paymentMethods
 * @property {string} drawerQuery  Must match the drawer breakpoint in the layout CSS.
 */
/** @type {StoreConfig} */
const STORE_CONFIG = {
  brand: {
    name: 'Cosy Corner',
    tagline: 'Table & Cellar',
    mark: 'C',
    address: '',
    phone: '',
    taxId: '',
    taxIdLabel: 'GSTIN',
    thanks: 'Thank you for dining with us.',
  },
  currency: { code: 'INR', locale: 'en-IN' },
  // India: CCPA guidelines (upheld by the Delhi High Court, 2025) bar adding a
  // service charge by default, so the guest has to opt in.
  service: { label: 'Service charge', rate: 0.10, enabledByDefault: false },
  tax: { label: 'GST', rate: 0.05, splitInto: ['CGST', 'SGST'], appliesToService: true },
  diningModes: [
    { id: 'Dine-In', asksForTable: true, requiresTable: false },
    { id: 'Takeaway', asksForTable: false, requiresTable: false },
  ],
  limits: { maxQuantity: 99, historyLimit: 15, tableMaxLength: 8, notesMaxLength: 300 },
  orderId: { prefix: 'CC' },
  receipt: { textWidth: 42 },
  storageKeys: { cart: 'cosyCorner.cart.v3', history: 'cosyCorner.history.v3' },
  upi: { handle: 'cosycorner@demo', timeoutSeconds: 300 },
  // The first entry is selected by default. `status` is what gets printed on the bill.
  paymentMethods: [
    { id: 'upi', label: 'QR / UPI (Demo)', status: 'Paid (Demo)', action: 'Simulate Payment Received', refPrefix: 'UPI-DEMO' },
    { id: 'card', label: 'Card (Demo)', status: 'Paid (Demo)', action: 'Pay with demo card', refPrefix: 'CARD-DEMO' },
    { id: 'cash', label: 'Cash at Counter / Table', status: 'Unpaid / Cash', action: 'Place order, pay cash', refPrefix: 'CASH' },
    { id: 'later', label: 'Pay Later / Split Note', status: 'Unpaid / Pay later', action: 'Place order, pay later', refPrefix: 'LATER' },
  ],
  drawerQuery: '(max-width: 960px)',
};

/* Built-in dish illustrations (offline-safe). To use a photograph instead, set
   `image` on a menu item to its URL, e.g. image: 'https://your-cdn/risotto.jpg'. */
const svgUri = (inner) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">${inner}</svg>`)}`;
const oval = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const dots = (fill, r, points) => points.map(([x, y]) => oval(x, y, r, r, fill)).join('');
const stroke = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const table = (inner) => svgUri(`<rect width="320" height="200" fill="#D8C4A0"/>${oval(164, 110, 112, 84, '#2C221B', 'opacity=".12"')}${inner}`);
const plate = (food) => table(oval(160, 100, 112, 86, '#FBF8F2') + oval(160, 100, 84, 64, '#F1EADC') + food);
const bowl = (soup, garnish) => plate(oval(160, 100, 70, 53, '#E4D9C4') + oval(160, 100, 60, 45, soup) + garnish);
const cup = (liquid) => table(oval(160, 106, 90, 68, '#FBF8F2') + stroke('M204 88q34 2 26 24t-32 14', '#FBF8F2', 12)
  + oval(160, 100, 52, 48, '#FBF8F2') + oval(160, 100, 41, 37, liquid) + stroke('M146 92q12-10 28 0', '#F6F1E7', 3));
const glass = (liquid, extra) => table(shape('M124 40h72l-10 122q-26 12-52 0z', '#F6F1E7')
  + shape('M129 70h62l-8 88q-23 9-46 0z', liquid) + extra);

const ART = {
  burrata: plate(dots('#B5442E', 17, [[125, 82], [196, 84], [130, 128], [192, 126]]) + oval(160, 103, 34, 30, '#FFFDF6') + stroke('M112 108q48 36 98-6', '#3F5A2A', 4) + dots('#4F7033', 6, [[160, 78], [172, 82], [118, 104]])),
  veloute: bowl('#A9825A', stroke('M128 102q18-26 36-6t30-6', '#F3E6CC', 7) + dots('#4F7033', 3, [[150, 118], [162, 122], [176, 112], [142, 82]])),
  scallops: plate(stroke('M100 126q56 30 122-20', '#C98A34', 9) + [[122, 92], [163, 108], [202, 88]].map(([x, y]) => oval(x, y, 22, 19, '#F4E3C1') + oval(x, y - 3, 16, 11, '#C07F35')).join('') + dots('#5E6B32', 4, [[140, 128], [186, 118], [150, 76]])),
  parfait: plate(shape('M104 112l58-52 30 20-56 56z', '#D9A75E') + shape('M116 112l46-40 18 12-44 42z', '#E8C07E') + oval(188, 120, 32, 23, '#B98676') + oval(188, 116, 24, 14, '#6E1F2A') + dots('#7E3B5C', 6, [[132, 142], [150, 146]])),
  risotto: plate(oval(160, 102, 62, 46, '#E9D9A8') + dots('#F6EBC5', 7, [[132, 94], [158, 82], [186, 98], [146, 118], [176, 120]]) + dots('#2A211C', 9, [[148, 96], [176, 104], [160, 112]]) + dots('#4F7033', 3, [[136, 112], [188, 112]])),
  lobster: plate(oval(160, 112, 66, 40, '#E5B84A') + stroke('M118 118q16-56 76-34', '#C4492D', 27) + stroke('M194 84l24-10M194 86l22 16', '#C4492D', 11) + stroke('M130 100l14 10M148 82l8 18M170 77l1 19', '#F2C2A8', 4) + stroke('M122 134q34 12 72-8', '#4F7033', 4)),
  lamb: plate(oval(132, 118, 40, 30, '#F0DFA9') + [[154, 86], [182, 98], [206, 114]].map(([x, y]) => stroke(`M${x} ${y}l-22-36`, '#EFE3CB', 7) + oval(x, y, 20, 17, '#5B3A26') + oval(x, y, 12, 10, '#B4595A')).join('') + stroke('M126 138l44-6', '#D9772B', 9)),
  duck: plate(dots('#8A6A3C', 7, [[124, 120], [140, 132], [158, 128], [176, 136], [194, 124], [146, 116], [182, 116]]) + oval(160, 92, 46, 29, '#8F4A24', 'transform="rotate(-20 160 92)"') + stroke('M194 76l26-20', '#EFE3CB', 9) + dots('#46622C', 10, [[112, 90], [120, 74]]) + oval(208, 112, 14, 9, '#E2902E')),
  wellington: plate(stroke('M102 132q50 26 116-4', '#6E2A30', 10) + [[136, 94], [190, 100]].map(([x, y]) => oval(x, y, 29, 33, '#D89C4E') + oval(x, y, 21, 25, '#7A5B3A') + oval(x, y, 10, 13, '#E6D6AE')).join('') + dots('#4F7033', 5, [[164, 66], [164, 134]])),
  fondant: plate(shape('M112 128l10-58q22-12 46 0l10 58q-33 18-66 0z', '#3A2016') + oval(145, 70, 23, 9, '#57301F') + stroke('M140 72q8 30 0 52q-4 18 34 14', '#6B3A22', 9) + oval(198, 100, 24, 23, '#F3E4B8') + dots('#A52F3C', 6, [[196, 138], [210, 130]])),
  brulee: plate(oval(160, 104, 66, 49, '#F8F3E8') + oval(160, 100, 56, 40, '#E5AE45') + dots('#A8651F', 10, [[140, 92], [176, 108], [168, 86]]) + dots('#A52F3C', 7, [[150, 112], [162, 118]]) + stroke('M164 110l12-10', '#4F7033', 5)),
  citron: plate(shape('M98 128l110-58q22 36 4 74z', '#C08A45') + shape('M110 126l92-48q14 28 3 58z', '#F1D34E') + dots('#FFF6DC', 13, [[172, 106], [192, 96], [190, 122]]) + dots('#C98A34', 4, [[172, 101], [192, 91], [190, 117]])),
  darjeeling: cup('#C5762C'),
  pourover: cup('#4A2A19'),
  spritz: glass('#E8C65A', dots('#FFF6DC', 4, [[146, 94], [170, 120], [152, 140], [174, 86]]) + oval(196, 44, 23, 23, '#F1D34E') + oval(196, 44, 15, 15, '#FBEB9A') + stroke('M168 96l18-72', '#4F7033', 5)),
  water: table(shape('M140 22h26v36q22 14 22 36v82q-35 14-70 0V94q0-22 22-36z', '#8FB3A6') + '<rect x="125" y="108" width="56" height="40" rx="4" fill="#F6F1E7"/>' + shape('M200 92h44l-6 78q-16 8-32 0z', '#E4F0EC')),
};
const PLACEHOLDER_IMAGE = table(oval(160, 100, 80, 62, '#FBF8F2') + stroke('M140 74v52M132 74v18q8 10 16 0V74M182 126V74q-18 14-10 34h10', '#9C7A47', 4));

/**
 * Menu catalog. Add, change or hide dishes here; no UI code changes needed.
 * Category tabs are generated from the categories here, in order of first appearance.
 *
 * @typedef {Object} MenuItem
 * @property {string} id           Unique and permanent (saved carts refer to it).
 * @property {string} category     Tab the dish appears under.
 * @property {string} name
 * @property {number} price        In major units of the configured currency (rupees, dollars).
 * @property {string[]} tags       Dietary or course badges; also searchable.
 * @property {string} description
 * @property {string} image        Photo URL, or a built-in illustration such as ART.risotto.
 * @property {string} alt          Describes the picture for screen readers.
 * @property {boolean} [available] Set to false to hide the dish without deleting it.
 */
/** @type {MenuItem[]} */
const MENU_ITEMS = [
  { id: 's1', image: ART.burrata, alt: 'Illustration: Burrata on a plate with tomatoes and basil', category: 'Starters', name: 'Burrata & Heirloom Tomato', price: 950, tags: ['Vegetarian', 'Gluten-free'],
    description: 'Creamy burrata, slow-roasted tomatoes, basil oil and aged balsamic.' },
  { id: 's2', image: ART.veloute, alt: 'Illustration: Bowl of mushroom soup with a swirl of cream', category: 'Starters', name: 'Wild Mushroom Velouté', price: 750, tags: ['Vegetarian'],
    description: 'Porcini and chestnut mushroom soup finished with truffle cream and chive.' },
  { id: 's3', image: ART.scallops, alt: 'Illustration: Three seared scallops on a plate', category: 'Starters', name: 'Seared Hokkaido Scallops', price: 1650, tags: ['Seafood'],
    description: 'Cauliflower silk, brown butter, golden raisins and caper.' },
  { id: 's4', image: ART.parfait, alt: 'Illustration: Parfait with toasted brioche and jelly', category: 'Starters', name: 'Chicken Liver Parfait', price: 850, tags: ['Chef’s choice'],
    description: 'Port jelly, pickled shallot and warm toasted brioche.' },
  { id: 'm1', image: ART.risotto, alt: 'Illustration: Risotto topped with black truffle', category: 'Mains', name: 'Black Truffle Risotto', price: 1850, tags: ['Vegetarian', 'Signature'],
    description: 'Aged carnaroli, Parmigiano-Reggiano and shaved black truffle.' },
  { id: 'm2', image: ART.lobster, alt: 'Illustration: Lobster tail on saffron sauce', category: 'Mains', name: 'Butter-Poached Lobster', price: 3800, tags: ['Seafood', 'Signature'],
    description: 'Saffron beurre blanc, fennel confit and sea herbs.' },
  { id: 'm3', image: ART.lamb, alt: 'Illustration: Three lamb cutlets with mash and carrot', category: 'Mains', name: 'Herb-Crusted Lamb Rack', price: 2950, tags: ['Chef’s choice'],
    description: 'Pommes purée, glazed baby carrots and rosemary jus.' },
  { id: 'm4', image: ART.duck, alt: 'Illustration: Duck leg on lentils with greens', category: 'Mains', name: 'Confit Duck Leg', price: 2250, tags: ['Gluten-free'],
    description: 'Puy lentils, orange-scented jus and bitter greens.' },
  { id: 'm5', image: ART.wellington, alt: 'Illustration: Two slices of celeriac Wellington', category: 'Mains', name: 'Roasted Celeriac Wellington', price: 1550, tags: ['Vegan'],
    description: 'Mushroom duxelles, golden pastry and red wine-style shallot reduction.' },
  { id: 'd1', image: ART.fondant, alt: 'Illustration: Chocolate fondant with vanilla ice cream', category: 'Desserts', name: 'Valrhona Chocolate Fondant', price: 850, tags: ['Vegetarian'],
    description: 'Molten dark chocolate with Madagascar vanilla bean ice cream.' },
  { id: 'd2', image: ART.brulee, alt: 'Illustration: Crème brûlée with berries', category: 'Desserts', name: 'Vanilla Crème Brûlée', price: 700, tags: ['Gluten-free'],
    description: 'Silken custard beneath a thin, crackling caramel.' },
  { id: 'd3', image: ART.citron, alt: 'Illustration: Slice of lemon tart with meringue', category: 'Desserts', name: 'Tarte au Citron', price: 750, tags: ['Vegetarian'],
    description: 'Sharp lemon curd, sablé pastry and torched meringue.' },
  { id: 'b1', image: ART.darjeeling, alt: 'Illustration: Cup of amber Darjeeling tea', category: 'Beverages', name: 'Darjeeling First Flush', price: 450, tags: ['Hot', 'Vegan'],
    description: 'Single-estate leaves, served by the pot.' },
  { id: 'b2', image: ART.pourover, alt: 'Illustration: Cup of black coffee', category: 'Beverages', name: 'Single-Origin Pour Over', price: 500, tags: ['Hot', 'Vegan'],
    description: 'Hand-brewed coffee with notes of cacao and stone fruit.' },
  { id: 'b3', image: ART.spritz, alt: 'Illustration: Sparkling spritz with a lemon slice', category: 'Beverages', name: 'Yuzu & Elderflower Spritz', price: 650, tags: ['Zero-proof', 'Vegan'],
    description: 'Sparkling, floral and bright, with a twist of citrus.' },
  { id: 'b4', image: ART.water, alt: 'Illustration: Bottle and glass of mineral water', category: 'Beverages', name: 'Sparkling Mineral Water', price: 400, tags: ['750 ml'],
    description: 'Chilled, with lemon on request.' },
];

/* ====================================================================
   State
   ==================================================================== */
/** Cart, filters and session history. Changes go through these methods only. */
const createStore = (config, menu) => {
  const { limits, storageKeys, diningModes } = config;
  const validIds = new Set(menu.map((item) => item.id));
  const listeners = [];

  // Storage can be blocked (private mode) or corrupt; the app then runs from memory.
  const read = (storage, key) => {
    try { return JSON.parse(window[storage].getItem(key)); } catch { return null; }
  };
  const write = (storage, key, value) => {
    try { window[storage].setItem(key, JSON.stringify(value)); } catch { /* memory only */ }
  };

  const emptyCart = () => ({
    quantities: {}, mode: diningModes[0].id, table: '', notes: '', addService: config.service.enabledByDefault,
  });

  const clampQuantity = (qty) => Math.min(Math.max(Math.trunc(qty) || 0, 0), limits.maxQuantity);

  /** Rebuilds the cart from storage, dropping anything unknown or malformed. */
  function loadCart() {
    const saved = read('localStorage', storageKeys.cart) || {};
    const cart = emptyCart();
    Object.entries(saved.quantities || {}).forEach(([id, qty]) => {
      if (validIds.has(id) && clampQuantity(qty)) cart.quantities[id] = clampQuantity(qty);
    });
    if (diningModes.some((m) => m.id === saved.mode)) cart.mode = saved.mode;
    if (typeof saved.table === 'string') cart.table = saved.table.slice(0, limits.tableMaxLength);
    if (typeof saved.notes === 'string') cart.notes = saved.notes.slice(0, limits.notesMaxLength);
    if (typeof saved.addService === 'boolean') cart.addService = saved.addService;
    return cart;
  }

  const savedHistory = read('sessionStorage', storageKeys.history);
  const state = {
    cart: loadCart(),
    filter: { category: 'All', query: '' },
    history: Array.isArray(savedHistory) ? savedHistory : [],
  };

  const emit = () => listeners.forEach((listener) => listener(state));
  const commitCart = () => { write('localStorage', storageKeys.cart, state.cart); emit(); };

  // Keep other open tabs in step.
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKeys.cart) return;
    state.cart = loadCart();
    emit();
  });

  return {
    state,
    subscribe: (listener) => listeners.push(listener),
    setQuantity(id, qty) {
      if (!validIds.has(id)) return;
      if (clampQuantity(qty)) state.cart.quantities[id] = clampQuantity(qty);
      else delete state.cart.quantities[id];
      commitCart();
    },
    /** @param {{ mode?: string, table?: string, notes?: string, addService?: boolean }} changes */
    updateCart(changes) { Object.assign(state.cart, changes); commitCart(); },
    clearCart() { state.cart = emptyCart(); commitCart(); },
    setFilter(changes) { Object.assign(state.filter, changes); emit(); },
    addOrder(order) {
      state.history = [order, ...state.history].slice(0, limits.historyLimit);
      write('sessionStorage', storageKeys.history, state.history);
      emit();
    },
  };
};

/* ====================================================================
   Billing & QR
   ==================================================================== */
/** Money, totals, order records, demo QR and receipt files. */
const Billing = (() => {
  const config = STORE_CONFIG;
  const { code, locale } = config.currency;
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: code });
  const MINOR_PER_MAJOR = 10 ** currency.resolvedOptions().maximumFractionDigits;

  /** Converts a menu price to integer minor units (paise, cents) to avoid float drift. */
  const toMinor = (amount) => Math.round(amount * MINOR_PER_MAJOR);
  /** Formats integer minor units as currency. */
  const formatMoney = (minor) => currency.format(minor / MINOR_PER_MAJOR);
  const formatPercent = (rate) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(rate);
  const formatDate = (iso) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

  /** Priced lines, in menu order, for an { itemId: quantity } map. */
  const buildLines = (menu, quantities) => menu
    .filter((item) => quantities[item.id])
    .map(({ id, name, price }) => {
      const qty = quantities[id];
      const unit = toMinor(price);
      return { id, name, qty, unit, total: unit * qty };
    });

  /** Each tax component is rounded on its own, as printed on the bill. */
  function computeTaxes(taxable) {
    const { label, rate, splitInto } = config.tax;
    const names = splitInto.length ? splitInto : [label];
    const share = rate / names.length;
    return names.map((name) => ({ label: `${name} (${formatPercent(share)})`, amount: Math.round(taxable * share) }));
  }

  const DEMO_NOTICE = 'DEMO PAYMENT - NO MONEY WAS CHARGED';
  const isDemo = (order) => Boolean(order.payment?.status.includes('Demo'));

  /** 32-bit FNV-1a hash: a stable seed for references and the demo QR. */
  function hash(text) {
    return [...text].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
  }

  /** Payment record for an order. Card details are deliberately never part of it. */
  function createPayment(order, methodId, { staffRef = '', split = '' } = {}) {
    const method = config.paymentMethods.find((m) => m.id === methodId);
    const code = hash(order.id + methodId).toString(16).toUpperCase().padStart(8, '0');
    return { method: method.label, status: method.status, reference: `${method.refPrefix}-${code}`, staffRef, split };
  }

  /**
   * Decorative QR-style SVG, the same for the same order and amount.
   * It is intentionally not a real QR encoding, so it can never start a payment.
   */
  function demoQr(orderId, amount) {
    const SIZE = 25;
    let seed = hash(`${orderId}|${amount}`);
    const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
    const inFinder = (x, y) => (x < 8 && (y < 8 || y > SIZE - 9)) || (y < 8 && x > SIZE - 9);
    let cells = '';
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) if (!inFinder(x, y) && next() % 2) cells += `M${x} ${y}h1v1h-1z`;
    }
    const finders = [[0, 0], [SIZE - 7, 0], [0, SIZE - 7]].map(([x, y]) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`).join('');
    return `<svg viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="Demo QR graphic, not scannable" shape-rendering="crispEdges">`
      + `<path fill="currentColor" d="${cells}${finders}"/>`
      + '<rect x="6" y="10" width="13" height="5" fill="#fff" stroke="currentColor" stroke-width=".3"/>'
      + '<text x="12.5" y="13.8" text-anchor="middle" font-size="3.6" font-weight="700" fill="#8E2F22">DEMO</text></svg>';
  }

  /** Returns an error message for badly formatted demo card input, or ''. Format checks only. */
  function validateCard({ name, number, expiry, cvv }, now = new Date()) {
    if (name.trim().length < 2) return 'Enter the name on the card.';
    if (!/^\d{13,19}$/.test(number.replace(/\s/g, ''))) return 'Card number should be 13 to 19 digits.';
    const match = expiry.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!match) return 'Expiry should look like MM/YY.';
    if (new Date(2000 + Number(match[2]), Number(match[1]), 1) <= now) return 'That expiry date has passed.';
    if (!/^\d{3,4}$/.test(cvv)) return 'CVV should be 3 or 4 digits.';
    return '';
  }

  /** Subtotal, optional service charge, taxes and grand total in minor units. */
  function computeTotals(lines, addService) {
    const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
    const serviceRate = addService ? config.service.rate : 0;
    const service = Math.round(subtotal * serviceRate);
    const taxes = computeTaxes(subtotal + (config.tax.appliesToService ? service : 0));
    const grand = taxes.reduce((sum, tax) => sum + tax.amount, subtotal + service);
    return { subtotal, serviceRate, service, taxes, grand };
  }

  /** Display rows shared by the order rail, the bill and the text receipt. */
  function totalRows({ subtotal, serviceRate, service, taxes, grand }) {
    const rows = [{ label: 'Subtotal', value: formatMoney(subtotal) }];
    if (serviceRate) rows.push({ label: `${config.service.label} (${formatPercent(serviceRate)})`, value: formatMoney(service) });
    taxes.forEach((tax) => rows.push({ label: tax.label, value: formatMoney(tax.amount) }));
    rows.push({ label: 'Grand total', value: formatMoney(grand), isGrand: true });
    return rows;
  }

  /** e.g. CC-20261229-142730-9F3A */
  function createOrderId(date) {
    const pad = (n) => String(n).padStart(2, '0');
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(pad).join('');
    const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join('');
    const suffix = crypto.getRandomValues(new Uint16Array(1))[0].toString(16).toUpperCase().padStart(4, '0');
    return `${config.orderId.prefix}-${day}-${time}-${suffix}`;
  }

  /** Frozen-in-time order record: later price or rate edits never change an issued bill. */
  function createOrder(menu, cart, now = new Date()) {
    const lines = buildLines(menu, cart.quantities);
    const mode = config.diningModes.find((m) => m.id === cart.mode);
    return {
      id: createOrderId(now),
      createdAt: now.toISOString(),
      mode: cart.mode,
      table: mode.asksForTable ? cart.table.trim() : '',
      notes: cart.notes.trim(),
      lines,
      totals: computeTotals(lines, cart.addService),
    };
  }

  const metaRows = (order) => [
    { label: 'Order ID', value: order.id },
    { label: 'Date & time', value: formatDate(order.createdAt) },
    { label: 'Dining mode', value: order.mode },
    ...(order.table ? [{ label: 'Table', value: order.table }] : []),
    ...(order.payment ? [
      { label: 'Payment', value: order.payment.method },
      { label: 'Status', value: order.payment.status },
      { label: 'Reference', value: order.payment.reference },
      ...(order.payment.staffRef ? [{ label: 'Staff / table ref', value: order.payment.staffRef }] : []),
      ...(order.payment.split ? [{ label: 'Split', value: order.payment.split }] : []),
    ] : []),
  ];

  /** Word-wraps to a fixed width, keeping line breaks and splitting over-long words. */
  function wrap(text, width) {
    return text.split('\n').flatMap((paragraph) => {
      const lines = [''];
      paragraph.split(/\s+/).flatMap((w) => w.match(new RegExp(`.{1,${width}}`, 'g')) || []).forEach((word) => {
        const last = lines.length - 1;
        if (!lines[last]) lines[last] = word;
        else if (lines[last].length + word.length < width) lines[last] += ` ${word}`;
        else lines.push(word);
      });
      return lines;
    });
  }

  /** Plain-text receipt, config.receipt.textWidth characters wide. */
  function buildTextReceipt(order) {
    const { brand, receipt: { textWidth: width } } = config;
    const centre = (text) => wrap(text, width).map((line) => ' '.repeat(Math.floor((width - line.length) / 2)) + line);
    const pair = (left, right) => (left.length + right.length < width
      ? [left + right.padStart(width - left.length)]
      : [...wrap(left, width), right.padStart(width)]);
    const rule = '-'.repeat(width);
    const contact = [brand.address, brand.phone, brand.taxId && `${brand.taxIdLabel}: ${brand.taxId}`].filter(Boolean);

    return [
      ...[brand.name.toUpperCase(), brand.tagline, ...contact].flatMap(centre),
      rule,
      ...metaRows(order).flatMap((row) => pair(row.label, row.value)),
      rule,
      ...order.lines.flatMap((line) => [...wrap(line.name, width), ...pair(`  ${line.qty} x ${formatMoney(line.unit)}`, formatMoney(line.total))]),
      rule,
      ...totalRows(order.totals).flatMap((row) => pair(row.label, row.value)),
      ...(order.notes ? [rule, 'NOTES', ...wrap(order.notes, width)] : []),
      rule,
      ...(isDemo(order) ? centre(DEMO_NOTICE) : []),
      ...centre(brand.thanks),
      '',
    ].join('\n');
  }

  const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /**
   * Standalone HTML receipt.
   * @param {string} title
   * @param {string} receiptHtml  outerHTML of the rendered receipt (already escaped by the DOM).
   * @param {string} tokenCss     Design-token declarations copied from the live page.
   */
  const buildHtmlReceipt = (title, receiptHtml, tokenCss) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
:root { ${tokenCss} }
body { max-width: var(--modal-width); margin: 0 auto; padding: var(--space-5) var(--space-4); background: var(--print-paper); }
button { display: block; margin: var(--space-4) auto; padding: var(--space-2) var(--space-4); border: 0; border-radius: var(--radius); background: var(--btn-bg); color: var(--btn-text); cursor: pointer; }
button:hover { background: var(--btn-hover); }
@media print { @page { margin: var(--print-margin); } body { padding: 0; } button { display: none; } }
</style>
</head>
<body>
${receiptHtml}
<button type="button" onclick="window.print()">Print or save as PDF</button>
</body>
</html>
`;

  /** Saves a string as a file. `host` must be inside any open modal dialog. */
  function download(filename, content, type, host = document.body) {
    const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
    const link = Object.assign(document.createElement('a'), { href: url, download: filename });
    host.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { createPayment, demoQr, validateCard, isDemo, DEMO_NOTICE, toMinor, formatMoney, formatPercent, formatDate, buildLines, computeTotals, totalRows, metaRows, createOrder, buildTextReceipt, buildHtmlReceipt, download };
})();

/* ====================================================================
   Render
   ==================================================================== */
/** Clones <template> nodes and fills them with text. */
const Render = (() => {
  const config = STORE_CONFIG;
  const billing = Billing;
  const byId = (id) => document.getElementById(id);
  const clone = (templateId) => byId(templateId).content.firstElementChild.cloneNode(true);
  const slot = (node, name) => node.querySelector(`[data-slot="${name}"]`);

  /** Writes values into [data-field] nodes; a node given an empty value is removed. */
  function fill(node, values) {
    Object.entries(values).forEach(([field, value]) => {
      const target = node.matches(`[data-field="${field}"]`) ? node : node.querySelector(`[data-field="${field}"]`);
      if (value === '') target.remove();
      else target.textContent = value;
    });
    return node;
  }

  const row = ({ label, value, isGrand }) => {
    const node = fill(clone('row-template'), { label, value });
    node.classList.toggle('row--grand', Boolean(isGrand));
    return node;
  };

  /** Tags an item's buttons with its id and an accessible name. */
  function bindItem(node, id, name) {
    const verbs = { inc: 'Add one', dec: 'Remove one', remove: 'Remove all' };
    node.querySelectorAll('button[data-action]').forEach((button) => {
      button.dataset.id = id;
      button.setAttribute('aria-label', `${verbs[button.dataset.action]} ${name}`);
    });
  }

  function stepper(name, qty) {
    const node = fill(clone('stepper-template'), { qty });
    node.setAttribute('aria-label', `Quantity of ${name}`);
    node.querySelector('[data-action="inc"]').disabled = qty >= config.limits.maxQuantity;
    return node;
  }

  function card(item) {
    const node = fill(clone('card-template'), {
      name: item.name,
      description: item.description,
      price: billing.formatMoney(billing.toMinor(item.price)),
    });
    node.dataset.card = item.id;
    const img = node.querySelector('[data-image]');
    img.addEventListener('error', () => { img.src = PLACEHOLDER_IMAGE; }, { once: true });
    img.alt = item.alt;
    img.src = item.image || PLACEHOLDER_IMAGE;
    const badges = [item.category.replace(/s$/, ''), ...item.tags]; // course first, e.g. "Main"
    slot(node, 'badges').append(...badges.map((tag) => Object.assign(clone('badge-template'), { textContent: tag })));
    slot(node, 'controls').append(stepper(item.name, 0));
    bindItem(node, item.id, item.name);
    return node;
  }

  /** Swaps a card between "Add" and its stepper without rebuilding it. */
  function updateCard(node, qty) {
    node.classList.toggle('is-selected', qty > 0);
    node.querySelector('.card__add').hidden = qty > 0;
    node.querySelector('.stepper').hidden = qty === 0;
    node.querySelector('[data-field="qty"]').textContent = qty;
    node.querySelector('.stepper [data-action="inc"]').disabled = qty >= config.limits.maxQuantity;
  }

  function cartLine(line) {
    const node = fill(clone('line-template'), {
      name: line.name,
      unit: `${billing.formatMoney(line.unit)} each`,
      total: billing.formatMoney(line.total),
    });
    slot(node, 'controls').prepend(stepper(line.name, line.qty));
    bindItem(node, line.id, line.name);
    return node;
  }

  function receipt(order) {
    const { brand } = config;
    const node = fill(clone('receipt-template'), {
      brand: brand.name,
      tagline: brand.tagline,
      address: brand.address,
      phone: brand.phone,
      taxId: brand.taxId && `${brand.taxIdLabel}: ${brand.taxId}`,
      notes: order.notes && `Notes: ${order.notes}`,
      thanks: billing.isDemo(order) ? `${billing.DEMO_NOTICE}. ${brand.thanks}` : brand.thanks,
    });
    slot(node, 'meta').append(...billing.metaRows(order).map(row));
    slot(node, 'lines').append(...order.lines.map((line) => fill(clone('receipt-line-template'), {
      name: line.name,
      qty: line.qty,
      unit: billing.formatMoney(line.unit),
      total: billing.formatMoney(line.total),
    })));
    slot(node, 'totals').append(...billing.totalRows(order.totals).map(row));
    return node;
  }

  function historyEntry(order) {
    const node = fill(clone('history-template'), {
      id: order.id,
      meta: `${billing.formatDate(order.createdAt)} · ${order.payment.status} · ${billing.formatMoney(order.totals.grand)}`,
    });
    const button = node.querySelector('button');
    button.dataset.id = order.id;
    button.setAttribute('aria-label', `View bill ${order.id}`);
    return node;
  }

  const tab = (category) => {
    const node = Object.assign(clone('tab-template'), { textContent: category });
    node.dataset.category = category;
    return node;
  };

  const modeOption = ({ id }) => {
    const node = fill(clone('mode-template'), { label: id });
    node.querySelector('input').value = id;
    return node;
  };

  const methodOption = ({ id, label }) => {
    const node = fill(clone('method-template'), { label });
    node.querySelector('input').value = id;
    return node;
  };

  return { methodOption, byId, row, card, updateCard, cartLine, receipt, historyEntry, tab, modeOption };
})();

/* ====================================================================
   App
   ==================================================================== */
/** Wires state to the page: events, dialogs, checkout and drawer. */
(() => {
  const config = STORE_CONFIG;
  const billing = Billing;
  const render = Render;
  const { byId } = render;
  const menu = MENU_ITEMS.filter((item) => item.available !== false);
  const store = createStore(config, menu);
  const CONFIRM_MS = 4000;
  const CONFIRM_DELAY_MS = 900; // lets the guest see the status change

  const ui = Object.fromEntries(
    ['tabs', 'search', 'menu', 'no-results', 'result-status', 'rail', 'lines', 'cart-empty', 'details', 'modes',
      'table-field', 'table-hint', 'service', 'service-field', 'service-label', 'totals', 'error', 'clear', 'backdrop',
      'dock', 'dock-count', 'dock-total', 'bill-dialog', 'bill', 'history-dialog', 'history', 'history-empty',
      'history-count', 'print-root', 'pay-dialog', 'pay-form', 'pay-amount', 'pay-methods', 'pay-error', 'pay-submit',
      'qr', 'upi-handle', 'upi-order', 'upi-status', 'upi-timer', 'card-name', 'card-number', 'card-expiry', 'card-cvv',
      'later-ref', 'later-split']
      .map((id) => [id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), byId(id)]),
  );
  const cards = new Map(menu.map((item) => [item.id, render.card(item)]));
  const drawerMedia = window.matchMedia(config.drawerQuery);
  let openOrder = null;
  let clearTimer = 0;
  let draft = null; // order awaiting payment; the cart is kept until it is confirmed
  let upiTimer = 0;
  let billTimer = 0;

  /* ---------- Views ---------- */
  function showMenu({ category, query }) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    menu.forEach((item) => {
      const text = [item.name, item.description, item.category, ...item.tags].join(' ').toLowerCase();
      const match = (category === 'All' || item.category === category) && terms.every((t) => text.includes(t));
      cards.get(item.id).hidden = !match;
      if (match) shown += 1;
    });
    ui.noResults.hidden = shown > 0;
    ui.resultStatus.textContent = `${shown} ${shown === 1 ? 'dish' : 'dishes'} shown`;
    ui.tabs.querySelectorAll('button').forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.category === category)));
  }

  function showCart(cart) {
    const lines = billing.buildLines(menu, cart.quantities);
    const totals = billing.computeTotals(lines, cart.addService);
    const count = lines.reduce((sum, line) => sum + line.qty, 0);

    cards.forEach((node, id) => render.updateCard(node, cart.quantities[id] || 0));
    ui.lines.replaceChildren(...lines.map(render.cartLine));
    ui.totals.replaceChildren(...billing.totalRows(totals).map(render.row));
    ui.cartEmpty.hidden = count > 0;
    ui.clear.disabled = count === 0;
    ui.dockCount.textContent = `View order · ${count} ${count === 1 ? 'item' : 'items'}`;
    ui.dockTotal.textContent = billing.formatMoney(totals.grand);
  }

  function showForm(cart) {
    const { elements } = ui.details;
    const mode = config.diningModes.find((m) => m.id === cart.mode);
    elements.mode.value = cart.mode;
    // Assign only on change so the caret does not jump while typing.
    ['table', 'notes'].forEach((name) => { if (elements[name].value !== cart[name]) elements[name].value = cart[name]; });
    ui.tableField.hidden = !mode.asksForTable;
    ui.tableHint.textContent = mode.requiresTable ? '(required)' : '(optional)';
    ui.service.checked = cart.addService;
  }

  function showHistory(history) {
    ui.historyCount.textContent = history.length;
    ui.historyEmpty.hidden = history.length > 0;
    ui.history.replaceChildren(...history.map(render.historyEntry));
  }

  function refresh({ cart, filter, history }) {
    showMenu(filter);
    showCart(cart);
    showForm(cart);
    showHistory(history);
  }

  /* ---------- Cart ---------- */
  /** Re-rendering replaces buttons, so put keyboard focus back on the equivalent one. */
  function changeQuantity({ action, id }, source) {
    const inRail = ui.lines.contains(source);
    const current = store.state.cart.quantities[id] || 0;
    const next = { inc: current + 1, dec: current - 1, remove: 0 }[action];
    ui.error.textContent = '';
    disarmClear();
    store.setQuantity(id, next);

    const scope = inRail ? ui.lines : cards.get(id);
    const usable = (node) => !node.disabled && node.offsetParent;
    const same = [...scope.querySelectorAll(`[data-id="${id}"]`)];
    const target = same.find((n) => n.dataset.action === action && usable(n)) || same.find(usable)
      || (inRail ? ui.lines.querySelector('button') || ui.details.querySelector('input:checked') : null);
    target?.focus({ preventScroll: true });
  }

  function disarmClear() {
    clearTimeout(clearTimer);
    ui.clear.classList.remove('is-armed');
    ui.clear.textContent = 'Clear order';
  }

  /** First click arms the button, second click clears. */
  function clearOrder() {
    if (!ui.clear.classList.contains('is-armed')) {
      ui.clear.classList.add('is-armed');
      ui.clear.textContent = 'Confirm clear?';
      clearTimer = setTimeout(disarmClear, CONFIRM_MS);
      return;
    }
    disarmClear();
    store.clearCart();
  }

  /* ---------- Orders and receipts ---------- */
  function validate(cart) {
    if (!Object.keys(cart.quantities).length) return 'Please add at least one dish before ordering.';
    const mode = config.diningModes.find((m) => m.id === cart.mode);
    if (mode.requiresTable && !cart.table.trim()) return 'Please enter your table number.';
    return '';
  }

  /* ---------- Checkout ---------- */
  const methodId = () => ui.payForm.elements.method.value;

  function openCheckout() {
    const { cart } = store.state;
    ui.error.textContent = validate(cart);
    if (ui.error.textContent) return;
    draft = billing.createOrder(menu, cart);
    setDrawer(false);
    ui.payForm.reset();
    ui.payAmount.textContent = billing.formatMoney(draft.totals.grand);
    ui.upiHandle.textContent = config.upi.handle;
    ui.upiOrder.textContent = draft.id;
    ui.qr.innerHTML = billing.demoQr(draft.id, draft.totals.grand); // generated markup, no user text
    showMethod();
    startCountdown();
    ui.payDialog.showModal();
    ui.payForm.scrollTop = 0;
  }

  function showMethod() {
    const method = config.paymentMethods.find((m) => m.id === methodId());
    ui.payForm.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== method.id; });
    ui.paySubmit.textContent = method.action;
    ui.paySubmit.disabled = method.id === 'upi' && ui.upiStatus.dataset.state === 'expired';
    ui.payError.textContent = '';
  }

  function setUpiStatus(state, text) {
    ui.upiStatus.dataset.state = state;
    ui.upiStatus.textContent = text;
  }

  /** Counts against a deadline so a throttled background tab stays accurate. */
  function startCountdown() {
    const deadline = Date.now() + config.upi.timeoutSeconds * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      ui.upiTimer.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (left) return;
      clearInterval(upiTimer);
      setUpiStatus('expired', 'Expired: close and order again');
      showMethod();
    };
    clearInterval(upiTimer);
    setUpiStatus('pending', 'Pending');
    upiTimer = setInterval(tick, 1000);
    tick();
  }

  /** Display-only masking: groups card digits and inserts the expiry slash. */
  function maskCardInput({ target }) {
    const digits = target.value.replace(/\D/g, '');
    if (target === ui.cardNumber) target.value = digits.slice(0, 19).replace(/(.{4})(?=.)/g, '$1 ');
    if (target === ui.cardExpiry) target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}` : digits;
    if (target === ui.cardCvv) target.value = digits;
  }

  function submitPayment(event) {
    event.preventDefault();
    if (!draft) return;
    const method = methodId();
    if (method === 'card') {
      ui.payError.textContent = billing.validateCard({
        name: ui.cardName.value, number: ui.cardNumber.value, expiry: ui.cardExpiry.value, cvv: ui.cardCvv.value,
      });
      if (ui.payError.textContent) return;
    }
    const extra = method === 'later' ? { staffRef: ui.laterRef.value.trim(), split: ui.laterSplit.value.trim() } : {};
    const order = { ...draft, payment: billing.createPayment(draft, method, extra) };
    draft = null; // blocks double submission
    store.addOrder(order);
    store.clearCart();
    ui.paySubmit.disabled = true;
    clearInterval(upiTimer);
    const finish = () => {
      clearTimeout(billTimer);
      billTimer = 0;
      ui.payDialog.close();
      openBill(order);
    };
    if (method !== 'upi') { finish(); return; }
    setUpiStatus('paid', order.payment.status);
    billTimer = setTimeout(finish, CONFIRM_DELAY_MS);
    ui.payDialog.addEventListener('close', () => { if (billTimer) finish(); }, { once: true });
  }

  function closeCheckout() {
    clearInterval(upiTimer);
    draft = null;
    ui.payForm.reset(); // wipes the demo card fields
  }

  function openBill(order) {
    openOrder = order;
    const node = render.receipt(order);
    ui.bill.replaceChildren(node);
    ui.printRoot.replaceChildren(node.cloneNode(true));
    document.body.classList.add('has-bill');
    ui.billDialog.showModal();
    ui.bill.scrollTop = 0;
  }

  /** Design tokens used by the receipt, read from the page so the downloaded file matches. */
  function tokenCss() {
    const styles = getComputedStyle(document.documentElement);
    const used = `${ui.bill.innerHTML} ${billing.buildHtmlReceipt('', '', '')}`.match(/var\(--[\w-]+/g);
    const names = new Set(used.map((match) => match.slice(4)));
    return [...names].map((name) => `${name}: ${styles.getPropertyValue(name)};`).join(' ');
  }

  function downloadReceipt({ format }) {
    const name = `receipt-${openOrder.id}.${format}`;
    if (format === 'txt') {
      billing.download(name, billing.buildTextReceipt(openOrder), 'text/plain', ui.billDialog);
      return;
    }
    const title = `${config.brand.name} · ${openOrder.id}`;
    const html = billing.buildHtmlReceipt(title, ui.bill.firstElementChild.outerHTML, tokenCss());
    billing.download(name, html, 'text/html', ui.billDialog);
  }

  /* ---------- Mobile drawer ---------- */
  function setDrawer(open) {
    const wasOpen = ui.rail.classList.contains('is-open');
    const show = open && drawerMedia.matches;
    ui.rail.classList.toggle('is-open', show);
    ui.backdrop.hidden = !show;
    document.body.classList.toggle('has-drawer', show);
    ui.dock.setAttribute('aria-expanded', String(show));
    document.querySelectorAll('.header, .catalog, .dock').forEach((node) => { node.inert = show; });
    if (show) {
      ui.rail.setAttribute('role', 'dialog');
      ui.rail.setAttribute('aria-modal', 'true');
      ui.rail.querySelector('.rail__close').focus();
    } else {
      ui.rail.removeAttribute('role');
      ui.rail.removeAttribute('aria-modal');
      if (wasOpen && drawerMedia.matches) ui.dock.focus();
    }
  }

  /* ---------- Events ---------- */
  const actions = {
    inc: changeQuantity,
    dec: changeQuantity,
    remove: changeQuantity,
    clear: clearOrder,
    filter: ({ category }) => store.setFilter({ category }),
    'reset-filters': () => {
      ui.search.value = '';
      store.setFilter({ category: 'All', query: '' });
      ui.search.focus();
    },
    checkout: openCheckout,
    print: () => window.print(),
    download: downloadReceipt,
    'open-history': () => ui.historyDialog.showModal(),
    'view-order': ({ id }) => {
      ui.historyDialog.close();
      openBill(store.state.history.find((order) => order.id === id));
    },
    'close-dialog': (_, source) => source.closest('dialog').close(),
    'open-drawer': () => setDrawer(true),
    'close-drawer': () => setDrawer(false),
  };

  function bindEvents() {
    document.addEventListener('click', (event) => {
      if (event.target.matches('dialog')) event.target.close(); // click on the dimmed backdrop
      const source = event.target.closest('[data-action]');
      if (source) actions[source.dataset.action](source.dataset, source);
    });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setDrawer(false); });
    ui.search.addEventListener('input', () => store.setFilter({ query: ui.search.value }));
    ui.details.addEventListener('submit', (event) => event.preventDefault());
    ui.details.addEventListener('input', () => {
      const { mode, table, notes } = ui.details.elements;
      store.updateCart({ mode: mode.value, table: table.value, notes: notes.value });
    });
    ui.service.addEventListener('change', () => store.updateCart({ addService: ui.service.checked }));
    ui.billDialog.addEventListener('close', () => {
      document.body.classList.remove('has-bill');
      ui.printRoot.replaceChildren();
    });
    ui.payForm.addEventListener('submit', submitPayment);
    ui.payForm.addEventListener('change', (event) => { if (event.target.name === 'method') showMethod(); });
    ui.payForm.addEventListener('input', (event) => { ui.payError.textContent = ''; maskCardInput(event); });
    ui.payDialog.addEventListener('close', closeCheckout);
    drawerMedia.addEventListener('change', () => setDrawer(false));
  }

  /* ---------- Start ---------- */
  function init() {
    const { brand, limits, service } = config;
    document.title = `${brand.name} · Order`;
    document.querySelectorAll('[data-brand]').forEach((node) => { node.textContent = brand[node.dataset.brand]; });
    ui.details.elements.table.maxLength = limits.tableMaxLength;
    ui.details.elements.notes.maxLength = limits.notesMaxLength;
    ui.serviceLabel.textContent = `Add voluntary ${service.label.toLowerCase()} (${billing.formatPercent(service.rate)})`;
    ui.serviceField.hidden = service.rate === 0;
    ui.tabs.append(...['All', ...new Set(menu.map((item) => item.category))].map(render.tab));
    ui.modes.append(...config.diningModes.map(render.modeOption));
    ui.menu.append(...cards.values());
    ui.payMethods.append(...config.paymentMethods.map(render.methodOption));
    ui.payMethods.querySelector('input').defaultChecked = true;
    store.subscribe(refresh);
    bindEvents();
    refresh(store.state);
  }

  init();
})();
})();
