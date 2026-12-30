/* === js/billing.js === */
/** Billing: money, pricing, totals, orders, dummy QR, receipt files. */
window.CC = window.CC || {};

CC.billing = (() => {
  const { config } = CC;
  const { code, locale } = config.currency;
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: code });
  const MINOR_PER_MAJOR = 10 ** currency.resolvedOptions().maximumFractionDigits;

  /** Converts a menu price to integer minor units (paise, cents) to avoid float drift. */
  const toMinor = (amount) => Math.round(amount * MINOR_PER_MAJOR);
  /** Formats integer minor units as currency. */
  const formatMoney = (minor) => currency.format(minor / MINOR_PER_MAJOR);
  const formatPercent = (rate) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(rate);
  const formatDate = (iso) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

  /**
   * The one place a cart line is priced: (base + choices + add-ons) x quantity.
   * @returns {{ unit: number, total: number, details: string[] }} minor units, plus option text.
   */
  function computeLineTotal(item, custom, qty) {
    const picked = [];
    (item.options || []).forEach((groupId) => {
      const { label, type, options } = CC.optionGroups[groupId];
      options.forEach((option, index) => {
        const chosen = type === 'one' ? custom.choices[groupId] === option.id : custom.addons.includes(`${groupId}:${option.id}`);
        if (!chosen) return;
        const isDefault = type === 'one' && index === 0;
        picked.push({ price: toMinor(option.price), text: isDefault ? '' : `${type === 'one' ? `${label}: ` : '+ '}${option.label}` });
      });
    });
    const unit = picked.reduce((sum, p) => sum + p.price, toMinor(item.price));
    const details = picked.map((p) => p.text).filter(Boolean);
    if (custom.note) details.push(`Note: ${custom.note}`);
    return { unit, total: unit * qty, details };
  }

  /** Priced snapshot of the cart, in the order dishes were added. */
  const buildLines = (menu, cartLines) => cartLines.map(({ key, itemId, custom, qty }) => {
    const item = menu.find((m) => m.id === itemId);
    return { key, itemId, name: item.name, qty, ...computeLineTotal(item, custom, qty) };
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
    const lines = buildLines(menu, cart.lines);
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
      ...order.lines.flatMap((line) => [...wrap(line.name, width), ...line.details.flatMap((d) => wrap(d, width - 2).map((t) => `  ${t}`)), ...pair(`  ${line.qty} x ${formatMoney(line.unit)}`, formatMoney(line.total))]),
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

  return {
    toMinor, formatMoney, formatPercent, formatDate, computeLineTotal, buildLines, computeTotals, totalRows, metaRows,
    createOrder, createPayment, demoQr, validateCard, isDemo, DEMO_NOTICE, buildTextReceipt, buildHtmlReceipt, download,
  };
})();
