/* === js/render.js === */
/** Renderers: one builder per kind of element, all made from <template> nodes. */
window.CC = window.CC || {};

CC.render = (() => {
  const { config, billing } = CC;
  const { slot, createElementFromTemplate: create, tagButtons } = CC.dom;
  // Menu prices drop ".00"; bills keep full precision.
  const priceFormat = new Intl.NumberFormat(config.currency.locale, { style: 'currency', currency: config.currency.code, minimumFractionDigits: 0 });
  const price = (item) => priceFormat.format(item.price);

  const row = ({ label, value, isGrand }) => {
    const node = create('row-template', { label, value });
    node.classList.toggle('row--grand', Boolean(isGrand));
    return node;
  };

  const badge = (text, glint) => {
    const node = Object.assign(create('badge-template'), { textContent: text });
    node.classList.toggle('badge--glint', Boolean(glint));
    return node;
  };

  /** Radio or checkbox buttons. */
  const choices = (type, name, options, selected = []) => options.map(({ id, label }) => {
    const node = create('choice-template', { label });
    Object.assign(node.querySelector('input'), { type, name, value: id, checked: selected.includes(id) });
    return node;
  });

  function setImage(node, item) {
    const image = node.querySelector('[data-image]');
    image.addEventListener('error', () => { image.src = CC.placeholderImage; }, { once: true });
    image.alt = item.alt;
    image.src = item.image || CC.placeholderImage;
  }

  /** Wires a card or spotlight to its dish. */
  function bindDish(node, item) {
    setImage(node, item);
    tagButtons(node, { id: item.id }, item.name);
    return node;
  }

  function card(item) {
    const node = bindDish(create('card-template', { name: item.name, description: item.description, price: price(item) }), item);
    node.dataset.card = item.id;
    return node;
  }

  /** One slide of the highlight carousel. */
  function hero(item) {
    return bindDish(create('hero-template', { name: item.name, description: item.description, price: price(item) }), item);
  }

  /** Refreshes the badges on a card: course, tags, popularity and quantity in the cart. */
  function updateCard(node, item, { ordered, isPopular, inCart }) {
    node.classList.toggle('is-selected', inCart > 0);
    const veg = item.tags.some((tag) => tag === 'Vegetarian' || tag === 'Vegan');
    const extra = item.tags.filter((tag) => tag === 'Gluten-free' || tag === 'Seafood');
    const lead = isPopular ? `Most chosen · ${ordered}` : item.label;
    const vegBadge = veg ? badge('Veg') : null;
    vegBadge?.classList.add('badge--veg');
    slot(node, 'badges').replaceChildren(...[
      lead && badge(lead, isPopular), vegBadge, ...extra.map((tag) => badge(tag)), inCart && badge(`${inCart} in order`),
    ].filter(Boolean));
  }

  function cartLine(line) {
    const node = create('line-template', {
      name: line.name,
      details: line.details.join(' · '),
      unit: `${billing.formatMoney(line.unit)} each`,
      total: billing.formatMoney(line.total),
    });
    const stepper = create('stepper-template', { qty: line.qty });
    stepper.setAttribute('aria-label', `Quantity of ${line.name}`);
    stepper.querySelector('[data-action="inc"]').disabled = line.qty >= config.limits.maxQuantity;
    slot(node, 'controls').prepend(stepper);
    tagButtons(node, { key: line.key }, line.name);
    return node;
  }

  /** Option groups for the customise dialog, pre-selected from a cart line when editing. */
  const optionGroups = (item, custom) => (item.options || []).map((groupId) => {
    const { label, type, options } = CC.optionGroups[groupId];
    const node = create('group-template', { label });
    const priced = options.map((o) => ({
      id: type === 'one' ? o.id : `${groupId}:${o.id}`,
      label: o.price ? `${o.label} +${billing.formatMoney(billing.toMinor(o.price))}` : o.label,
    }));
    const selected = type === 'one' ? [custom?.choices[groupId] ?? options[0].id] : custom?.addons ?? [];
    slot(node, 'options').append(...choices(type === 'one' ? 'radio' : 'checkbox', groupId, priced, selected));
    return node;
  });

  function receipt(order) {
    const { brand } = config;
    const node = create('receipt-template', {
      brand: brand.name,
      tagline: brand.tagline,
      address: brand.address,
      phone: brand.phone,
      taxId: brand.taxId && `${brand.taxIdLabel}: ${brand.taxId}`,
      notes: order.notes && `Notes: ${order.notes}`,
      thanks: billing.isDemo(order) ? `${billing.DEMO_NOTICE}. ${brand.thanks}` : brand.thanks,
    });
    slot(node, 'meta').append(...billing.metaRows(order).map(row));
    slot(node, 'lines').append(...order.lines.map((line) => create('receipt-line-template', {
      name: line.name,
      details: line.details.join('\n'),
      qty: line.qty,
      unit: billing.formatMoney(line.unit),
      total: billing.formatMoney(line.total),
    })));
    slot(node, 'totals').append(...billing.totalRows(order.totals).map(row));
    return node;
  }

  function historyEntry(order) {
    const node = create('history-template', {
      id: order.id,
      meta: `${billing.formatDate(order.createdAt)} · ${order.payment.status} · ${billing.formatMoney(order.totals.grand)}`,
    });
    tagButtons(node, { id: order.id }, order.id);
    return node;
  }

  const tab = (category) => {
    const node = Object.assign(create('tab-template'), { textContent: category });
    node.dataset.category = category;
    return node;
  };

  return { row, choices, card, hero, updateCard, cartLine, optionGroups, receipt, historyEntry, tab };
})();
