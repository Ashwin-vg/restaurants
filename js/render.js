/** Renderers: one builder per kind of element, all made from <template> nodes. */
window.CC = window.CC || {};

CC.render = (() => {
  const { config, billing } = CC;
  const { slot, createElementFromTemplate: create, tagButtons } = CC.dom;
  const price = (item) => billing.formatMoney(billing.toMinor(item.price));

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
    if (!item.options) node.querySelector('[data-action="customize"]').textContent = 'Add note';
    tagButtons(node, { id: item.id }, item.name);
    return node;
  }

  function card(item) {
    const node = bindDish(create('card-template', { name: item.name, description: item.description, price: price(item) }), item);
    node.dataset.card = item.id;
    return node;
  }

  /** The highlight reuses the card template, laid out wide. */
  function spotlight(item) {
    const node = card(item);
    delete node.dataset.card;
    const body = document.createElement('div');
    body.className = 'spotlight__body';
    body.append(badge('Chef’s highlight', true), ...[...node.children].slice(1));
    body.querySelector('.card__title').classList.add('spotlight__title');
    const wrapper = document.createElement('div');
    wrapper.className = 'card spotlight';
    wrapper.append(node.querySelector('[data-image]'), body);
    return wrapper;
  }

  /** Refreshes the badges on a card: course, tags, popularity and quantity in the cart. */
  function updateCard(node, item, { ordered, isPopular, inCart }) {
    node.classList.toggle('is-selected', inCart > 0);
    slot(node, 'badges').replaceChildren(
      ...(isPopular ? [badge(`Most chosen · ${ordered} ordered`, true)] : []),
      ...(inCart ? [badge(`${inCart} in order`)] : []),
      ...[item.category.replace(/s$/, ''), ...item.tags].map((tag) => badge(tag)),
    );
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

  return { row, choices, card, spotlight, updateCard, cartLine, optionGroups, receipt, historyEntry, tab };
})();
