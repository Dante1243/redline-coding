// Eligibility data per service. Remote start is kept in sync with "Supported Vehicles.docx" (v1.1, 25 Sep 2026).
//
// status:   "eligible"    - supported, subject to build date / engine / transmission
//           "conditional" - high risk, must be verified per-VIN before charging
//           "excluded"    - never supported
// cutoff:   cars built in this month or later need a VIN check, because BMW has locked some since then. null = any build date is fine.
//           No entry: the VIN is checked whatever the build date is, and the note says why.
// first:    earliest month this version could have been built. Built before that means it's an older model.
// last:     latest month a pre-facelift version could have been built. Built after that means it's the facelift.
//           Both come from "BMW Build Dates.md" in the business folder's Docs.
// firstGen: there was no older version of this model, so a build date before `first` has to be a mistake
// overlap:  the older one we can't code was still being built in 2020, so "I'm not sure" needs the VIN
// onCar:    up to this build month a VIN can't settle it, only connecting to the car can. The note is only about those cars.
// some:     only part of the Coding Menu works on it
// idrive7:  when the model got iDrive 7 (no entry: every one of them has it). Most were sold with a choice of dash,
//           so there's one answer for a digital dash and one for dials with needles:
//           true = always iDrive 7. false = never, they have iDrive 6.
//           ["2019-07", "2019-08"] = iDrive 6 before the first month, iDrive 7 from the second, and we check the VIN in between.
//           ["2020-07", null] = iDrive 6 before that month, and after it some have iDrive 7 and some don't.
//           { some6: ["2022-03", "2023-06"] } = iDrive 7, but some built from the first month to the last have iDrive 6.
//           These come from BMW's own build data. See "BMW Build Dates.md".
// mhevRisk: trims that may carry a hidden 48V mild-hybrid starter-generator
// note:     shown to the customer in the result box

const BMW_CUTOFF = "2021-03";

// When each model got the long curved screen (iDrive 8 or newer), which BMW locked. From BMW's own build data.
// from: the first month one could have it. all: every one has it from this month. In between, the dash tells them apart.
// apps: the last month its iDrive could still have our iDrive Apps. No entry: it can't have them.
// Models that never had the long screen aren't here: the 8 Series, X4, Z4, M8, X3 M and X4 M.
const CURVED_SCREEN = {
  "G20": { from: "2022-07", all: "2023-03", apps: "2024-06" },
  "G21": { from: "2022-07", all: "2023-03", apps: "2024-06" },
  "G80": { from: "2022-07", all: "2023-03", apps: "2024-06" },
  "G22": { from: "2023-03", all: "2023-07", apps: "2024-02" },
  "G23": { from: "2023-03", all: "2023-07", apps: "2024-02" },
  "G82": { from: "2023-03", all: "2023-07", apps: "2024-02" },
  "G83": { from: "2023-03", all: "2023-07", apps: "2024-02" },
  "G82/G83": { from: "2023-03", all: "2023-07", apps: "2024-02" },
  "G26": { from: "2021-11", all: "2023-07", apps: "2024-06" },
  "G87": { from: "2022-11", all: "2022-11", apps: "2024-06" },
  "G07": { from: "2022-07", all: "2023-02", apps: "2023-02" },
  "G05": { from: "2023-03", all: "2023-07" },
  "G06": { from: "2023-03", all: "2023-07" },
  "F95": { from: "2023-03", all: "2023-07" },
  "F96": { from: "2023-03", all: "2023-07" },
  // These ended without it, and the next model with the same name has it
  "F40": { from: "2024-07", all: "2024-10" },
  "F44": { from: "2024-11", all: "2025-02" },
  "G30/G31 LCI": { from: "2023-06", all: "2024-06" },
  "G11/G12 LCI": { from: "2022-05", all: "2022-10" },
  "F48": { from: "2022-06", all: "2022-10" },
  "F39": { from: "2023-11", all: "2024-02" },
  "G01": { from: "2024-07", all: "2025-02" },
  "F90 LCI": { from: "2024-06", all: "2024-06" },
};
const FLAT_SCREENS = "Only cars with two separate screens (iDrive 7) can be coded. We'll confirm yours from your VIN.";

// Remote start needs iDrive 7. On iDrive 6 the Coding Menu can only do some of its features (`idrive6` in services.js).
const G20_IDRIVE7 = { digital: true, dials: ["2020-07", "2020-08"] };
const F40_IDRIVE7 = { digital: { some6: ["2022-03", "2023-06"] }, dials: ["2020-07", null] };
const G01_IDRIVE7 = { digital: ["2019-07", "2019-08"], dials: ["2021-07", "2021-11"] };
const G30_IDRIVE7 = { digital: ["2019-07", "2019-08"], dials: false };
const F90_IDRIVE7 = { digital: ["2019-07", "2019-08"], dials: ["2019-07", "2019-08"] };
const F97_IDRIVE7 = { digital: ["2020-03", "2020-04"], dials: ["2020-03", "2020-04"] };
const IDRIVE6_ONLY = { digital: false, dials: false };

const REMOTE_START_VEHICLES = {
  "Toyota": {
    "Supra": [
      { code: "A90", firstGen: true, first: "2019-02", last: "2020-12", label: "A90 (2019–2020)", trims: "2.0L, 3.0L", status: "conditional", cutoff: null,
        note: "The Supra needs more than our usual coding for remote start, so we can't promise it. Ask us before you book." },
      { code: "A91", firstGen: true, first: "2020-03", label: "A91 (2021+ facelift)", trims: "2.0L, 3.0L", status: "conditional", cutoff: null,
        note: "The Supra needs more than our usual coding for remote start, so we can't promise it. Ask us before you book." },
    ],
  },
  "BMW": {
    "3 Series": [
      { code: "G20", first: "2018-07", label: "G20 Sedan", trims: "320i, 330i, M340i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true, idrive7: G20_IDRIVE7 },
      { code: "G21", first: "2019-04", label: "G21 Touring (wagon)", trims: "320i, 330i, M340i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true, idrive7: G20_IDRIVE7 },
    ],
    "4 Series": [
      { code: "G22", first: "2020-05", label: "G22 Coupe", trims: "420i, 430i, M440i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true },
      { code: "G23", first: "2020-09", label: "G23 Convertible", trims: "420i, 430i, M440i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true },
      { code: "G26", overlap: true, first: "2021-06", label: "G26 Gran Coupe (4-door)", trims: "420i, 430i, M440i", status: "conditional", note: FLAT_SCREENS },
    ],
    "5 Series": [
      { code: "G30/G31 LCI", first: "2020-06", label: "G30 / G31 facelift (LCI, mid-2020 on)", trims: "520i, 530i, 540i, M550i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true },
      { code: "G30/G31 pre-LCI", first: "2016-08", last: "2020-06", label: "G30 / G31 pre-facelift (2017 – mid-2020)", status: "excluded",
        note: "Pre-facelift 5 Series cars have an older body control module. Remote start needs the newer one." },
      { code: "G60/G61", first: "2023-06", label: "G60 / G61 (2023+)", status: "excluded",
        note: "Current-generation cars are coding-locked from launch (iDrive 8.5+ and NCD 2.0/3.0)." },
    ],
    "7 Series": [
      { code: "G11/G12 LCI", first: "2019-02", label: "G11 / G12 facelift (LCI)", trims: "740i, 750i, M760Li", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G70", first: "2022-05", label: "G70 (2022+)", status: "excluded",
        note: "Current-generation cars are coding-locked from launch (iDrive 8.5+ and NCD 2.0/3.0)." },
    ],
    "8 Series": [
      { code: "G14", firstGen: true, first: "2018-10", label: "G14 Convertible", trims: "840i, M850i", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G15", firstGen: true, first: "2018-07", label: "G15 Coupe", trims: "840i, M850i", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G16", firstGen: true, first: "2019-06", label: "G16 Gran Coupe", trims: "840i, M850i", status: "eligible", cutoff: BMW_CUTOFF },
    ],
    "X3": [
      { code: "G01", first: "2017-06", label: "G01", trims: "xDrive30i, M40i", status: "conditional", cutoff: BMW_CUTOFF, idrive7: G01_IDRIVE7,
        onCar: "2021-10",
        note: "Most X3s built before the mid-2021 facelift reject this coding. If it doesn't work, drop-off costs nothing and a mobile visit is $50." },
    ],
    "X4": [
      { code: "G02", first: "2018-03", label: "G02", trims: "xDrive30i, M40i", status: "conditional", cutoff: BMW_CUTOFF, idrive7: G01_IDRIVE7,
        onCar: "2021-10",
        note: "Most X4s built before the mid-2021 facelift reject this coding. If it doesn't work, drop-off costs nothing and a mobile visit is $50." },
    ],
    "X5": [
      { code: "G05", first: "2018-07", label: "G05", trims: "xDrive40i, M50i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true },
    ],
    "X6": [
      { code: "G06", first: "2019-07", label: "G06", trims: "xDrive40i, M50i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true },
    ],
    "X7": [
      { code: "G07", firstGen: true, first: "2018-10", label: "G07", trims: "xDrive40i, M50i", status: "eligible", cutoff: BMW_CUTOFF, mhevRisk: true },
    ],
    "M2": [
      { code: "G87", first: "2022-11", label: "G87 (2023+)", status: "excluded",
        note: "The G87 M2 is coding-locked from launch (iDrive 8 and NCD 2.0)." },
    ],
    "M3": [
      { code: "G80", first: "2020-11", label: "G80", trims: "M3, M3 Competition", status: "conditional", note: FLAT_SCREENS },
    ],
    "M4": [
      { code: "G82", first: "2020-10", label: "G82 Coupe", trims: "M4, M4 Competition", status: "conditional", note: FLAT_SCREENS },
      { code: "G83", first: "2021-07", label: "G83 Convertible", trims: "M4 Competition", status: "conditional", note: FLAT_SCREENS },
    ],
    "M5": [
      { code: "F90 LCI", first: "2020-06", label: "F90 facelift (LCI)", trims: "M5, M5 Competition", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "F90 pre-LCI", first: "2017-08", last: "2020-06", label: "F90 pre-facelift (2017 – mid-2020)", status: "excluded",
        note: "Pre-facelift M5s have an older body control module. Remote start needs the newer one." },
      { code: "G90", first: "2024-06", label: "G90 (2024+)", status: "excluded",
        note: "Current-generation cars are coding-locked from launch (iDrive 8.5+ and NCD 2.0/3.0)." },
    ],
    "M8": [
      { code: "F91", firstGen: true, first: "2019-04", label: "F91 Convertible", trims: "M8, M8 Competition", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "F92", firstGen: true, first: "2019-04", label: "F92 Coupe", trims: "M8, M8 Competition", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "F93", firstGen: true, first: "2019-06", label: "F93 Gran Coupe", trims: "M8, M8 Competition", status: "eligible", cutoff: BMW_CUTOFF },
    ],
    "X5 M": [
      { code: "F95", first: "2019-11", label: "F95", trims: "X5 M, X5 M Competition", status: "eligible", cutoff: BMW_CUTOFF },
    ],
    "X6 M": [
      { code: "F96", first: "2019-11", label: "F96", trims: "X6 M, X6 M Competition", status: "eligible", cutoff: BMW_CUTOFF },
    ],
    "i4 / iX / other electric": [
      { code: "EV", label: "Any fully electric BMW", status: "excluded",
        note: "Electric cars have no engine to remote-start." },
    ],
  },
};

// Coding menu: general BMW list. Which features a car can have depends on its equipment,
// so the checker only confirms the model and build date; features are confirmed per VIN.
const MENU_VEHICLES = {
  "BMW": {
    "1 Series": [
      { code: "F40", first: "2019-06", label: "F40 (2019+)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: F40_IDRIVE7 },
    ],
    "2 Series Gran Coupe": [
      { code: "F44", firstGen: true, first: "2019-10", label: "F44 (2020+)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: F40_IDRIVE7 },
    ],
    "3 Series": [
      { code: "G20", first: "2018-07", label: "G20 Sedan", status: "eligible", cutoff: BMW_CUTOFF, idrive7: G20_IDRIVE7 },
      { code: "G21", first: "2019-04", label: "G21 Touring (wagon)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: G20_IDRIVE7 },
    ],
    "4 Series": [
      { code: "G22", first: "2020-05", label: "G22 Coupe", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G23", first: "2020-09", label: "G23 Convertible", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G26", overlap: true, first: "2021-06", label: "G26 Gran Coupe (4-door)", status: "conditional", note: FLAT_SCREENS },
    ],
    "5 Series": [
      { code: "G30/G31 LCI", first: "2020-06", label: "G30 / G31 facelift (LCI, mid-2020 on)", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G30/G31 pre-LCI", first: "2016-08", last: "2020-06", label: "G30 / G31 pre-facelift (2017 – mid-2020)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: G30_IDRIVE7 },
      { code: "G60/G61", first: "2023-06", label: "G60 / G61 (2023+)", status: "excluded",
        note: "Current-generation cars are coding-locked from launch (iDrive 8.5+ and NCD 2.0/3.0)." },
    ],
    "7 Series": [
      { code: "G11/G12 LCI", first: "2019-02", label: "G11 / G12 facelift (LCI)", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G11/G12 pre-LCI", first: "2015-06", last: "2019-03", label: "G11 / G12 pre-facelift", status: "eligible", cutoff: BMW_CUTOFF, idrive7: IDRIVE6_ONLY },
      { code: "G70", first: "2022-05", label: "G70 (2022+)", status: "excluded",
        note: "Current-generation cars are coding-locked from launch (iDrive 8.5+ and NCD 2.0/3.0)." },
    ],
    "8 Series": [
      { code: "G14", firstGen: true, first: "2018-10", label: "G14 Convertible", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G15", firstGen: true, first: "2018-07", label: "G15 Coupe", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "G16", firstGen: true, first: "2019-06", label: "G16 Gran Coupe", status: "eligible", cutoff: BMW_CUTOFF },
    ],
    "X1": [
      { code: "F48", some: true, first: "2015-03", label: "F48", status: "conditional", cutoff: BMW_CUTOFF,
        note: "The X1 has an older head unit than our other models, so only some of the features can be coded. We'll confirm which from your VIN." },
    ],
    "X2": [
      { code: "F39", some: true, firstGen: true, first: "2017-10", label: "F39", status: "conditional", cutoff: BMW_CUTOFF,
        note: "The X2 has an older head unit than our other models, so only some of the features can be coded. We'll confirm which from your VIN." },
    ],
    "X3": [{ code: "G01", first: "2017-06", label: "G01", status: "eligible", cutoff: BMW_CUTOFF, idrive7: G01_IDRIVE7 }],
    "X4": [{ code: "G02", first: "2018-03", label: "G02", status: "eligible", cutoff: BMW_CUTOFF, idrive7: G01_IDRIVE7 }],
    "X5": [{ code: "G05", first: "2018-07", label: "G05", status: "eligible", cutoff: BMW_CUTOFF }],
    "X6": [{ code: "G06", first: "2019-07", label: "G06", status: "eligible", cutoff: BMW_CUTOFF }],
    "X7": [{ code: "G07", firstGen: true, first: "2018-10", label: "G07", status: "eligible", cutoff: BMW_CUTOFF }],
    "Z4": [{ code: "G29", first: "2018-09", label: "G29", status: "eligible", cutoff: BMW_CUTOFF, idrive7: G20_IDRIVE7 }],
    "M models": [
      { code: "G87", overlap: true, first: "2022-11", label: "M2 (G87, 2023+)", status: "excluded",
        note: "The G87 M2 is coding-locked from launch (iDrive 8 and NCD 2.0)." },
      { code: "G80", first: "2020-11", label: "M3 (G80)", status: "conditional", note: FLAT_SCREENS },
      { code: "G82/G83", overlap: true, first: "2020-10", label: "M4 (G82 / G83)", status: "conditional", note: FLAT_SCREENS },
      { code: "F90 LCI", first: "2020-06", label: "M5 facelift (F90 LCI)", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "F90 pre-LCI", first: "2017-08", last: "2020-06", label: "M5 pre-facelift (F90, 2017 – mid-2020)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: F90_IDRIVE7 },
      { code: "F91/F92/F93", firstGen: true, first: "2019-04", label: "M8 (F91 / F92 / F93)", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "F97", firstGen: true, first: "2019-02", label: "X3 M (F97)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: F97_IDRIVE7 },
      { code: "F98", firstGen: true, first: "2019-03", label: "X4 M (F98)", status: "eligible", cutoff: BMW_CUTOFF, idrive7: F97_IDRIVE7 },
      { code: "F95", first: "2019-11", label: "X5 M (F95)", status: "eligible", cutoff: BMW_CUTOFF },
      { code: "F96", first: "2019-11", label: "X6 M (F96)", status: "eligible", cutoff: BMW_CUTOFF },
    ],
  },
};
