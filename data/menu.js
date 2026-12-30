/* === data/menu.js === */
/**
 * Menu catalog.
 * Item: { id (unique, permanent), category, name, price (major units), tags, description,
 *         image (URL or ART.x), alt, options? (keys of CC.optionGroups),
 *         highlight? (the Chef's Highlight; first one wins), available? (false hides) }
 * Category tabs are generated in order of first appearance.
 */
window.CC = window.CC || {};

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

CC.placeholderImage = table(oval(160, 100, 80, 62, '#FBF8F2') + stroke('M140 74v52M132 74v18q8 10 16 0V74M182 126V74q-18 14-10 34h10', '#9C7A47', 4));

/**
 * Customisation groups, shared by any dish that lists their key in `options`.
 * type 'one' = pick exactly one (first is the default); 'many' = optional add-ons.
 * `price` is extra, in major currency units.
 */
const choice = (id, label, price = 0) => ({ id, label, price });

CC.optionGroups = {
  spice: { label: 'Spice level', type: 'one', options: [choice('regular', 'Regular'), choice('mild', 'Mild'), choice('hot', 'Extra hot')] },
  sweetness: { label: 'Sweetness', type: 'one', options: [choice('regular', 'Regular'), choice('less', 'Less sweet'), choice('none', 'Unsweetened')] },
  roast: { label: 'Roast', type: 'one', options: [choice('medium', 'Medium'), choice('light', 'Light'), choice('dark', 'Dark')] },
  milk: { label: 'Milk', type: 'one', options: [choice('black', 'No milk'), choice('dairy', 'Dairy', 40), choice('oat', 'Oat', 90), choice('almond', 'Almond', 90)] },
  milk_tea: { label: 'On the side', type: 'one', options: [choice('none', 'Nothing'), choice('lemon', 'Lemon'), choice('dairy', 'Dairy milk', 40)] },
  base: { label: 'Base', type: 'one', options: [choice('soda', 'Soda'), choice('tonic', 'Tonic', 60)] },
  extras_soup: { label: 'Add-ons', type: 'many', options: [choice('sourdough', 'Sourdough toast', 150), choice('truffle_oil', 'Truffle oil', 180)] },
  extras_main: { label: 'Add-ons', type: 'many', options: [choice('truffle', 'Shaved black truffle', 650), choice('greens', 'Charred greens', 280), choice('mash', 'Pommes purée', 250)] },
  extras_dessert: { label: 'Add-ons', type: 'many', options: [choice('ice_cream', 'Vanilla bean ice cream', 220), choice('berries', 'Fresh berries', 190)] },
};


CC.menu = [
  { id: 't1', image: PHOTO.tartine, alt: 'Burrata and fig tartine on a ceramic plate', category: 'Small Plates', name: 'Burrata & Fig Tartine', price: 480, label: 'Popular', tags: ['Vegetarian'],
    description: 'Sourdough levain, roasted black mission figs, aged balsamic glaze.' },
  { id: 'r1', options: ['spice', 'extras_main'], highlight: true, image: PHOTO.ragu, alt: 'Bowl of pappardelle with lamb ragu', category: 'Mains', name: 'Slow-Braised Lamb Ragu', price: 790, label: 'Signature', tags: [],
    description: 'Hand-cut pappardelle, rosemary jus, 24-month Parmigiano Reggiano.' },
  { id: 'ti', options: ['sweetness', 'extras_dessert'], highlight: true, image: PHOTO.tiramisu, alt: 'Tiramisu in a stemmed glass', category: 'Desserts', name: 'Espresso Tiramisu', price: 390, label: 'Cellar Sweet', tags: [],
    description: 'Single-origin espresso savoiardi, whipped mascarpone, dark Valrhona cocoa.' },
  { id: 'tb', highlight: true, hero: 1, image: PHOTO.toast, alt: 'Brioche toast topped with mascarpone and shaved black truffle', category: 'Small Plates', name: 'Truffle Brioche Toast', price: 540, tags: ['Vegetarian'],
    description: 'Whipped mascarpone, shaved black truffle, and warm sea-salt brioche finished with thyme honey.' },
  { id: 's1', image: ART.burrata, alt: 'Illustration: Burrata on a plate with tomatoes and basil', category: 'Small Plates', name: 'Burrata & Heirloom Tomato', price: 950, tags: ['Vegetarian', 'Gluten-free'],
    description: 'Creamy burrata, slow-roasted tomatoes, basil oil and aged balsamic.' },
  { id: 's2', options: ['extras_soup'], image: ART.veloute, alt: 'Illustration: Bowl of mushroom soup with a swirl of cream', category: 'Small Plates', name: 'Wild Mushroom Velouté', price: 750, tags: ['Vegetarian'],
    description: 'Porcini and chestnut mushroom soup finished with truffle cream and chive.' },
  { id: 's3', options: ['spice'], image: ART.scallops, alt: 'Illustration: Three seared scallops on a plate', category: 'Small Plates', name: 'Seared Hokkaido Scallops', price: 1650, tags: ['Seafood'],
    description: 'Cauliflower silk, brown butter, golden raisins and caper.' },
  { id: 's4', image: ART.parfait, alt: 'Illustration: Parfait with toasted brioche and jelly', category: 'Small Plates', name: 'Chicken Liver Parfait', price: 850, tags: ['Chef’s choice'],
    description: 'Port jelly, pickled shallot and warm toasted brioche.' },
  { id: 'm1', options: ['spice', 'extras_main'], image: ART.risotto, alt: 'Illustration: Risotto topped with black truffle', category: 'Mains', name: 'Black Truffle Risotto', price: 1850, tags: ['Vegetarian', 'Signature'],
    description: 'Aged carnaroli, Parmigiano-Reggiano and shaved black truffle.' },
  { id: 'm2', options: ['spice', 'extras_main'], image: ART.lobster, alt: 'Illustration: Lobster tail on saffron sauce', category: 'Mains', name: 'Butter-Poached Lobster', price: 3800, tags: ['Seafood', 'Signature'],
    description: 'Saffron beurre blanc, fennel confit and sea herbs.' },
  { id: 'm3', options: ['spice', 'extras_main'], image: ART.lamb, alt: 'Illustration: Three lamb cutlets with mash and carrot', category: 'Mains', name: 'Herb-Crusted Lamb Rack', price: 2950, tags: ['Chef’s choice'],
    description: 'Pommes purée, glazed baby carrots and rosemary jus.' },
  { id: 'm4', options: ['spice', 'extras_main'], image: ART.duck, alt: 'Illustration: Duck leg on lentils with greens', category: 'Mains', name: 'Confit Duck Leg', price: 2250, tags: ['Gluten-free'],
    description: 'Puy lentils, orange-scented jus and bitter greens.' },
  { id: 'm5', options: ['spice', 'extras_main'], image: ART.wellington, alt: 'Illustration: Two slices of celeriac Wellington', category: 'Mains', name: 'Roasted Celeriac Wellington', price: 1550, tags: ['Vegan'],
    description: 'Mushroom duxelles, golden pastry and red wine-style shallot reduction.' },
  { id: 'd1', options: ['sweetness', 'extras_dessert'], image: ART.fondant, alt: 'Illustration: Chocolate fondant with vanilla ice cream', category: 'Desserts', name: 'Valrhona Chocolate Fondant', price: 850, tags: ['Vegetarian'],
    description: 'Molten dark chocolate with Madagascar vanilla bean ice cream.' },
  { id: 'd2', options: ['sweetness'], image: ART.brulee, alt: 'Illustration: Crème brûlée with berries', category: 'Desserts', name: 'Vanilla Crème Brûlée', price: 700, tags: ['Gluten-free'],
    description: 'Silken custard beneath a thin, crackling caramel.' },
  { id: 'd3', options: ['extras_dessert'], image: ART.citron, alt: 'Illustration: Slice of lemon tart with meringue', category: 'Desserts', name: 'Tarte au Citron', price: 750, tags: ['Vegetarian'],
    description: 'Sharp lemon curd, sablé pastry and torched meringue.' },
  { id: 'b1', options: ['sweetness', 'milk_tea'], image: ART.darjeeling, alt: 'Illustration: Cup of amber Darjeeling tea', category: 'Cellar', name: 'Darjeeling First Flush', price: 450, tags: ['Hot', 'Vegan'],
    description: 'Single-estate leaves, served by the pot.' },
  { id: 'b2', options: ['roast', 'sweetness', 'milk'], image: ART.pourover, alt: 'Illustration: Cup of black coffee', category: 'Cellar', name: 'Single-Origin Pour Over', price: 500, tags: ['Hot', 'Vegan'],
    description: 'Hand-brewed coffee with notes of cacao and stone fruit.' },
  { id: 'b3', options: ['sweetness', 'base'], image: ART.spritz, alt: 'Illustration: Sparkling spritz with a lemon slice', category: 'Cellar', name: 'Yuzu & Elderflower Spritz', price: 650, tags: ['Zero-proof', 'Vegan'],
    description: 'Sparkling, floral and bright, with a twist of citrus.' },
  { id: 'b4', image: ART.water, alt: 'Illustration: Bottle and glass of mineral water', category: 'Cellar', name: 'Sparkling Mineral Water', price: 400, tags: ['750 ml'],
    description: 'Chilled, with lemon on request.' },
];
