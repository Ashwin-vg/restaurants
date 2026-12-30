/* === js/dom.js === */
/** Reusable DOM helpers: lookup, templates, event routing. */
window.CC = window.CC || {};

CC.dom = (() => {
  const byId = (id) => document.getElementById(id);

  /** Clones a <template> and writes text into its [data-field] nodes; empty values remove the node. */
  function createElementFromTemplate(templateId, fields = {}) {
    const node = byId(templateId).content.firstElementChild.cloneNode(true);
    Object.entries(fields).forEach(([name, value]) => {
      const selector = `[data-field="${name}"]`;
      const target = node.matches(selector) ? node : node.querySelector(selector);
      if (value === '') target.remove();
      else target.textContent = value;
    });
    return node;
  }

  const slot = (node, name) => node.querySelector(`[data-slot="${name}"]`);

  /**
   * One delegated listener for a group of elements.
   * <button data-action="inc" data-key="x"> calls handlers.inc(dataset, element).
   * @param {Element|Document} root
   * @param {string} eventName  e.g. 'click' or 'change'
   * @param {string} attribute  data attribute holding the handler name, e.g. 'action'
   * @param {Object<string, function(DOMStringMap, Element, Event): void>} handlers
   */
  function bindGroupAction(root, eventName, attribute, handlers) {
    root.addEventListener(eventName, (event) => {
      const source = event.target.closest(`[data-${attribute}]`);
      if (source) handlers[source.dataset[attribute]]?.(source.dataset, source, event);
    });
  }

  /** Sets the same data attributes on every button under a node. */
  function tagButtons(node, data, label) {
    node.querySelectorAll('button[data-action]').forEach((button) => {
      Object.assign(button.dataset, data);
      if (label) button.setAttribute('aria-label', `${button.dataset.verb || button.textContent} ${label}`);
    });
  }

  return { byId, slot, createElementFromTemplate, bindGroupAction, tagButtons };
})();
