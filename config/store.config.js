/* === config/store.config.js === */
/** Store settings: brand, money, charges, payments and behaviour. */
window.CC = window.CC || {};

CC.config = {
  // Blank address, phone and taxId are not printed.
  brand: { name: 'Cosy Corner', tagline: 'Table & Cellar', mark: 'C', address: '', phone: '', taxId: '', taxIdLabel: 'GSTIN', thanks: 'Thank you for dining with us.' },
  currency: { code: 'INR', locale: 'en-IN' },
  // India: a service charge may not be added by default (CCPA guidelines), so guests opt in.
  service: { label: 'Service charge', rate: 0.10, enabledByDefault: false },
  tax: { label: 'GST', rate: 0.05, splitInto: ['CGST', 'SGST'], appliesToService: true },
  diningModes: [
    { id: 'Dine-In', label: 'Dine-In', asksForTable: true, requiresTable: false },
    { id: 'Takeaway', label: 'Takeaway', asksForTable: false, requiresTable: false },
  ],
  // Demo values only. `status` is printed on the bill; `action` labels the confirm button.
  paymentMethods: [
    { id: 'upi', label: 'QR / UPI (Dummy)', status: 'Paid (Demo)', action: 'Confirm order', refPrefix: 'UPI-DEMO' },
    { id: 'card', label: 'Card (Dummy)', status: 'Paid (Demo)', action: 'Pay with demo card', refPrefix: 'CARD-DEMO' },
    { id: 'cash', label: 'Cash at Counter / Table', status: 'Unpaid / Cash', action: 'Place order, pay cash', refPrefix: 'CASH' },
    { id: 'later', label: 'Pay Later / Split Note', status: 'Unpaid / Pay later', action: 'Place order, pay later', refPrefix: 'LATER' },
  ],
  upi: { handle: 'cosycorner@demo', timeoutSeconds: 300 },
  quotes: { intervalMs: 7000 },
  popular: { badgeCount: 3, minOrders: 1 },
  limits: { maxQuantity: 99, historyLimit: 15, tableMaxLength: 8, notesMaxLength: 300, itemNoteMaxLength: 100 },
  timing: { toastMs: 2400, confirmMs: 4000 },
  orderId: { prefix: 'CC' },
  receipt: { textWidth: 42 },
  storageKeys: { cart: 'cosyCorner.cart.v4', history: 'cosyCorner.history.v4', popularity: 'cosyCorner.popularity.v1' },
  categories: [ // tab order and icons
    { id: 'Small Plates', icon: 'leaf' }, { id: 'Mains', icon: 'cloche' }, { id: 'Cellar', icon: 'glass' }, { id: 'Desserts', icon: 'cake' },
  ],
  themeKey: 'cosyCorner.theme',
  drawerQuery: '(max-width: 960px)', // keep in step with css/layout.css
};
