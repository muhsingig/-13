// Stickler — all brand content lives here. Edit this file to change flavours, copy and prices.

export const BRAND = {
  name: 'Stickler',
  legal: 'Stickler Frozen Co.',
  tagline: 'Seriously fruity pops. Silly sticks.',
  city: 'Portland, Oregon',
  currency: 'USD',
};

export const PRICING = {
  box: 12,            // one flavour, box of 4 pops
  bundleSize: 3,      // boxes in the mix-and-match set
  bundlePrice: 30,    // instead of 3 × $12
  freeShipping: 40,
  promoCode: 'FIRSTLICK',
  promoPct: 15,
};

// every code the cart accepts (percent off). The Lucky Stick game hands these out.
export const PROMOS = { FIRSTLICK: 15, BRAINFREEZE: 10, POPSTAR: 20 };
export const LUCKY_STICKS = [
  { code: 'BRAINFREEZE', pct: 10, line: 'Brain freeze!' },
  { code: 'FIRSTLICK', pct: 15, line: 'Nice pull.' },
  { code: 'POPSTAR', pct: 20, line: 'Jackpot stick!' },
];

// the "vote for flavour No. 6" poll (base counts are made up)
export const VOTE = [
  { id: 'yuzu-sesame', name: 'Yuzu Sesame', color: '#F1D24A', base: 412, note: 'Sharp citrus, toasted sesame brittle' },
  { id: 'cold-brew-caramel', name: 'Cold Brew Caramel', color: '#9A6A45', base: 538, note: 'Coffee ice cream, burnt caramel ripple' },
  { id: 'watermelon-lime', name: 'Watermelon Lime Salt', color: '#F06C7A', base: 471, note: 'Juicy, salty, a little sour' },
];

// extra stick jokes for the "another one" button
export const EXTRA_JOKES = [
  ['Why do pops never argue?', 'They always keep their cool.'],
  ["What's a snowman's favourite snack?", 'Ice Krispies.'],
  ['Why did the pop dump the cone?', 'It needed space to chill.'],
  ['How do pops keep in touch?', 'Cold calls, mostly.'],
  ['What did the stick say to the pop?', "I've got your back. Well, your bottom."],
  ['Why is the freezer so popular?', 'It only invites cool people.'],
  ['What do you call a pop that tells lies?', 'A fib-sicle.'],
];

// Ingredient types are built procedurally in js/pop3d.js
export const FLAVOURS = [
  {
    id: 'mango-chilli',
    name: 'Mango Chilli',
    lines: ['Mango', 'Chilli'],
    bg: '#F4A63E',
    deep: '#B86F2A',
    card: '#F6B451',
    pop: '#FF9414',
    dip: null,
    inclusion: { kind: 'flake', color: '#C9221B', count: 26 },
    ingredients: ['mango', 'mango', 'chilli', 'lime', 'flake', 'flake'],
    blurb: 'Ripe mango, a slow chilli kick and a squeeze of lime. Sweet first, warm after.',
    list: ['Mango (48%)', 'Water', 'Cane sugar', 'Lime juice', 'Chilli flakes'],
    kcal: 80, sugar: 9, fruit: 48,
    diet: ['Vegan', 'Gluten-free'],
    allergens: 'None of the big nine.',
    tags: ['fruity', 'spicy', 'vegan', 'tropical', 'sour', 'citrus'],
    joke: ['Why did the mango sit alone?', 'It was feeling a little chilli.'],
  },
  {
    id: 'strawberry-basil',
    name: 'Strawberry Basil',
    lines: ['Strawberry', 'Basil'],
    bg: '#EE8B98',
    deep: '#B3505F',
    card: '#F29BA6',
    pop: '#E22C4A',
    dip: null,
    inclusion: { kind: 'seed', color: '#F6E0A0', count: 60 },
    ingredients: ['strawberry', 'strawberry', 'basil', 'basil'],
    blurb: 'Whole strawberries with a few torn basil leaves. Tastes like June in a garden.',
    list: ['Strawberries (52%)', 'Water', 'Cane sugar', 'Lemon juice', 'Basil'],
    kcal: 70, sugar: 8, fruit: 52,
    diet: ['Vegan', 'Gluten-free'],
    allergens: 'None of the big nine.',
    tags: ['fruity', 'berry', 'vegan', 'fresh', 'herb', 'classic'],
    joke: ['Why was the strawberry upset?', 'Its parents were in a jam.'],
  },
  {
    id: 'coconut-matcha',
    name: 'Coconut Matcha',
    lines: ['Coconut', 'Matcha'],
    bg: '#9BD0A0',
    deep: '#4E8A5C',
    card: '#A9D8AD',
    pop: '#78B03A',
    dip: { color: '#F4EFE3', y: 0.18, dir: 1 },
    inclusion: { kind: 'coco', color: '#FFFDF6', count: 34, region: 'dip' },
    ingredients: ['coconut', 'cocoflake', 'cocoflake', 'matcha', 'leaf'],
    blurb: 'Ceremonial matcha churned into coconut milk, dipped in toasted coconut cream.',
    list: ['Coconut milk (55%)', 'Water', 'Cane sugar', 'Matcha (2%)', 'Toasted coconut'],
    kcal: 110, sugar: 7, fruit: 0,
    diet: ['Vegan', 'Gluten-free', '25mg caffeine'],
    allergens: 'Contains coconut.',
    tags: ['creamy', 'vegan', 'tea', 'caffeine', 'green', 'coconut', 'low sugar'],
    joke: ['What did the matcha say to the coconut?', '"Honestly? You\'re tea-riffic."'],
  },
  {
    id: 'blueberry-cheesecake',
    name: 'Blueberry Cheesecake',
    lines: ['Blueberry', 'Cheesecake'],
    bg: '#AC9DE2',
    deep: '#6A59AE',
    card: '#B8AAE7',
    pop: '#6E48C2',
    dip: { color: '#F3E7D3', y: -0.32, dir: -1 },
    inclusion: { kind: 'berry', color: '#2F2C6E', count: 16 },
    ingredients: ['blueberry', 'blueberry', 'blueberry', 'crumb', 'crumb'],
    blurb: 'Blueberry swirl over a vanilla cheesecake base, rolled in buttery biscuit crumb.',
    list: ['Blueberries (30%)', 'Cream cheese', 'Milk', 'Cane sugar', 'Biscuit crumb'],
    kcal: 140, sugar: 11, fruit: 30,
    diet: ['Vegetarian'],
    allergens: 'Contains milk and wheat.',
    tags: ['creamy', 'berry', 'dessert', 'indulgent', 'cheesecake', 'sweet'],
    joke: ['Why did the blueberry book a therapist?', 'It had been feeling blue.'],
  },
  {
    id: 'peanut-fudge',
    name: 'Peanut Fudge',
    lines: ['Peanut', 'Fudge'],
    bg: '#C9966A',
    deep: '#835838',
    card: '#D3A57B',
    pop: '#DDAE6C',
    dip: { color: '#4A291B', y: 0.02, dir: 1 },
    inclusion: { kind: 'nut', color: '#D29A55', count: 22, region: 'dip' },
    ingredients: ['peanut', 'peanut', 'chocolate', 'chocolate', 'salt'],
    blurb: 'Salted peanut butter ice cream, half-dunked in dark fudge and crushed peanuts.',
    list: ['Milk', 'Peanut butter (18%)', 'Dark chocolate', 'Cane sugar', 'Sea salt'],
    kcal: 160, sugar: 10, fruit: 0,
    diet: ['Vegetarian', 'Gluten-free'],
    allergens: 'Contains peanuts and milk.',
    tags: ['creamy', 'nutty', 'chocolate', 'salty', 'indulgent', 'protein', 'sweet'],
    joke: ['Why did the peanut call the police?', 'It had been a-salted.'],
  },
];

export const INSIDE_STEPS = [
  {
    icon: 'fruit', temp: 4, label: 'Fruit in',
    title: ['Fruit goes', 'in first'],
    cap: ['Whole fruit, blended the day', 'it lands. No concentrates.'],
  },
  {
    icon: 'snow', temp: -6, label: 'Churned',
    title: ['Frozen slow,', 'not fast'],
    cap: ['Churned in tiny batches so it', 'bites soft instead of icy.'],
  },
  {
    icon: 'stick', temp: -18, label: 'Stick in',
    title: ['Read the', 'stick'],
    cap: ['Every stick is printed with a', 'joke. Some of them are good.'],
  },
  {
    icon: 'burst', temp: -22, label: 'Ready',
    title: null, // filled with the chosen flavour name
    cap: null,
  },
];

export const SHIPPING_COPY = 'Packed in dry ice, shipped Monday to Wednesday, at your door within 48 hours.';
