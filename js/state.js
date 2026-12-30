/* === js/state.js === */
/** State: cart, customisations, filters, history and popularity counts. */
window.CC = window.CC || {};

CC.createStore = (config, menu) => {
  const { limits, storageKeys: keys, diningModes } = config;
  const items = new Map(menu.map((item) => [item.id, item]));
  const listeners = [];

  // Storage can be blocked or corrupt; the app then runs from memory.
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memory only */ }
  };

  const emptyCart = () => ({ lines: [], mode: diningModes[0].id, table: '', notes: '', addService: config.service.enabledByDefault });
  const clamp = (qty) => Math.min(Math.max(Math.trunc(qty) || 0, 0), limits.maxQuantity);

  /** Identical dish + choices + note share one cart line. */
  const lineKey = (itemId, custom) => JSON.stringify([itemId, custom.choices, [...custom.addons].sort(), custom.note]);

  /** Drops unknown options and fills defaults, so stale saved carts stay valid. */
  function cleanCustom(item, custom = {}) {
    const clean = { choices: {}, addons: [], note: String(custom.note || '').trim().slice(0, limits.itemNoteMaxLength) };
    (item.options || []).forEach((groupId) => {
      const { type, options } = CC.optionGroups[groupId];
      if (type === 'one') {
        const saved = custom.choices?.[groupId];
        clean.choices[groupId] = options.some((o) => o.id === saved) ? saved : options[0].id;
      } else {
        options.forEach((o) => {
          const id = `${groupId}:${o.id}`;
          if (custom.addons?.includes(id)) clean.addons.push(id);
        });
      }
    });
    return clean;
  }

  function insertLine(lines, itemId, custom, qty, index = lines.length) {
    const item = items.get(itemId);
    if (!item || !clamp(qty)) return;
    const clean = cleanCustom(item, custom);
    const key = lineKey(itemId, clean);
    const same = lines.find((line) => line.key === key);
    if (same) same.qty = clamp(same.qty + qty);
    else lines.splice(index, 0, { key, itemId, custom: clean, qty: clamp(qty) });
  }

  function loadCart() {
    const saved = read(keys.cart, {});
    const cart = emptyCart();
    if (Array.isArray(saved.lines)) saved.lines.forEach((l) => insertLine(cart.lines, l.itemId, l.custom, l.qty));
    if (diningModes.some((m) => m.id === saved.mode)) cart.mode = saved.mode;
    if (typeof saved.table === 'string') cart.table = saved.table.slice(0, limits.tableMaxLength);
    if (typeof saved.notes === 'string') cart.notes = saved.notes.slice(0, limits.notesMaxLength);
    if (typeof saved.addService === 'boolean') cart.addService = saved.addService;
    return cart;
  }

  const history = read(keys.history, []);
  const state = {
    cart: loadCart(),
    category: 'All',
    query: '',
    history: Array.isArray(history) ? history : [],
    popularity: read(keys.popularity, {}),
  };

  const emit = () => listeners.forEach((listener) => listener(state));
  const commit = () => { write(keys.cart, state.cart); emit(); };
  const findIndex = (key) => state.cart.lines.findIndex((line) => line.key === key);

  window.addEventListener('storage', (event) => {
    if (event.key !== keys.cart) return;
    state.cart = loadCart();
    emit();
  });

  return {
    state,
    subscribe: (listener) => listeners.push(listener),
    addLine(itemId, custom, qty = 1) { insertLine(state.cart.lines, itemId, custom, qty); commit(); },
    /** Saves an edited customisation in the same position. */
    replaceLine(key, custom) {
      const index = findIndex(key);
      if (index < 0) return;
      const [old] = state.cart.lines.splice(index, 1);
      insertLine(state.cart.lines, old.itemId, custom, old.qty, index);
      commit();
    },
    setQuantity(key, qty) {
      const index = findIndex(key);
      if (index < 0) return;
      if (clamp(qty)) state.cart.lines[index].qty = clamp(qty);
      else state.cart.lines.splice(index, 1);
      commit();
    },
    updateCart(changes) { Object.assign(state.cart, changes); commit(); },
    clearCart() { state.cart = emptyCart(); commit(); },
    setFilter(changes) { Object.assign(state, changes); emit(); },
    /** Records a confirmed order and counts its dishes toward "Most chosen". */
    completeOrder(order) {
      state.history = [order, ...state.history].slice(0, limits.historyLimit);
      order.lines.forEach(({ itemId, qty }) => { state.popularity[itemId] = (state.popularity[itemId] || 0) + qty; });
      write(keys.history, state.history);
      write(keys.popularity, state.popularity);
      state.cart = emptyCart();
      commit();
    },
  };
};
