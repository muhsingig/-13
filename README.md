# Stickler — frozen pop storefront (concept)

A hypothetical D2C brand built on the structure of Runner AI's "exStore / Stride" template, with its own brand, products, copy and 3D models.

**Stickler**: small-batch frozen fruit pops in five flavours. Every stick has a joke printed on it. Sold in boxes of four ($12), or any three boxes for $30.

## Run it

```
node server.mjs
```

Open http://localhost:5313. No install or build step. three.js loads from jsDelivr, fonts from Google Fonts.

## What's on the page

1. **Intro**: a frosted freezer-glass screen with STICKLER etched in. Wipe it with the cursor or a finger to see through. It melts once about a third is clear, or after a few seconds if nobody touches it.
2. **Hero turntable**: five 3D pops on a spinning frosted disc. Drag or swipe to spin it (with momentum), or use the flavour list or arrow keys. The front pop tilts toward the cursor, and tapping it makes it wobble and say something. The left panel shows the flavour, facts and an "Add a box" button. It spins on its own until you touch it.
3. **How it's made (pinned, 4 steps)**: a thermometer and a big temperature readout cool from +4° to −22° as you scroll. The pop shows a nutrition card, then the joke on its stick ("Another one" cycles more jokes), then bursts into ingredients that scatter away from your cursor.
4. **Freezer aisle**: each card is a frosted freezer door you wipe clear, and it slowly fogs back up. Cards have a quantity stepper. The 3D pop lands on its own door.
5. **Pack a cooler**: drag pops into the cooler (or tap them). After three, the lid shuts and the set goes in the cart for $30.
6. **Lucky stick** (nav): pull one of three sticks out of a cup for a 10, 15 or 20% code. **Vote No.6** (nav): vote on the next flavour, see the results, and leave an email.
7. **Cart drawer**: quantities, free-shipping meter, promo codes `FIRSTLICK`, `BRAINFREEZE`, `POPSTAR`. **Freezer-bot** chat: scripted keyword replies, no API.

## Editing

- `js/data.js`: brand name, prices, promo code, flavours (colours, dip coating, inclusions, ingredients, nutrition, jokes), inside-story copy.
- `js/pop3d.js`: the procedural pop and ingredient models, plus thumbnail rendering.
- `js/scene.js`: the travelling-pop choreography (hero arc, inside keyframes, burst, card landing, intro).
- `js/main.js`: page wiring (intro, turntable drag, thermometer, doors, cooler drag-and-drop). `js/store.js`: cart. `js/extras.js`: Lucky Stick and the vote. `js/frost.js`: the wipeable frost. `js/assistant.js`: Freezer-bot rules.
- `css/style.css`: all styling.

`dev/frame.html?w=1440&h=900&s=0.55` shows the site scaled in an iframe for screenshots. It's for development only.

There's no checkout backend: "Check out" shows a notice. Cart and email are kept in localStorage.
