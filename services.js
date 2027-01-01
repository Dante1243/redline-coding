// Every coding service offered on the site. Big jobs get their own page; quick features
// go on the Coding Menu (FEATURES below) instead.
// To add a service: add an entry here (plus its vehicle list in vehicles.js),
// then copy remote-start.html to <slug>.html and change the text.
// The home page cards, quote page rows and footer links all come from this list.
//
// addOn: optional discounted price when booked with another service, e.g. { with: "remote-start", price: 39 }
//
// checks: which questions the eligibility checker asks
//   "build"   build month/year against each chassis cutoff
//   "engine"  petrol only (no diesel, hybrid or EV)
//   "trans"   automatic only
//   any REQUIREMENTS key (cluster, dap, acc, sli, heated): asks about that equipment

const SERVICES = {
  "remote-start": {
    name: "Remote Engine Start",
    short: "Press lock three times on the key fob and the engine starts, so the cabin is warm or cool before you get in.",
    page: "remote-start.html",
    price: 199,
    time: "~1 hr",
    icon: "fob",
    img: "rs-cluster",
    checks: ["build", "engine", "trans", "cluster"], // cluster: only shown when the dash decides the answer
    vehicles: REMOTE_START_VEHICLES,
    makes: "BMW and Toyota Supra",
  },
  "coding-menu": {
    name: "Coding Menu",
    short: "Automatic heated seats, start/stop memory or always off, extra drive modes, M cluster styles and more. Pick what you want from $5 and we do it all in one visit. Mobile visits are $50 minimum.",
    page: "coding-menu.html",
    price: 5,
    time: "~5 min each",
    icon: "dial",
    img: "card-coding-menu-hd",
    checks: ["build", "cluster", "dap", "acc", "sli", "heated"],
    vehicles: MENU_VEHICLES,
    makes: "BMW",
    menu: true, // its FEATURES are listed and priced individually on the quote page
  },
  // custom: no set price or checker. It's the "Custom coding" row on the quote page (enquire.html?other=1).
  "custom-coding": {
    name: "Custom Coding",
    short: "Coding for parts you've had fitted, changes to your car's option codes, and single settings that aren't on the Coding Menu.",
    page: "custom-coding.html",
    custom: true,
    icon: "chat",
    img: "card-custom-coding",
    does: [ // listed on its card
      "Retrofit coding", "Option code (FA) changes", "VO coding", "FDL coding", "Coding backups", "FSC status checks",
    ],
    checks: [],
    vehicles: {},
    makes: "BMW",
    cta: "Include your VIN and what you'd like done.",
  },
  "idrive-apps": {
    name: "iDrive Apps",
    short: "Waze on your cluster and HUD, custom HUD and cluster layouts, shift lights, an E85 blend calculator, a virtual dyno and live engine data on your iDrive. The apps are free and open source; we install and set them up.",
    page: "idrive-apps.html",
    price: 300,
    fixed: true, // one flat price, so no "From" in front of it
    time: "~1 hr",
    icon: "apps",
    img: "card-idrive-apps",
    checks: [], // no checker on this page: we confirm the car from its VIN
    vehicles: {},
    makes: "BMW",
    cta: "Free quote. We confirm your car and its software version from your VIN before booking.",
  },
};

// Equipment some features need. The Coding Menu checker asks about each one,
// then shows which features the customer's car can have.
const REQUIREMENTS = {
  cluster: {
    label: "full digital cluster",
    question: "Is the dash behind the wheel fully digital?",
    hint: "Base models have dials with needles and a small screen in the middle. Press ? to see pictures.",
    yes: "Yes, two separate screens", // iDrive 7, and some iDrive 6
    curved: "Yes, one long curved screen", // iDrive 8 and newer
    no: "No, dials with needles",
  },
  dap: {
    label: "Driving Assistant Professional",
    question: "Does it have Driving Assistant Professional?",
    hint: "Adaptive cruise control plus steering assist that keeps you centred in your lane (option 5AU).",
    yes: "Yes",
    no: "No",
  },
  acc: {
    label: "Active Cruise Control",
    question: "Does it have Active Cruise Control?",
    hint: "Cruise control that keeps a set gap to the car ahead and can slow down by itself. Every car with Driving Assistant Professional has it.",
    yes: "Yes",
    no: "No, normal cruise control only",
  },
  sli: {
    label: "Speed Limit Info",
    question: "Does the cluster show the speed limit sign?",
    hint: "A round speed sign in the instrument cluster that changes as you pass speed signs.",
    yes: "Yes",
    no: "No",
  },
  heated: {
    label: "factory heated seats",
    question: "Does it have heated seats now?",
    hint: "Look for a button with a seat and wavy lines, usually on the climate control panel.",
    yes: "Yes, it has seat heating buttons",
    no: "No heated seats",
  },
};

// Coding Menu features. Prices are per feature; MENU_DEALS below discounts multiple picks.
// needs: REQUIREMENTS keys the car must have. note: caveats shown when the row is expanded.
// img: photos in media/ (name.jpg full size, name-sm.jpg thumbnail); features without one show their icon.
// more: an extra link under the description, [address, text].
// closeUp: the photo is a close-up of a small button or badge, so it shows smaller when the row is opened.
// addOn: cheaper when booked with a service. noDeal: not part of the 3-for / all-of-them deals.
// Every feature also needs a car BMW hasn't locked (checked per model and build date).
// idrive6: it also works on cars with iDrive 6: true = all of them, or a list of chassis. Without it the feature needs iDrive 7.
//   Same list as the workshop app (IDrive6 in Catalog.cs).
// only: shown under the name when a feature is for a few models only.
// limits: chassis (the codes in vehicles.js) where a feature can't be coded ("no") or depends on the car ("maybe").
//   needs: instead of a state, extra REQUIREMENTS keys on those chassis.
//   on: the chassis it applies to. except: it applies to every chassis but these. The first one that matches is used.
//   They come from BimmerCode's supported-vehicles lists (the options it offers on each generation) and the modules in cars we've coded.
const CARS_3_4 = ["G20", "G21", "G22", "G23", "G26"];
const CARS_5 = ["G30/G31 LCI", "G30/G31 pre-LCI"];
const CARS_1_2 = ["F40", "F44"];
const CARS_X1_X2 = ["F48", "F39"];
const CARS_OLDER_BODY = ["G30/G31 pre-LCI", "F90 pre-LCI", "G11/G12 pre-LCI", "G01", "G02", "F97", "F98"]; // BDC_BODY2 body controller
const CARS_ACC_NEEDS_DAP = [...CARS_3_4, "G80", "G82/G83", "G05", "G06", "G07", "F95", "F96"]; // the module for ACC distance only comes with Driving Assistant Professional
const NOT_X1_X2 = { on: CARS_X1_X2, state: "no", why: "Not available on the X1 or X2" };
const FEATURES = [
  { id: "heated-seats", group: "Comfort", name: "Automatic heated seats", price: 79, icon: "seat", needs: ["heated"], limits: [NOT_X1_X2],
    idrive6: ["G30/G31 pre-LCI", "F90 pre-LCI", "G01", "G02", "F97", "F98"],
    addOn: { with: "remote-start", price: 39 }, noDeal: true, img: ["hs-hero", "hs-menu"],
    desc: "Your heated seats switch on by themselves when it's colder than the temperature you choose, even part-way through a drive, at the heat level you choose. Change both any time in iDrive, separately for driver and passenger.",
    note: "For 1–4 Series, X3 and X4. Higher models like the 5 Series usually have it from the factory. It switches on once the driver's seatbelt is fastened." },
  { id: "start-stop", group: "Comfort", name: "Auto start/stop: memory or always off", price: 15, icon: "power", needs: [], idrive6: true, img: ["feat-start-stop"], closeUp: true,
    desc: "Pick one: the car remembers when you switch auto start/stop off, or it starts every drive switched off. You don't have to press the button each time you get in.",
    note: "Often doesn't work on petrol cars with BMW software from March 2023 or newer. We check your car's software first, and it comes off the bill if it doesn't work. Tell us in your quote which option you want." },
  { id: "comfort-blink", group: "Comfort", name: "Comfort blink (3 → 5 flashes)", price: 10, icon: "blink", needs: [], limits: [NOT_X1_X2], img: ["feat-comfort-blink", "feat-comfort-blink-set"],
    desc: "Adds a 5-flash option to your iDrive lighting settings, so one tap of the indicator stalk can flash 5 times instead of 3. You can switch back to 3 any time." },
  { id: "disclaimers", group: "Comfort", name: "Skip iDrive warning pop-ups", price: 10, icon: "screen", needs: [], idrive6: true,
    desc: "Removes the warning pop-ups you have to click through: the legal disclaimer on iDrive at start-up, the warning on the reversing camera screen, and the Night Vision warning if your car has it.",
    note: "A dealer software update can bring the warnings back. We can remove them again." },
  { id: "drive-modes", group: "Driving", name: "Sport Plus & Comfort Plus modes", price: 15, icon: "dial", needs: [], img: ["feat-sport-plus", "feat-comfort-plus"],
    only: "3 Series and 4 Series only",
    limits: [
      { on: CARS_5, state: "maybe", why: "Sport Plus only, on some 5 Series. We'll check yours" },
      { except: [...CARS_3_4, ...CARS_5], state: "no", why: "3 Series and 4 Series only" } ],
    desc: "Adds Sport Plus and Comfort Plus to your drive mode button, for a sharper or softer drive than the standard modes.",
    note: "We offer this on the 3 Series (G20, G21) and 4 Series (G22, G23, G26). Changes throttle, steering and gearbox response. The ride only gets firmer or softer if your car has adaptive suspension." },
  { id: "default-mode", group: "Driving", name: "Default driving mode", price: 15, icon: "dial", needs: [], idrive6: true, img: ["feat-default-mode"],
    desc: "Choose the driving mode your car starts in every time, such as Sport, Sport Individual or Eco Pro, so you don't have to press the mode button on every drive.",
    note: "It can be any mode your car has. Tell us which one you want when you book." },
  { id: "adv", group: "Driving", name: "Assisted Driving View", price: 39, noDeal: true, icon: "lanes", needs: ["dap", "cluster"],
    limits: [NOT_X1_X2, { on: CARS_1_2, state: "no", why: "Not available on the 1 Series or 2 Series Gran Coupe" }], img: ["feat-adv"],
    desc: "Shows your car, the lanes and the cars around you live on the instrument cluster while the driver assistance is on." },
  { id: "acc-distance", group: "Driving", name: "Dynamic ACC distance", price: 15, icon: "lanes", needs: ["acc"], img: ["feat-acc-distance"],
    limits: [
      { on: [...CARS_1_2, ...CARS_X1_X2, ...CARS_OLDER_BODY, "G29"], state: "no", why: "Not available on this model" },
      { on: CARS_ACC_NEEDS_DAP, needs: ["dap"] } ],
    desc: "You still set your distance on the steering wheel, but Active Cruise Control treats it as a target and adjusts the gap to suit the conditions. It can close up in stop-start traffic and increase the distance in wet weather. Switch it on or off any time in iDrive.",
    note: "Shows up in iDrive under Speed Assistant as \"Adjust distance acc. to situation\". The 3 Series, 4 Series, M3, M4, X5, X6 and X7 also need Driving Assistant Professional. Needs BMW software from late 2020 or newer. Not available on the 1 Series, 2 Series Gran Coupe, X1 to X4 or Z4." },
  { id: "speed-limit-chime", group: "Safety", name: "Speed limit change sound", price: 10, icon: "alert", needs: ["sli"], img: ["feat-speed-limit-chime"],
    limits: [NOT_X1_X2, { on: CARS_OLDER_BODY, state: "maybe", why: "We'll confirm it on your model" }],
    desc: "Plays a short chime when the speed limit changes. Switch it on or off any time in iDrive.",
    note: "Shows up in iDrive under Speed Assistant as \"Warning when changes\"." },
  { id: "brake-force", group: "Safety", name: "Brake force display", price: 15, icon: "brake", needs: [], idrive6: true,
    desc: "Under hard braking, your brake lights flash to warn the driver behind that you're stopping fast.",
    note: "Works with the factory Australian-spec tail lights. We only set it within the Australian rule: above 50 km/h, under hard braking. Many BMWs already do this from the factory, so we check yours first." },
  { id: "cluster", group: "Style", name: "Cluster style", price: 19, icon: "screen", needs: ["cluster"], limits: [NOT_X1_X2], img: ["feat-cluster"],
    more: ["coding-menu.html#cluster-styles", "See the cluster styles"],
    desc: "Change the instrument cluster's look: the M340i layout with a 330 km/h speedo, the M3 / M4 layout with shift lights, the M-car or M Sport layouts, or the Alpina style." },
  { id: "badge", group: "Style", name: "M or high-trim start-up badge", price: 15, icon: "badge", needs: ["cluster"], limits: [NOT_X1_X2], img: ["feat-badge"], closeUp: true,
    desc: "Choose from over 80 badges, from M, M Sport and Alpina to M3 CS, M4 CSL, M5 Competition, X5 M Competition and V12, to show when you start the car.",
    note: "Purely cosmetic, and we can remove it any time, e.g. before you sell the car." },
  { id: "idrive-startup", group: "Style", name: "iDrive start-up animation", price: 15, icon: "badge", needs: [], idrive6: true, img: ["feat-idrive-startup"],
    desc: "Change the animation on the iDrive screen when you start the car: BMW M, Alpina, BMW i or Rolls-Royce.",
    note: "Which animations are available depends on your car's iDrive software version." },
  // Quick extras: $5 each, always full price (outside the deals). extra: shown as one line on the home page card.
  { id: "speedo-refresh", group: "Quick extras", name: "Faster digital speedo", price: 5, noDeal: true, extra: true, icon: "gauge", needs: ["cluster"], limits: [NOT_X1_X2],
    desc: "The digital speed readout updates 5 or 10 times a second instead of twice." },
  { id: "xview", group: "Quick extras", name: "X View display", price: 5, noDeal: true, extra: true, icon: "screen", needs: [], idrive6: true, img: ["feat-xview", "feat-xview-menu"],
    desc: "Unlocks the X View display normally only on BMW X models, showing your car's tilt and incline angles.",
    note: "For models that don't have it from the factory." },
  { id: "lock-horn", group: "Quick extras", name: "No horn when locking with the engine running", price: 5, noDeal: true, extra: true, icon: "lock", needs: [], idrive6: true, img: ["feat-lock-horn"], closeUp: true,
    desc: "Stops the horn sounding when you lock the car with the engine running, for example while it warms up." },
  { id: "window-interrupt", group: "Quick extras", name: "Windows keep moving when a door opens", price: 5, noDeal: true, extra: true, icon: "window", needs: [], idrive6: true, img: ["feat-window-interrupt"], closeUp: true,
    desc: "Automatic window up or down no longer stops halfway when you open a door." },
  { id: "parking-longer", group: "Quick extras", name: "Parking sensors & cameras stay on longer", price: 5, noDeal: true, extra: true, icon: "camera", needs: [], idrive6: true, img: ["feat-parking-longer"], closeUp: true,
    desc: "Parking sensors, Top View and the reversing camera stay on for longer and up to 50 km/h, so they don't switch off as soon as you pull away.",
    note: "Made for cars with Parking Assistant Professional (360° cameras). It may work on others, and we'll check yours." },
  { id: "seat-memory", group: "Quick extras", name: "Seat heating memory", price: 5, noDeal: true, extra: true, icon: "seat", needs: [], idrive6: true, img: ["feat-seat-memory"], closeUp: true,
    desc: "Choose how long your seat heating (and cooling, if fitted) setting is remembered: 15 minutes, 24 hours, unlimited, or not at all.",
    note: "Usually the driver's seat." },
];

// "Needs full digital cluster + Driving Assistant Professional"
function needsText(f) {
  return f.needs && f.needs.length ? `Needs ${f.needs.map((k) => REQUIREMENTS[k].label).join(" + ")}` : "";
}

// A feature's limit on one chassis code, or null: { state: "no" | "maybe", why } or { needs }
function carLimit(f, code) {
  return (f.limits || []).find((l) => (l.on ? l.on.includes(code) : !l.except.includes(code))) || null;
}

// Multi-feature deals on the quick features (noDeal ones are always full price). The best price is used automatically.
const MENU_DEALS = {
  packs: [{ count: 3, price: 39 }, { count: 5, price: 65 }], // any N quick features for this price
  all: 99, // every quick feature
};

// The least a mobile visit costs. It's part of the total, so a job of $50 or more costs the same mobile or drop-off.
// It's also what they pay if we drive out and the car can't be coded. The amount is written out in the pages too
// (search for "$50"), and in terms.html.
const MOBILE_MIN = 50;

const ICONS = {
  fob: '<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="3"/><circle cx="12" cy="8" r="1.6"/><path d="M10 13.5h4M10 16.5h4"/></svg>',
  seat: '<svg viewBox="0 0 24 24"><path d="M6.5 4.5A2 2 0 0 1 8.5 2.5h2a2 2 0 0 1 2 2.2l-.9 8.3H7.3z"/><path d="M5 13h9.5a2 2 0 0 1 2 2v1.5H5z"/><path d="M7.5 16.5v4M14 16.5v4"/><path d="M18.5 3.5c-1 1 1 2 0 3s1 2 0 3M21 3.5c-1 1 1 2 0 3s1 2 0 3"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  screen: '<svg viewBox="0 0 24 24"><path d="M4 6h16v10H4z"/><path d="M9 20h6M12 16v4"/><path d="m9 10 2 2 4-4"/></svg>',
  dial: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 12l3.5-3.5"/><path d="M12 5v1.5M5 12h1.5M17.5 12H19"/></svg>',
  gauge: '<svg viewBox="0 0 24 24"><path d="M4.5 17.5a8 8 0 1 1 15 0"/><path d="M12 13.5l4-4"/><path d="M12 6.5v1.5M6.5 12H8M16 12h1.5"/></svg>',
  lanes: '<svg viewBox="0 0 24 24"><path d="M8 3 5 21M16 3l3 18M12 4v3M12 10.5v3M12 17v3"/></svg>',
  brake: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 9v3.5M12 15h.01"/><path d="M4.5 7.5a9 9 0 0 0 0 9M19.5 7.5a9 9 0 0 1 0 9"/></svg>',
  badge: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 10v4.5M12 10v4.5M15 10v4.5"/></svg>',
  power: '<svg viewBox="0 0 24 24"><path d="M12 3v8"/><path d="M7 6.5a7 7 0 1 0 10 0"/></svg>',
  blink: '<svg viewBox="0 0 24 24"><path d="M4 12h11"/><path d="m11 7 5 5-5 5"/><path d="M19 7v10"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5M12 17.5h.01"/></svg>',
  window: '<svg viewBox="0 0 24 24"><path d="M5 20V9l7-5h7v16z"/><path d="M5 12h14M12 4v8"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="13" height="11" rx="2"/><path d="m16 11 5-3v9l-5-3"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
  apps: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6M12 17v4"/><rect x="6.5" y="7" width="4" height="3.5" rx=".8"/><rect x="13.5" y="7" width="4" height="3.5" rx=".8"/><path d="M6.5 13.5h11"/></svg>',
};
