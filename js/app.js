/* === js/app.js === */
/** App: start-up, quote ticker, event routing, checkout and receipts. */
(() => {
  const { config, billing, render } = CC;
  const { byId, bindGroupAction } = CC.dom;
  const menu = CC.menu.filter((item) => item.available !== false);
  const store = CC.createStore(config, menu);
  const dish = (id) => menu.find((item) => item.id === id);

  const ui = Object.fromEntries(
    ['quote', 'spotlight', 'hero-slide', 'hero-dots', 'tabs', 'search', 'menu', 'no-results', 'result-status', 'rail', 'lines', 'cart-empty', 'details',
      'modes', 'table-field', 'table-hint', 'service', 'service-field', 'service-label', 'totals', 'error', 'clear', 'backdrop',
      'dock', 'dock-count', 'dock-total', 'bill-dialog', 'bill', 'history-dialog', 'history', 'history-empty', 'history-count',
      'print-root', 'pay-dialog', 'pay-form', 'pay-amount', 'pay-methods', 'pay-error', 'pay-submit', 'qr', 'upi-handle',
      'upi-order', 'upi-status', 'upi-timer', 'upi-paid', 'card-name', 'card-number', 'card-expiry', 'card-cvv', 'later-ref',
      'later-split', 'custom-dialog', 'custom-form', 'custom-title', 'custom-groups', 'custom-submit', 'toast']
      .map((id) => [id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), byId(id)]),
  );
  const cards = new Map(menu.map((item) => [item.id, render.card(item)]));
  const featured = menu.filter((item) => item.highlight).sort((a, b) => (b.hero || 0) - (a.hero || 0));
  let heroIndex = 0;

  const icon = (name) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    svg.setAttribute('class', 'ic');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  };

  function showHero(index) {
    if (!featured.length) return;
    heroIndex = (index + featured.length) % featured.length;
    ui.heroSlide.replaceChildren(render.hero(featured[heroIndex]));
    [...ui.heroDots.children].forEach((dot, i) => dot.setAttribute('aria-current', String(i === heroIndex)));
  }

  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('[data-action="toggle-theme"]').setAttribute('aria-pressed', String(dark));
    try { localStorage.setItem(config.themeKey, dark ? 'dark' : 'light'); } catch { /* not saved */ }
  }
  const drawerMedia = window.matchMedia(config.drawerQuery);
  let editing = null; // { itemId, key? } while the customise dialog is open
  let draft = null; // order awaiting payment; the cart is kept until it is confirmed
  let openOrder = null;
  let upiTimer = 0;
  let clearTimer = 0;
  let toastTimer = 0;

  /* ---------- Feedback and quotes ---------- */
  function toast(message) {
    // Inside an open dialog, otherwise the dialog would cover it.
    (document.querySelector('dialog[open]') || document.body).append(ui.toast);
    ui.toast.textContent = message;
    ui.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), config.timing.toastMs);
  }

  let quoteIndex = Math.floor(Math.random() * CC.quotes.length); // different on each refresh

  function showQuote(step = 0) {
    quoteIndex = (quoteIndex + step) % CC.quotes.length;
    ui.quote.textContent = CC.quotes[quoteIndex];
    ui.quote.classList.remove('is-fresh');
    void ui.quote.offsetWidth; // restarts the CSS animation
    ui.quote.classList.add('is-fresh');
  }

  /** Auto-rotation pauses on hover or focus and stays off for reduced-motion users. */
  function startQuotes() {
    showQuote();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    setInterval(() => {
      if (!still.matches && !ui.quote.parentElement.matches(':hover, :focus-visible')) showQuote(1);
    }, config.quotes.intervalMs);
  }

  /* ---------- Views ---------- */
  function showMenu({ category, query, popularity, cart }) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const count = (id) => popularity[id] || 0;
    const ranked = [...menu].sort((a, b) => count(b.id) - count(a.id)); // stable: ties keep menu order
    const popular = new Set(ranked.filter((i) => count(i.id) >= config.popular.minOrders).slice(0, config.popular.badgeCount).map((i) => i.id));
    let shown = 0;

    ranked.forEach((item, position) => {
      const node = cards.get(item.id);
      const text = [item.name, item.description, item.category, ...item.tags].join(' ').toLowerCase();
      const match = (category === 'All' || item.category === category) && terms.every((t) => text.includes(t));
      const inCart = cart.lines.reduce((sum, l) => sum + (l.itemId === item.id ? l.qty : 0), 0);
      node.hidden = !match;
      render.updateCard(node, item, { ordered: count(item.id), isPopular: popular.has(item.id), inCart });
      if (ui.menu.children[position] !== node) ui.menu.insertBefore(node, ui.menu.children[position] || null);
      if (match) shown += 1;
    });

    ui.spotlight.hidden = !featured.length || category !== 'All' || terms.length > 0;
    ui.noResults.hidden = shown > 0;
    ui.resultStatus.textContent = `${shown} ${shown === 1 ? 'dish' : 'dishes'} shown`;
    ui.tabs.querySelectorAll('button').forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.category === category)));
  }

  function showCart(cart) {
    const lines = billing.buildLines(menu, cart.lines);
    const totals = billing.computeTotals(lines, cart.addService);
    const count = lines.reduce((sum, line) => sum + line.qty, 0);
    ui.lines.replaceChildren(...lines.map(render.cartLine));
    ui.totals.replaceChildren(...billing.totalRows(totals).map(render.row));
    ui.cartEmpty.hidden = count > 0;
    ui.totals.hidden = count === 0;
    ui.serviceField.hidden = count === 0 || config.service.rate === 0;
    ui.clear.disabled = count === 0;
    ui.dockCount.textContent = `View order · ${count} ${count === 1 ? 'item' : 'items'}`;
    ui.dockTotal.textContent = billing.formatMoney(totals.grand);
  }

  function showForm(cart) {
    const { elements } = ui.details;
    const mode = config.diningModes.find((m) => m.id === cart.mode);
    elements.mode.value = cart.mode;
    ['table', 'notes'].forEach((name) => { if (elements[name].value !== cart[name]) elements[name].value = cart[name]; });
    ui.tableField.hidden = !mode.asksForTable;
    ui.tableHint.textContent = mode.requiresTable ? '(required)' : '(optional)';
    ui.service.checked = cart.addService;
  }

  function refresh(state) {
    showMenu(state);
    showCart(state.cart);
    showForm(state.cart);
    ui.historyCount.textContent = state.history.length;
    ui.historyEmpty.hidden = state.history.length > 0;
    ui.history.replaceChildren(...state.history.map(render.historyEntry));
  }

  /* ---------- Cart and customisation ---------- */
  /** Cart rows are rebuilt on change, so keyboard focus is put back afterwards. */
  function changeLine(key, action) {
    const line = store.state.cart.lines.find((l) => l.key === key);
    store.setQuantity(key, { inc: line.qty + 1, dec: line.qty - 1, remove: 0 }[action]);
    const same = [...ui.lines.querySelectorAll('button')].find((b) => b.dataset.key === key && b.dataset.action === action && !b.disabled);
    (same || ui.lines.querySelector('button:not(:disabled)') || ui.details.querySelector('input:checked'))?.focus({ preventScroll: true });
  }

  function addDish(id, custom) {
    store.addLine(id, custom);
    ui.error.textContent = '';
    toast(`${dish(id).name} added`);
  }

  function openCustomise(itemId, key) {
    const item = dish(itemId);
    const custom = store.state.cart.lines.find((l) => l.key === key)?.custom;
    editing = { itemId, key };
    ui.customForm.reset();
    ui.customTitle.textContent = item.name;
    ui.customGroups.replaceChildren(...render.optionGroups(item, custom));
    ui.customForm.elements.note.value = custom?.note || '';
    updateCustomPrice();
    ui.customDialog.showModal();
  }

  function readCustom() {
    const data = new FormData(ui.customForm);
    const custom = { choices: {}, addons: [], note: String(data.get('note')).trim() };
    (dish(editing.itemId).options || []).forEach((groupId) => {
      if (CC.optionGroups[groupId].type === 'one') custom.choices[groupId] = data.get(groupId);
      else custom.addons.push(...data.getAll(groupId));
    });
    return custom;
  }

  function updateCustomPrice() {
    const { unit } = billing.computeLineTotal(dish(editing.itemId), readCustom(), 1);
    ui.customSubmit.textContent = `${editing.key ? 'Save changes' : 'Add to order'} · ${billing.formatMoney(unit)}`;
  }

  function saveCustom(event) {
    event.preventDefault();
    const { itemId, key } = editing;
    const custom = readCustom();
    ui.customDialog.close();
    if (!key) { addDish(itemId, custom); return; }
    store.replaceLine(key, custom);
    toast(`${dish(itemId).name} updated`);
  }

  function disarmClear() {
    clearTimeout(clearTimer);
    ui.clear.classList.remove('is-armed');
    ui.clear.lastElementChild.textContent = 'Clear order';
  }

  /** First click arms the button, second click clears. */
  function clearOrder() {
    if (!ui.clear.classList.contains('is-armed')) {
      ui.clear.classList.add('is-armed');
      ui.clear.lastElementChild.textContent = 'Confirm clear?';
      clearTimer = setTimeout(disarmClear, config.timing.confirmMs);
      return;
    }
    disarmClear();
    store.clearCart();
  }

  /* ---------- Checkout ---------- */
  const methodId = () => ui.payForm.elements.method.value;

  function validate(cart) {
    if (!cart.lines.length) return 'Please add at least one dish before ordering.';
    const mode = config.diningModes.find((m) => m.id === cart.mode);
    if (mode.requiresTable && !cart.table.trim()) return 'Please enter your table number.';
    return '';
  }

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
    startCountdown();
    showMethod();
    ui.payDialog.showModal();
    ui.payForm.scrollTop = 0;
  }

  function showMethod() {
    const method = config.paymentMethods.find((m) => m.id === methodId());
    ui.payForm.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== method.id; });
    ui.paySubmit.textContent = method.action;
    ui.paySubmit.disabled = method.id === 'upi' && !ui.upiPaid.checked;
    ui.payError.textContent = '';
  }

  function simulatePayment() {
    setUpiStatus(ui.upiPaid.checked ? 'paid' : 'pending', ui.upiPaid.checked ? 'Paid (Demo)' : 'Pending');
    if (ui.upiPaid.checked) { clearInterval(upiTimer); toast('Demo payment received'); }
    showMethod();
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
      ui.upiPaid.checked = false;
      ui.upiPaid.disabled = true;
      showMethod();
    };
    clearInterval(upiTimer);
    ui.upiPaid.disabled = false;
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
    if (!draft || ui.paySubmit.disabled) return;
    const method = methodId();
    if (method === 'card') {
      ui.payError.textContent = billing.validateCard({
        name: ui.cardName.value, number: ui.cardNumber.value, expiry: ui.cardExpiry.value, cvv: ui.cardCvv.value,
      });
      if (ui.payError.textContent) return;
    }
    const extra = method === 'later' ? { staffRef: ui.laterRef.value.trim(), split: ui.laterSplit.value.trim() } : {};
    const order = { ...draft, payment: billing.createPayment(draft, method, extra) };
    store.completeOrder(order);
    ui.payDialog.close();
    openBill(order);
    toast(`Order placed · ${order.payment.status}`);
  }

  function closeCheckout() {
    clearInterval(upiTimer);
    draft = null;
    ui.payForm.reset(); // wipes the demo card fields
  }

  /* ---------- Bill and receipts ---------- */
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
    // Read the light values even in Cellar Dark, so saved receipts stay readable.
    const root = document.documentElement;
    const theme = root.dataset.theme;
    root.dataset.theme = 'light';
    const styles = getComputedStyle(root);
    const used = `${ui.bill.innerHTML} ${billing.buildHtmlReceipt('', '', '')}`.match(/var\(--[\w-]+/g);
    const names = new Set(used.map((match) => match.slice(4)));
    const css = [...names].map((name) => `${name}: ${styles.getPropertyValue(name)};`).join(' ');
    root.dataset.theme = theme;
    return css;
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
  const clickActions = {
    'show-menu': () => { setDrawer(false); window.scrollTo({ top: 0 }); },
    'show-orders': () => {
      if (drawerMedia.matches) { setDrawer(true); return; }
      window.scrollTo({ top: 0 });
      ui.rail.classList.remove('is-flash');
      void ui.rail.offsetWidth;
      ui.rail.classList.add('is-flash');
      ui.rail.querySelector('input:checked')?.focus({ preventScroll: true });
    },
    'toggle-theme': () => setTheme(document.documentElement.dataset.theme !== 'dark'),
    'hero-step': ({ step }) => showHero(heroIndex + Number(step)),
    'hero-dot': ({ index }) => showHero(Number(index)),
    add: ({ id }) => addDish(id),
    customize: ({ id }) => openCustomise(id),
    edit: ({ key }) => openCustomise(store.state.cart.lines.find((l) => l.key === key).itemId, key),
    inc: ({ key }) => changeLine(key, 'inc'),
    dec: ({ key }) => changeLine(key, 'dec'),
    remove: ({ key }) => changeLine(key, 'remove'),
    clear: clearOrder,
    filter: ({ category }) => store.setFilter({ category }),
    'reset-filters': () => {
      ui.search.value = '';
      store.setFilter({ category: 'All', query: '' });
      ui.search.focus();
    },
    'next-quote': () => showQuote(1),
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
    bindGroupAction(document, 'click', 'action', clickActions);
    bindGroupAction(document, 'change', 'change', {
      simulate: simulatePayment,
      service: () => store.updateCart({ addService: ui.service.checked }),
    });
    document.addEventListener('click', (event) => { if (event.target.matches('dialog')) event.target.close(); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setDrawer(false); });
    ui.search.addEventListener('input', () => store.setFilter({ query: ui.search.value }));
    ui.details.addEventListener('submit', (event) => event.preventDefault());
    ui.details.addEventListener('input', () => {
      const { mode, table, notes } = ui.details.elements;
      store.updateCart({ mode: mode.value, table: table.value, notes: notes.value });
    });
    ui.customForm.addEventListener('input', updateCustomPrice);
    ui.customForm.addEventListener('submit', saveCustom);
    ui.payForm.addEventListener('submit', submitPayment);
    ui.payForm.addEventListener('change', (event) => { if (event.target.name === 'method') showMethod(); });
    ui.payForm.addEventListener('input', (event) => { ui.payError.textContent = ''; maskCardInput(event); });
    ui.payDialog.addEventListener('close', closeCheckout);
    ui.billDialog.addEventListener('close', () => {
      document.body.classList.remove('has-bill');
      ui.printRoot.replaceChildren();
    });
    drawerMedia.addEventListener('change', () => setDrawer(false));
  }

  /* ---------- Start ---------- */
  function init() {
    const { brand, limits, service } = config;
    document.title = `${brand.name} · Order`;
    document.querySelectorAll('[data-brand]').forEach((node) => { node.textContent = brand[node.dataset.brand]; });
    ui.details.elements.table.maxLength = limits.tableMaxLength;
    ui.details.elements.notes.maxLength = limits.notesMaxLength;
    ui.customForm.elements.note.maxLength = limits.itemNoteMaxLength;
    ui.serviceLabel.textContent = `Add voluntary ${service.label.toLowerCase()} (${billing.formatPercent(service.rate)})`;
    ui.serviceField.hidden = service.rate === 0;
    ui.tabs.append(render.tab('All'), ...config.categories.map(({ id, icon: name }) => {
      const tab = render.tab(id);
      tab.prepend(icon(name));
      return tab;
    }));
    ui.modes.append(...render.choices('radio', 'mode', config.diningModes));
    ui.modes.querySelectorAll('.btn').forEach((button, i) => button.prepend(icon(i ? 'bag' : 'table')));
    ui.payMethods.append(...render.choices('radio', 'method', config.paymentMethods));
    ui.payMethods.querySelector('input').defaultChecked = true;
    ui.heroDots.append(...featured.map((item, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      Object.assign(dot.dataset, { action: 'hero-dot', index });
      dot.setAttribute('aria-label', `Show ${item.name}`);
      return dot;
    }));
    showHero(0);
    let saved = null;
    try { saved = localStorage.getItem(config.themeKey); } catch { /* default */ }
    setTheme(saved === 'dark');
    ui.menu.append(...cards.values());
    store.subscribe(refresh);
    bindEvents();
    refresh(store.state);
    startQuotes();
  }

  init();
})();
