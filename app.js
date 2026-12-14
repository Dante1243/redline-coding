// Where enquiries are emailed. FormSubmit.co forwards form posts to the business Gmail; this is its alias, so the address isn't in the code.
const ENQUIRY_EMAIL = "5032f7264e4468c244df70bc8821d656";
// Shown to customers if a quote fails to send
const CONTACT_EMAIL = "redlinecodingperth@gmail.com";

const UNSURE = "__unsure";
const OTHER = "__other";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const thisYear = new Date().getFullYear();
const pageService = document.body.dataset.service || "";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (n) => `$${n}`;
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

function fill(select, items, placeholder) {
  select.innerHTML = "";
  select.add(new Option(placeholder, ""));
  for (const [value, text] of items) select.add(new Option(text, value));
}

function text(select) {
  if (!select || select.disabled || !select.value) return "-";
  return select.options[select.selectedIndex].text;
}

function yearOptions() {
  const years = [];
  for (let y = thisYear; y >= 2016; y--) years.push([String(y), String(y)]);
  return years;
}

// sessionStorage can be unavailable (private mode, blocked storage), so never rely on it
function store(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}
function load(key) {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
}

// ---- pricing ----

// Features that count towards the multi-feature deals (heated seats has its own remote start discount instead)
const DEAL_FEATURES = FEATURES.filter((f) => !f.noDeal);

// Coding Menu price. Each pack ("any N for $X") covers the N priciest quick features picked, the rest
// are full price; picking every quick feature can use MENU_DEALS.all. The cheapest option wins.
// noDeal features are added at their normal price.
function menuQuote(ids) {
  const picked = FEATURES.filter((f) => ids.includes(f.id));
  const prices = picked.filter((f) => !f.noDeal).map((f) => f.price).sort((a, b) => b - a);
  const extra = sum(picked.filter((f) => f.noDeal).map((f) => f.price));
  const dealFull = sum(prices);
  let dealTotal = dealFull, deal = "";
  for (const p of MENU_DEALS.packs) {
    if (prices.length < p.count) continue;
    const t = p.price + sum(prices.slice(p.count));
    if (t < dealTotal) { dealTotal = t; deal = `Coding Menu deal: any ${p.count} for ${money(p.price)}`; }
  }
  if (prices.length === DEAL_FEATURES.length && MENU_DEALS.all < dealTotal) {
    dealTotal = MENU_DEALS.all;
    deal = `Coding Menu deal: all ${DEAL_FEATURES.length} for ${money(MENU_DEALS.all)}`;
  }
  return {
    full: dealFull + extra, total: dealTotal + extra, saved: dealFull - dealTotal,
    count: picked.length, dealCount: prices.length, deal,
  };
}

// Itemised quote for { services: [slug], features: [id], other: bool }
function buildQuote({ services = [], features = [], other = false }) {
  const lines = [], discounts = [];
  const addOnDiscount = (item) => {
    if (item.addOn && services.includes(item.addOn.with))
      discounts.push({ name: `${item.name} with ${SERVICES[item.addOn.with].name}`, amount: item.price - item.addOn.price });
  };
  for (const slug of services) {
    const s = SERVICES[slug];
    if (!s || s.menu) continue;
    lines.push({ name: s.name, price: s.price });
    addOnDiscount(s);
  }
  for (const f of FEATURES.filter((f) => features.includes(f.id))) {
    lines.push({ name: f.name, price: f.price });
    addOnDiscount(f);
  }
  const m = menuQuote(features);
  if (m.saved) discounts.push({ name: m.deal, amount: m.saved });
  if (other) lines.push({ name: "Other coding", price: null });

  const full = sum(lines.map((l) => l.price || 0));
  const saved = sum(discounts.map((d) => d.amount));
  return { lines, discounts, full, saved, total: full - saved, count: lines.length, other };
}

// ---- links to the quote page ----
let menuPicked = []; // features ticked on the Coding Menu page

function quoteHref(slug = pageService) {
  const s = SERVICES[slug];
  if (s && s.menu) return menuPicked.length ? `enquire.html?f=${menuPicked.join(",")}` : "enquire.html";
  return s ? `enquire.html?pick=${slug}` : "enquire.html";
}

function updateQuoteLinks() {
  document.querySelectorAll("a[data-quote]").forEach((a) => { a.href = quoteHref(); });
}

// ---- shared nav + footer ----
function renderChrome() {
  const home = pageService || document.body.dataset.page ? "/" : ""; // the root, not index.html, so Google only sees one home page
  const faq = $("faq") ? "#faq" : "/#faq";
  const nav = $("site-nav");
  if (nav) {
    const svcLinks = Object.entries(SERVICES).map(([slug, s]) => `
      <a href="${s.page}"${slug === pageService ? ' aria-current="page"' : ""}>
        <span class="f-icon" aria-hidden="true">${ICONS[s.icon] || ""}</span>
        <span>${esc(s.name)}<small>${s.fixed ? "" : "From "}${money(s.price)} · ${esc(s.time)}</small></span>
      </a>`).join("");
    nav.outerHTML = `
      <div class="mstripe" aria-hidden="true"></div>
      <nav class="nav" aria-label="Main">
        <div class="wrap nav-inner">
          <a class="brand" href="${home || "#top"}" aria-label="Redline Coding home">
            <span class="brand-name">REDLINE <b>CODING</b></span>
            <span class="brand-sub">BMW Coding Services · Perth</span>
          </a>
          <div class="nav-links">
            <a href="${home}#services">Services</a>
            <a href="${home}#how">How it works</a>
            <a href="${faq}">FAQ</a>
            <a class="btn btn-primary btn-sm" href="enquire.html" data-quote>Get a quote</a>
          </div>
          <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="nav-panel" aria-label="Open menu">
            <span></span><span></span>
          </button>
        </div>
        <div class="nav-panel" id="nav-panel" hidden>
          <div class="wrap">
            <p class="nav-label">Services</p>
            <div class="nav-svcs">${svcLinks}</div>
            <div class="nav-more">
              <a href="${home}#how">How it works</a>
              <a href="cars.html">Cars we code</a>
              <a href="${faq}">FAQ</a>
              <a href="enquire.html">Get a quote</a>
            </div>
          </div>
        </div>
      </nav>`;

    // phone menu
    const toggle = document.querySelector(".nav-toggle"), panel = $("nav-panel");
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      panel.hidden = !open;
    };
    toggle.addEventListener("click", () => setOpen(panel.hidden));
    panel.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.hidden) { setOpen(false); toggle.focus(); }
    });
  }
  const foot = $("site-footer");
  if (foot) {
    const links = Object.values(SERVICES).map((s) => `<a href="${s.page}">${esc(s.name)}</a>`).join("");
    foot.outerHTML = `
      <footer class="footer">
        <div class="mstripe" aria-hidden="true"></div>
        <div class="wrap">
          <div class="foot-grid">
            <div class="foot-about">
              <p class="foot-brand">REDLINE <b>CODING</b></p>
              <p>Independent BMW coding in Perth. We switch on factory features already in your car's software. Mobile across Perth, or drop-off.</p>
              <a class="btn btn-primary btn-sm" href="enquire.html">Get a quote</a>
              <div class="foot-social">
                <a href="https://www.instagram.com/redlinecodingperth/" target="_blank" rel="noopener" aria-label="Redline Coding on Instagram" title="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg></a>
                <a href="https://www.tiktok.com/@redline.coding" target="_blank" rel="noopener" aria-label="Redline Coding on TikTok" title="TikTok"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg></a>
                <a href="https://share.google/6yGSnhQcemCVBCfMC" target="_blank" rel="noopener" aria-label="Redline Coding on Google" title="Google"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg></a>
              </div>
            </div>
            <div class="foot-col">
              <p class="foot-head">Services</p>
              ${links}
            </div>
            <div class="foot-col">
              <p class="foot-head">Info</p>
              <a href="/">Home</a>
              <a href="/#how">How it works</a>
              <a href="/#about">About</a>
              <a href="cars.html">Cars we code</a>
              <a href="${faq}">FAQ</a>
              <a href="enquire.html">Get a quote</a>
              <a href="privacy.html">Privacy</a>
              <a href="terms.html">Terms</a>
            </div>
          </div>
          <p class="disclaimer">Redline Coding is an independent business. It is not affiliated with, authorised by, sponsored by or endorsed by BMW AG, BMW M GmbH, Bayerische Motoren Werke AG, Toyota Motor Corporation, or any of their subsidiaries or dealers. BMW, M, iDrive, Supra and all related model names are trademarks of their respective owners and are used on this site only to identify compatible vehicles.</p>
          <p class="copy">© ${thisYear} Redline Coding · ABN 55 424 847 928 · Perth, WA</p>
        </div>
      </footer>`;
  }
}

// "Home / Remote Engine Start" above the hero on inner pages
function renderCrumbs() {
  const hero = document.querySelector(".hero .wrap");
  const svc = SERVICES[pageService];
  const pages = { quote: "Get a quote", privacy: "Privacy", terms: "Terms", cars: "Cars we code" };
  const here = svc ? svc.name : pages[document.body.dataset.page] || "";
  if (!hero || !here) return;
  hero.insertAdjacentHTML("afterbegin", `
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">${esc(here)}</span>
    </nav>`);
}

// ---- service cards ----
// "$39 with Remote Engine Start"
function addOnText(item) {
  return item.addOn ? `${money(item.addOn.price)} with ${SERVICES[item.addOn.with].name}` : "";
}

// Wide service card: photo on one side, details on the other. The Coding Menu card lists every feature.
function svcCard(s) {
  const extras = FEATURES.filter((f) => f.extra);
  const feats = s.menu ? `
    <ul class="svc-feats">
      ${FEATURES.filter((f) => !f.extra).map((f) => `
        <li><span>${esc(f.name)}${f.addOn ? `<small>${esc(addOnText(f))}</small>` : ""}</span><b>${money(f.price)}</b></li>`).join("")}
      ${extras.length ? `
        <li><span>+ ${extras.length} quick extras<small>Faster speedo, X View, parking cameras and more</small></span><b>${money(Math.min(...extras.map((f) => f.price)))}</b></li>` : ""}
    </ul>` : "";
  return `
    <a class="svc-card" href="${s.page}">
      ${s.img
        ? `<div class="svc-cover"><img src="media/${s.img}.jpg" alt="" loading="lazy"${s.coverPos ? ` style="object-position: ${s.coverPos}"` : ""}></div>`
        : `<div class="f-icon" aria-hidden="true">${ICONS[s.icon] || ""}</div>`}
      <div class="svc-body">
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.short)}</p>
        ${feats}
        <p class="svc-meta"><span>${s.fixed ? "" : "From "}<b>${money(s.price)}</b></span><span>${esc(s.time)}</span></p>
        ${s.addOn ? `<p class="svc-deal">Only ${esc(addOnText(s))}</p>` : ""}
        ${s.menu ? `<p class="svc-deal">${dealsText()}</p>` : ""}
        <span class="svc-more">${s.menu ? "See the full menu" : "Details and eligibility"} <span aria-hidden="true">→</span></span>
      </div>
    </a>`;
}

function ctaCard(note = "Free quote, confirmed from your VIN. You only pay once it's working.") {
  return `
    <div class="cta-card">
      <div>
        <h2>Ready when you are.</h2>
        <p>${esc(note)}</p>
      </div>
      <a class="btn btn-primary" href="enquire.html" data-quote>Get a quote</a>
    </div>`;
}

// Service pages end with the other services and a call to action
function renderClosing() {
  const main = document.querySelector("main");
  if (!SERVICES[pageService] || !main) return;
  const others = Object.entries(SERVICES).filter(([slug]) => slug !== pageService).map(([, s]) => s);
  main.insertAdjacentHTML("beforeend", `
    <section class="wrap section" id="more">
      <h2 class="h2">More coding</h2>
      <p class="muted">Book them together and we'll do everything in the same visit.</p>
      <div class="svc-grid svc-grid-${others.length}">${others.map(svcCard).join("")}</div>
    </section>
    <section class="wrap section">${ctaCard(SERVICES[pageService].cta)}</section>`);
}

// ---- home page service cards ----
function renderServiceCards() {
  const root = $("service-cards");
  if (!root) return;
  root.innerHTML = Object.values(SERVICES).map(svcCard).join("") + `
    <a class="svc-card svc-card-alt" href="enquire.html?other=1">
      <div class="f-icon" aria-hidden="true">${ICONS.chat}</div>
      <div class="svc-alt-text"><h3>Something else?</h3>
      <p>Looking for another BMW coding feature? Tell us what you're after and we'll let you know if your car can have it.</p></div>
      <span class="svc-more">Ask us <span aria-hidden="true">→</span></span>
    </a>`;
}

// Bundle banners for every add-on discount (services or menu features).
// Home shows them all; a service page shows the ones that involve it.
function renderBundles() {
  const root = $("bundles");
  if (!root) return;
  const menuSlug = Object.keys(SERVICES).find((k) => SERVICES[k].menu);
  const offers = [
    ...Object.entries(SERVICES).filter(([, s]) => s.addOn).map(([slug, s]) => ({
      item: s, pages: [slug, s.addOn.with],
      q: buildQuote({ services: [s.addOn.with, slug] }),
      href: `enquire.html?pick=${s.addOn.with},${slug}`,
    })),
    ...FEATURES.filter((f) => f.addOn).map((f) => ({
      item: f, pages: [menuSlug, f.addOn.with],
      q: buildQuote({ services: [f.addOn.with], features: [f.id] }),
      href: `enquire.html?pick=${f.addOn.with}&f=${f.id}`,
    })),
  ].filter((o) => !pageService || o.pages.includes(pageService));

  root.innerHTML = offers.map(({ item, q, href }) => {
    const base = SERVICES[item.addOn.with];
    return `
      <div class="bundle">
        <div>
          <p class="bundle-tag">Bundle and save ${money(q.saved)}</p>
          <p class="bundle-title">${esc(base.name)} + ${esc(item.name)}</p>
          <p class="bundle-sub">Add ${esc(item.name.toLowerCase())} to a ${esc(base.name.toLowerCase())} booking for just ${money(item.addOn.price)} (normally ${money(item.price)}). Both done in the same visit.</p>
        </div>
        <div class="bundle-price">
          <p><span class="from">From</span> ${money(q.total)}</p>
          <a class="btn btn-primary" href="${href}">Book the bundle</a>
        </div>
      </div>`;
  }).join("");
}

// ---- compact item rows (Coding Menu page and quote page) ----
const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
let rowCount = 0;

function itemRow({ kind, id, name, price, sub, desc, note, link, checked, img, icon, closeUp }) {
  const did = `item-desc-${++rowCount}`;
  const photos = [].concat(img || []);
  const thumb = photos.length
    ? `<img class="item-thumb" src="media/${photos[0]}-sm.jpg" alt="" loading="lazy">`
    : icon ? `<span class="item-thumb item-icon" aria-hidden="true">${ICONS[icon] || ""}</span>` : "";
  const shots = photos.length
    ? `<div class="item-shots${closeUp ? " item-shots-sm" : ""}">${photos.map((p) => `<img src="media/${p}.jpg" alt="${esc(name)} on a BMW" loading="lazy">`).join("")}</div>`
    : "";
  return `
    <div class="item">
      <label class="item-main">
        <input type="checkbox" data-kind="${kind}" value="${esc(id)}" ${checked ? "checked" : ""}>
        <span class="item-box" aria-hidden="true"></span>
        ${thumb}
        <span class="item-name">${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>
        <span class="item-price" data-price="${esc(id)}">${price}</span>
      </label>
      ${desc ? `
      <button type="button" class="item-more" aria-expanded="false" aria-controls="${did}" aria-label="More about ${esc(name)}">${CHEVRON}</button>
      <div class="item-desc" id="${did}">
        <div class="item-desc-in">
          ${shots}
          <p>${esc(desc)}</p>
          ${note ? `<p class="item-fine">${esc(note)}</p>` : ""}
          ${link ? `<p><a href="${link}">Details and eligibility →</a></p>` : ""}
        </div>
      </div>` : ""}
    </div>`;
}

const MAX_OPEN_ROWS = 2; // opening another row closes the one opened longest ago

// Row details slide open and closed (CSS, driven by aria-expanded on the arrow button)
function wireRows(root) {
  const open = []; // expanded arrow buttons, oldest first
  const setOpen = (btn, on) => btn.setAttribute("aria-expanded", String(on));
  root.addEventListener("click", (e) => {
    const btn = e.target.closest(".item-more");
    if (!btn) return;
    const opening = btn.getAttribute("aria-expanded") !== "true";
    setOpen(btn, opening);
    const i = open.indexOf(btn);
    if (i !== -1) open.splice(i, 1);
    if (opening) {
      open.push(btn);
      while (open.length > MAX_OPEN_ROWS) setOpen(open.shift(), false);
    }
  });
  // Start loading a row's photos once the pointer or focus reaches its arrow, so they're ready as it opens
  const warm = (e) => {
    const btn = e.target.closest?.(".item-more");
    if (btn) $(btn.getAttribute("aria-controls")).querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = "eager"; });
  };
  root.addEventListener("pointerover", warm);
  root.addEventListener("focusin", warm);
}

function picked(root, kind) {
  return [...root.querySelectorAll(`input[data-kind="${kind}"]:checked`)].map((i) => i.value);
}

// "Add 2 more and pay $39 for 3": nudge towards the next deal tier (nothing once every quick feature is picked)
function nextDealHint(n) {
  if (!n) return "";
  const next = MENU_DEALS.packs.find((p) => p.count > n);
  if (next) return ` · Add ${next.count - n} more and pay ${money(next.price)} for ${next.count}`;
  const left = DEAL_FEATURES.length - n;
  return left > 0 ? ` · Add ${left} more and get all ${DEAL_FEATURES.length} for ${money(MENU_DEALS.all)}` : "";
}

function dealsText() {
  return [...MENU_DEALS.packs.map((p) => `Any ${p.count} for ${money(p.price)}`), `All ${DEAL_FEATURES.length} for ${money(MENU_DEALS.all)}`].join(" · ");
}

// Small line under a feature's name: which models it's for, what it needs, and any add-on price
function featureSub(f) {
  return [f.only, needsText(f), f.addOn ? `Only ${addOnText(f)}` : ""].filter(Boolean).join(" · ");
}

// ---- Coding Menu page ----
function renderMenu() {
  const root = $("menu");
  if (!root) return;
  const groups = [...new Set(FEATURES.map((f) => f.group))];
  root.innerHTML = groups.map((g) => `
    <h3 class="item-group">${esc(g)}</h3>
    <div class="items">
      ${FEATURES.filter((f) => f.group === g)
        .map((f) => itemRow({ kind: "feature", id: f.id, name: f.name, price: money(f.price), sub: featureSub(f), desc: f.desc, note: f.note, img: f.img, icon: f.icon, closeUp: f.closeUp }))
        .join("")}
    </div>`).join("") + `
    <div class="total-bar">
      <p id="menuSummary"></p>
      <a class="btn btn-primary btn-sm" href="enquire.html" data-quote>Get a quote</a>
    </div>`;
  wireRows(root);

  const update = () => {
    menuPicked = picked(root, "feature");
    updateQuoteLinks();
    const el = $("menuSummary");
    if (!menuPicked.length) {
      el.innerHTML = `<b>${dealsText()}</b>`;
      return;
    }
    const m = menuQuote(menuPicked);
    const more = nextDealHint(m.dealCount);
    el.innerHTML = `${m.count} selected · Total <b class="total-num">${money(m.total)}</b>` +
      (m.saved ? ` <span class="save-pill">Save ${money(m.saved)}</span>` : "") + more;
  };
  root.addEventListener("change", update);
  update();
}

// ---- eligibility checker (service pages) ----
function buildChecker() {
  const root = $("checker");
  const svc = SERVICES[pageService];
  if (!root || !svc) return;
  const has = (c) => svc.checks.includes(c);

  root.innerHTML = `
    <div class="grid">
      <label>Make<select id="make"></select></label>
      <label>Model<select id="model" disabled><option value="">Select make first…</option></select></label>
      <label>Body / chassis
        <select id="chassis" disabled><option value="">Select model first…</option></select>
        <small class="hint">Not sure? Pick "I'm not sure". We can find it from your VIN.</small>
      </label>
      ${has("build") ? `
      <label>Build date (month / year)
        <div class="row">
          <select id="buildMonth" aria-label="Build month"></select>
          <select id="buildYear" aria-label="Build year"></select>
        </div>
        <small class="hint">Look for the build date on the sticker inside the driver's door jamb.</small>
      </label>` : ""}
      ${has("engine") ? `
      <label>Engine / fuel
        <select id="engine">
          <option value="">Select…</option>
          <option value="petrol">Petrol</option>
          <option value="mhev">Petrol mild-hybrid (48V)</option>
          <option value="diesel">Diesel</option>
          <option value="phev">Plug-in hybrid (e.g. 330e, 530e, 45e)</option>
          <option value="ev">Fully electric (e.g. i4, iX)</option>
          <option value="unsure">I'm not sure</option>
        </select>
      </label>` : ""}
      ${has("trans") ? `
      <label>Transmission
        <select id="trans">
          <option value="">Select…</option>
          <option value="auto">Automatic</option>
          <option value="manual">Manual</option>
          <option value="unsure">I'm not sure</option>
        </select>
      </label>` : ""}
      ${Object.entries(REQUIREMENTS).filter(([key]) => has(key)).map(([key, r]) => `
      <label>${esc(r.question)}
        <select data-req="${key}">
          <option value="">Select…</option>
          <option value="yes">${esc(r.yes)}</option>
          <option value="no">${esc(r.no)}</option>
          <option value="unsure">I'm not sure</option>
        </select>
        <small class="hint">${esc(r.hint)}</small>
      </label>`).join("")}
    </div>
    <div id="result" class="result" hidden></div>`;

  const make = $("make"), model = $("model"), chassis = $("chassis"), result = $("result");
  const bm = $("buildMonth"), by = $("buildYear"), engine = $("engine"), trans = $("trans");
  const reqs = [...root.querySelectorAll("[data-req]")];

  fill(make, [...Object.keys(svc.vehicles).map((m) => [m, m]), [OTHER, "Other make"], [UNSURE, "I'm not sure"]], "Select make…");
  if (bm) {
    fill(bm, [...MONTHS.map((m, i) => [String(i + 1), m]), [UNSURE, "Not sure"]], "Month…");
    fill(by, [...yearOptions(), [UNSURE, "Not sure"]], "Year…");
  }

  make.addEventListener("change", () => {
    const models = svc.vehicles[make.value];
    if (models) {
      fill(model, [...Object.keys(models).map((m) => [m, m]), [OTHER, "Other / not listed"], [UNSURE, "I'm not sure"]], "Select model…");
      model.disabled = false;
    } else {
      fill(model, [], make.value ? "N/A" : "Select make first…");
      model.disabled = true;
    }
    model.dispatchEvent(new Event("change"));
  });

  model.addEventListener("change", () => {
    const list = svc.vehicles[make.value]?.[model.value];
    if (list) {
      fill(chassis, [...list.map((c, i) => [String(i), c.label]), [UNSURE, "I'm not sure"]], "Select body / chassis…");
      chassis.disabled = false;
      if (list.length === 1) chassis.value = "0";
    } else {
      fill(chassis, [], model.value ? "N/A" : "Select model first…");
      chassis.disabled = true;
    }
    evaluate();
  });

  [chassis, bm, by, engine, trans, ...reqs].forEach((el) => el && el.addEventListener("change", evaluate));

  // Some models switched from iDrive 6 to iDrive 7 part-way through production (vehicles.js `idrive7`).
  // Returns null (no rule), "before" (iDrive 6), "between" (changeover period), "after" (iDrive 7) or "unknown".
  function iDrive7State(c) {
    const rule = c.idrive7;
    if (!rule) return null;
    const cluster = reqs.find((s) => s.dataset.req === "cluster")?.value;
    if (rule.digitalOk && cluster === "yes") return "after"; // full digital cluster cars always had iDrive 7
    const y = by?.value, m = bm?.value;
    if (!y || y === UNSURE) return "unknown";
    const cmp = (ref) => (+y !== ref.year ? Math.sign(+y - ref.year) : m && m !== UNSURE ? Math.sign(+m - ref.month) : null);
    const from = cmp(rule.from), sure = cmp(rule.sure);
    if (from === -1) return rule.digitalOk && cluster !== "no" ? "unknown" : "before";
    if (sure !== null && sure >= 0) return "after";
    return from === null || sure === null ? "unknown" : "between";
  }

  // The chassis the selection could be: one, or every supported version of the model when "I'm not sure"
  function pickedCars() {
    const list = svc.vehicles[make.value]?.[model.value];
    if (!list || chassis.value === "") return [];
    return (chassis.value === UNSURE ? list : [list[+chassis.value]]).filter((c) => c && c.status !== "excluded");
  }

  // Coding Menu: which features this car can have, given its model and its equipment answers
  function featureFit() {
    const ans = Object.fromEntries(reqs.map((s) => [s.dataset.req, s.value]));
    const cars = pickedCars();
    return FEATURES.map((f) => {
      // a model limit only rules the feature out when it applies to every version this could be
      const limits = cars.map((c) => carLimit(f, c.code));
      const hit = limits.find(Boolean);
      if (hit && limits.every((l) => l && l.state === "no")) return { f, state: "no", why: hit.why };
      const missing = f.needs.filter((k) => ans[k] === "no");
      const unknown = f.needs.filter((k) => ans[k] !== "yes" && ans[k] !== "no");
      const label = (keys) => keys.map((k) => REQUIREMENTS[k].label).join(" + ");
      if (missing.length) return { f, state: "no", why: `Needs ${label(missing)}` };
      if (hit) return { f, state: "maybe", why: limits.every(Boolean) ? (limits.find((l) => l.state === "maybe") || hit).why : "Depends which version you have" };
      if (unknown.length) return { f, state: "maybe", why: `Only with ${label(unknown)}` };
      return { f, state: "yes", why: "" };
    });
  }

  // Remember the car and result so the quote page can include them
  function remember() {
    const idx = chassis.value;
    const list = svc.vehicles[make.value]?.[model.value];
    const c = list && idx !== "" && idx !== UNSURE ? list[+idx] : null;
    const fields = {
      "Make": text(make),
      "Model": text(model),
      "Chassis": c ? `${c.label}${c.trims ? " (" + c.trims + ")" : ""}` : text(chassis),
    };
    if (bm) fields["Build date"] = `${text(bm)} ${text(by)}`;
    if (engine) fields["Engine"] = text(engine);
    if (trans) fields["Transmission"] = text(trans);
    for (const s of reqs) fields[REQUIREMENTS[s.dataset.req].label.replace(/^./, (c) => c.toUpperCase())] = text(s);
    if (svc.menu && !result.hidden && !result.classList.contains("no"))
      fields["Menu features it can have"] = featureFit().filter((x) => x.state === "yes").map((x) => x.f.name).join(", ") || "-";
    fields[`Checker result (${svc.name})`] = result.hidden ? "Not checked" : result.dataset.verdict;
    const car = [make, model].map(text).filter((v) => v !== "-" && !/not sure|other/i.test(v)).join(" ");
    const built = bm && by.value && by.value !== UNSURE
      ? `, built ${bm.value && bm.value !== UNSURE ? text(bm) + " " : ""}${by.value}` : "";
    store("rc-checker", {
      service: svc.name,
      car: car ? `${car}${c ? " " + c.code : ""}${built}` : "",
      verdict: result.hidden ? "" : result.dataset.verdict,
      cls: result.hidden ? "" : result.className.replace("result ", ""),
      fields,
    });
  }

  // Each check pushes a reason: "no" beats "check" beats "yes".
  function evaluate() {
    if (!make.value) { result.hidden = true; return; }
    const no = [], check = [], info = [];

    if (make.value === OTHER || make.value === UNSURE) {
      check.push(`We code ${svc.makes} models for this service. If you're not sure what you have, send an enquiry and we'll tell you.`);
    } else if (!model.value) {
      result.hidden = true; return;
    } else if (model.value === OTHER || model.value === UNSURE) {
      check.push("That model isn't on our list, or you're not sure which it is. Send an enquiry (your VIN helps) and we'll check it for you.");
    } else if (!chassis.value) {
      result.hidden = true; return;
    } else {
      const list = svc.vehicles[make.value][model.value];
      const candidates = chassis.value === UNSURE ? list : [list[+chassis.value]];
      const live = candidates.filter((c) => c.status !== "excluded");

      if (live.length === 0) {
        no.push(candidates[0].note || "This model isn't supported.");
      } else {
        if (chassis.value === UNSURE && live.length < candidates.length)
          check.push(`Some ${model.value} versions are supported and some aren't. Your VIN tells us exactly which one you have.`);
        for (const c of live) {
          const i7 = iDrive7State(c);
          if (i7 === "before") (live.length === 1 ? no : check).push(c.idrive7.msg);
          else if (i7 === "between") check.push(c.idrive7.msg);
          else if (i7 === "unknown") (c.idrive7.digitalOk ? info : check).push(c.idrive7.msg);
          if (i7 === "before" && live.length === 1) continue;
          if (c.status === "conditional") check.push(c.note);
          else if (c.note) info.push(c.note);
        }

        const cutoff = live.find((c) => c.cutoff)?.cutoff;
        if (cutoff && bm) {
          const y = by.value, m = bm.value;
          if (!y || y === UNSURE) {
            check.push("We need the build date. Anything from February 2021 or earlier qualifies. It's on the sticker in the driver's door jamb.");
          } else if (+y > cutoff.year || (+y === cutoff.year && m && m !== UNSURE && +m >= cutoff.month)) {
            no.push("Your car was built in March 2021 or later. BMW locked the coding on cars from that date, so it can't be added.");
          } else if (+y === cutoff.year && (!m || m === UNSURE)) {
            check.push("Your car was built in 2021. January and February 2021 builds qualify, but March onwards don't. Please check the build month.");
          }
        }

        if (engine && live.some((c) => c.mhevRisk) && engine.value === "petrol")
          info.push("Some M340i, M440i, M550i, 40i and M50i cars have a hidden 48V mild-hybrid system even though the badge doesn't say hybrid. We'll confirm this on your car.");
      }
    }

    if (engine) {
      const badEngine = {
        diesel: "Diesel engines aren't supported. BMW doesn't offer factory remote start on diesels.",
        mhev: "48V mild-hybrid cars aren't supported.",
        phev: "Plug-in hybrids (330e, 530e, X5 45e, etc.) can't use this coding.",
        ev: "Electric cars have no engine to remote-start.",
      };
      if (badEngine[engine.value]) no.push(badEngine[engine.value]);
      else if (engine.value !== "petrol") check.push("We need to confirm your car is pure petrol, not diesel or hybrid.");
    }
    if (trans) {
      if (trans.value === "manual") no.push("Manual cars aren't supported. The feature needs an automatic transmission.");
      else if (trans.value !== "auto") check.push("We need to confirm your car has an automatic transmission.");
    }
    let cls, title;
    if (no.length) { cls = "no"; title = "Sorry, this car isn't eligible"; }
    else if (check.length) { cls = "check"; title = "Possibly eligible. We'll need to confirm a few details"; }
    else { cls = "yes"; title = "Good news: your car looks eligible"; }

    // Coding Menu: list each feature as available, not available, or depends on equipment
    const fit = svc.menu && cls !== "no" ? featureFit() : [];
    const fitList = fit.length ? `
      <p class="fit-head">Features for your car</p>
      <ul class="fit">${fit.map(({ f, state, why }) =>
        `<li class="fit-${state}"><span>${esc(f.name)}</span>${why ? `<small>${esc(why)}</small>` : ""}</li>`).join("")}
      </ul>` : "";

    const reasons = cls === "no" ? no : cls === "check" ? check : [];
    result.className = "result " + cls;
    result.innerHTML =
      `<h3>${title}</h3>` +
      (reasons.length ? `<ul>${reasons.map((r) => `<li>${r}</li>`).join("")}</ul>` : "") +
      (info.length && cls !== "no" ? `<ul class="info">${info.map((r) => `<li>${r}</li>`).join("")}</ul>` : "") +
      fitList +
      (cls === "no"
        ? `<p>Think we've got it wrong? You can still <a href="${quoteHref()}" data-quote>send an enquiry</a> and we'll double-check.</p>`
        : `<p><a class="btn btn-primary" href="${quoteHref()}" data-quote>Get a quote</a></p>`);
    result.hidden = false;
    result.dataset.verdict = title;
    remember();
  }
}

// ---- quote page ----
function buildQuotePage() {
  const root = $("quote-items");
  if (!root) return;
  const params = new URLSearchParams(location.search);

  // After a quote is sent, the page reloads as enquire.html?sent=1 and shows the thank-you message
  if (params.has("sent")) {
    const sent = load("rc-sent");
    store("rc-sent", null); // a refresh shouldn't show it again
    if (sent) {
      showThanks($("quote"), sent.data, sent.q, sent.car);
      if (typeof gtag === "function") gtag("event", "generate_lead", { currency: "AUD", value: sent.q.total }); // counts quote requests in Google Analytics
      return;
    }
    history.replaceState(null, "", "enquire.html"); // opened directly: show the normal quote page
  }

  const pickS = (params.get("pick") || "").split(",");
  const pickF = (params.get("f") || "").split(",");

  const services = Object.entries(SERVICES).filter(([, s]) => !s.menu);
  root.innerHTML = `
    <h3 class="item-group">Services</h3>
    <div class="items">
      ${services.map(([slug, s]) => itemRow({
        kind: "service", id: slug, name: s.name, price: money(s.price), checked: pickS.includes(slug),
        sub: [s.time, s.addOn ? `${money(s.addOn.price)} with ${SERVICES[s.addOn.with].name}` : ""].filter(Boolean).join(" · "),
        desc: s.short, link: s.page, img: s.img, icon: s.icon,
      })).join("")}
    </div>
    <h3 class="item-group">Coding Menu <small>${dealsText()}</small></h3>
    <div class="items">
      ${FEATURES.map((f) => itemRow({
        kind: "feature", id: f.id, name: f.name, price: money(f.price), checked: pickF.includes(f.id), sub: featureSub(f),
        desc: f.desc, note: f.note, img: f.img, icon: f.icon, closeUp: f.closeUp,
      })).join("")}
    </div>
    <h3 class="item-group">Something else</h3>
    <div class="items">
      ${itemRow({ kind: "other", id: "other", name: "Other coding", price: "Quote", sub: "Tell us what you're after in the message", checked: params.has("other"), icon: "chat" })}
    </div>`;
  wireRows(root);

  // Car details, prefilled from the eligibility checker if the customer used one
  fill($("qMonth"), MONTHS.map((m, i) => [String(i + 1), m]), "Month…");
  fill($("qYear"), yearOptions(), "Year…");
  const chk = load("rc-checker");
  const form = $("quote");
  form.vin.addEventListener("input", () => {
    const pos = form.vin.selectionStart;
    form.vin.value = form.vin.value.toUpperCase();
    form.vin.setSelectionRange(pos, pos);
  });
  if (chk && chk.car) {
    form.car.value = chk.car;
    const note = $("checkerNote");
    note.hidden = false;
    note.className = `result ${chk.cls || "check"}`;
    note.innerHTML = `<p><b>From the ${esc(chk.service)} checker:</b> ${esc(chk.car)}${chk.verdict ? `<br>${esc(chk.verdict)}` : ""}</p>`;
  }

  const selection = () => ({
    services: picked(root, "service"),
    features: picked(root, "feature"),
    other: picked(root, "other").length > 0,
  });

  const update = () => {
    const sel = selection();
    const q = buildQuote(sel);
    // show add-on prices as discounted when their partner service is ticked
    const addOns = [...services, ...FEATURES.map((f) => [f.id, f])].filter(([, x]) => x.addOn);
    for (const [id, x] of addOns) {
      root.querySelector(`[data-price="${id}"]`).innerHTML = sel.services.includes(x.addOn.with)
        ? `<s>${money(x.price)}</s> ${money(x.addOn.price)}`
        : money(x.price);
    }
    $("quote-summary").innerHTML = summaryHtml(q);
    $("quoteBar").hidden = !q.count;
    $("quoteBarText").innerHTML = `${q.count} item${q.count === 1 ? "" : "s"} · Total <b class="total-num">${money(q.total)}</b>${q.other ? "+" : ""}` +
      (q.saved ? ` <span class="save-pill">Save ${money(q.saved)}</span>` : "");
    $("pickErr").hidden = true;
  };
  root.addEventListener("change", update);
  update();

  form.addEventListener("submit", (e) => submitQuote(e, form, selection));
}

function summaryHtml(q) {
  if (!q.count) return `<p class="muted">Nothing selected yet. Tick at least one item above.</p>`;
  return `
    <table class="sum">
      <tbody>
        ${q.lines.map((l) => `<tr><td>${esc(l.name)}</td><td>${l.price == null ? "Quote" : money(l.price)}</td></tr>`).join("")}
        ${q.discounts.map((d) => `<tr class="sum-disc"><td>${esc(d.name)}</td><td>−${money(d.amount)}</td></tr>`).join("")}
      </tbody>
      <tfoot>
        <tr class="sum-total"><td>Total${q.other ? " <small>+ other coding to quote</small>" : ""}</td><td>${money(q.total)} <small>AUD</small></td></tr>
      </tfoot>
    </table>
    <p class="hint">Estimated price. We confirm your final price from your VIN before booking. No fix, no fee: you only pay once it's working.</p>`;
}

function quoteText(q) {
  const lines = q.lines.map((l) => `- ${l.name}: ${l.price == null ? "to quote" : money(l.price)}`);
  const disc = q.discounts.map((d) => `- ${d.name}: -${money(d.amount)}`);
  return [...lines, ...disc, `Estimated total: ${money(q.total)} AUD${q.other ? " + other coding to quote" : ""}`].join("\n");
}

async function submitQuote(e, form, selection) {
  e.preventDefault();
  const statusEl = $("formStatus"), btn = $("submitBtn");
  statusEl.className = "status";
  const sel = selection();
  const q = buildQuote(sel);
  if (!q.count) {
    $("pickErr").hidden = false;
    $("quote-items").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  const data = Object.fromEntries(new FormData(form));
  if (data._honey) return; // bot

  const chk = load("rc-checker");
  const car = data.car.trim();
  const shortList = [
    ...sel.services.map((s) => SERVICES[s].name),
    ...(sel.features.length ? [`${sel.features.length} menu feature${sel.features.length > 1 ? "s" : ""}`] : []),
    ...(sel.other ? ["other coding"] : []),
  ].join(" + ");

  const payload = {
    _subject: `Redline Coding quote ${money(q.total)}${q.other ? "+" : ""}: ${shortList}${car ? " – " + car : ""} (${data.name})`,
    _template: "table",
    _replyto: data.email,
    // Confirmation email FormSubmit sends to the customer (needs the field to be named "email")
    _autoresponse: autoReply(data.name, q, car),
    "Name": data.name,
    "email": data.email,
    "Phone": data.phone || "-",
    "Suburb": data.location || "-",
    "Mobile or drop-off": data.service || "-",
    "Items": q.lines.map((l) => `${l.name} (${l.price == null ? "quote" : money(l.price)})`).join(", "),
    "Discounts": q.discounts.map((d) => `${d.name} (-${money(d.amount)})`).join(", ") || "-",
    "Estimated total": `${money(q.total)} AUD${q.other ? " + other coding to quote" : ""}`,
    "Car": car || "-",
    "Build date": [text($("qMonth")), text($("qYear"))].filter((v) => v !== "-").join(" ") || "-",
    "VIN": (data.vin || "-").toUpperCase(),
    ...(chk && chk.fields ? chk.fields : {}),
    "Message": data.message || "-",
    // proof of agreement: which terms they ticked, and when
    "Agreed to terms": `Yes, ticked on the quote form (booking terms, ${TERMS_VERSION} version)`,
    "Agreed at": `${new Date().toLocaleString("en-AU", { timeZone: "Australia/Perth", dateStyle: "medium", timeStyle: "medium" })} Perth time`,
  };

  if (!(await confirmQuote(q, data, car))) return; // customer chose to go back and edit

  btn.disabled = true;
  btn.textContent = "Sending…";
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${ENQUIRY_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === "false" || json.success === false) throw new Error(json.message || res.statusText);
    store("rc-sent", { data: { name: data.name, email: data.email, vin: data.vin || "" }, q, car });
    if (load("rc-sent")) {
      location.replace("enquire.html?sent=1"); // reload as the "sent" page, a real page Google Ads can count as a booking
    } else { // storage blocked: thank them right here instead
      if (typeof gtag === "function") gtag("event", "generate_lead", { currency: "AUD", value: q.total });
      showThanks(form, data, q, car);
    }
  } catch (err) {
    statusEl.className = "status err";
    statusEl.textContent = `Sorry, your quote request didn't send (${err.message}). Please try again or email ${CONTACT_EMAIL} directly.`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Send quote request";
  }
}

// Keep in step with "Last updated" on terms.html, so each quote records which terms were agreed to
const TERMS_VERSION = "December 2026";

const ELIGIBILITY_NOTE = "We assess your car's eligibility before anything is booked. You won't be charged for any feature your car already has, or for anything that can't be coded on it. You only pay once it's working.";

// Review step: shows the request and the eligibility note. Resolves true to send, false to go back.
function confirmQuote(q, data, car) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "confirm";
    dlg.setAttribute("aria-labelledby", "confirmTitle");
    dlg.innerHTML = `
      <div class="confirm-inner">
        <h2 id="confirmTitle">Check your request</h2>
        <p class="muted">Here's what we'll send. Nothing is booked or charged yet.</p>
        ${summaryHtml(q)}
        <dl class="confirm-details">
          <div><dt>Car</dt><dd>${esc(car || "Not given")}${data.vin ? ` · VIN ${esc(data.vin.toUpperCase())}` : ""}</dd></div>
          <div><dt>Contact</dt><dd>${esc(data.name)} · ${esc(data.email)}${data.phone ? ` · ${esc(data.phone)}` : ""}</dd></div>
          <div><dt>Where</dt><dd>${esc(data.service)}${data.location ? `, ${esc(data.location)}` : ""}</dd></div>
          <div><dt>Terms</dt><dd>Agreed (booking terms, ${TERMS_VERSION})</dd></div>
        </dl>
        <div class="confirm-note">
          <p class="confirm-note-title">Your eligibility will be assessed first</p>
          <p>${ELIGIBILITY_NOTE}</p>
        </div>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" data-act="back">Go back and edit</button>
          <button type="button" class="btn btn-primary" data-act="send">Confirm and send</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);
    const done = (ok) => { dlg.close(); dlg.remove(); resolve(ok); };
    dlg.querySelector('[data-act="send"]').addEventListener("click", () => done(true));
    dlg.querySelector('[data-act="back"]').addEventListener("click", () => done(false));
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); done(false); }); // Escape key
    dlg.showModal();
    dlg.querySelector('[data-act="send"]').focus({ preventScroll: true });
    dlg.scrollTop = 0;
  });
}

function autoReply(name, q, car) {
  const first = name.trim().split(/\s+/)[0];
  return `Hi ${first},

Thanks for requesting a quote from Redline Coding${car ? ` for your ${car}` : ""}. Here's what you asked for:

${quoteText(q)}

We'll check your car's eligibility (from your VIN if you gave one) and get back to you within one business day with your final price and available times, either mobile anywhere in Perth or drop-off.

${ELIGIBILITY_NOTE}

Before we code, please make sure:
- the car has been driven recently, so the battery is charged
- the battery isn't too old
- the battery hasn't been drained, and the car hasn't been sitting unused for an extended period
We connect a battery charger while we work, but a weak battery can still let the voltage drop mid-coding, which can corrupt a module. If you're unsure about any of these, let us know before we book.

You agreed to our booking terms (${TERMS_VERSION} version) when you sent this request. You can read them any time: https://redlinecoding.com.au/terms.html

Need to add something? Just send another quote request through the website.

Redline Coding
BMW Coding Services, Perth

Redline Coding is an independent business and is not affiliated with BMW AG or Toyota Motor Corporation.`;
}

function showThanks(form, data, q, car) {
  const first = data.name.trim().split(/\s+/)[0];
  const box = document.createElement("div");
  box.className = "card thanks-card";
  box.setAttribute("role", "status");
  box.tabIndex = -1;
  box.innerHTML = `
    <div class="thanks">
      <div class="thanks-tick" aria-hidden="true"></div>
      <h3>Thanks, ${esc(first)}! Your quote request is in.</h3>
      <p>We've emailed a copy to <b>${esc(data.email)}</b>. If you can't see it, check your spam folder.</p>
      <ol>
        <li>We check ${car ? "your " + esc(car) : "your car"}${data.vin ? " using your VIN" : ""}.</li>
        <li>We reply within one business day with your final price and available times.</li>
      </ol>
      <p class="thanks-note">${ELIGIBILITY_NOTE}</p>
    </div>
    <h3 class="sum-head">Your quote</h3>
    ${summaryHtml(q)}`;
  const wrap = document.createElement("div"); // keeps the page width and spacing the form had
  wrap.className = "wrap thanks-wrap";
  wrap.append(box);
  form.replaceWith(wrap);
  const bar = $("quoteBar");
  if (bar) bar.hidden = true;
  box.focus();
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---- deal wording that must match MENU_DEALS ("All 9 for $99", number of quick features) ----
function fillDeals() {
  const all = `${DEAL_FEATURES.length} for ${money(MENU_DEALS.all)}`;
  const packs = MENU_DEALS.packs.map((p) => `any ${p.count} for ${money(p.price)}`);
  document.querySelectorAll("[data-deal]").forEach((el) => {
    const k = el.dataset.deal;
    if (k === "all") el.textContent = `All ${all}`;
    if (k === "count") el.textContent = DEAL_FEATURES.length;
    if (k === "packs") el.textContent = `${packs.join(", ")}, or all ${all}`;
  });
}

// ---- service page: fill hero facts and price from SERVICES ----
function fillServiceFacts() {
  const svc = SERVICES[pageService];
  if (!svc) return;
  document.querySelectorAll("[data-fill]").forEach((el) => {
    const key = el.dataset.fill;
    if (key === "price") el.textContent = money(svc.price);
    if (key === "time") el.textContent = svc.time;
  });
}

// YouTube only loads when the visitor presses play (keeps pages fast)
function liteYouTube() {
  document.querySelectorAll("button.yt[data-yt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.yt}?autoplay=1&rel=0`;
      f.title = btn.dataset.title || "YouTube video";
      f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      f.allowFullscreen = true;
      btn.replaceWith(f);
    });
  });
}

// Sections below the fold fade up gently as they scroll into view
function revealOnScroll() {
  if (document.body.dataset.page === "quote") return;
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let alive = false; // the observer reports every element once straight away; if it doesn't, show everything
  setTimeout(() => {
    if (alive) return;
    io.disconnect();
    document.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
  }, 1500);
  // Once it has arrived, drop the classes so the element's own hover transitions work again
  const settle = (ev) => {
    const el = ev.currentTarget;
    if (ev.target !== el || ev.pseudoElement || ev.propertyName !== "opacity") return;
    el.classList.remove("reveal", "in");
    el.style.transitionDelay = "";
    el.removeEventListener("transitionend", settle);
  };
  const io = new IntersectionObserver((entries) => {
    alive = true;
    let n = 0; // things arriving together come in one after another
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      if (!e.target.classList.contains("reveal")) continue;
      e.target.style.transitionDelay = `${Math.min(n++, 6) * 70}ms`;
      e.target.classList.add("in");
    }
  }, { rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll(".svc-card, .features article, .steps li, .price-card, .bundle, .demo, main .card, .cta-card, .faq, .items, " +
    ".section > .h2, .spotlight, .about-text, .about-shots, .look-wide, .looks-grid .look, .store-block, .shots-2 > figure, .cars")
    .forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return; // already on screen: leave as is
      el.classList.add("reveal");
      el.addEventListener("transitionend", settle);
      io.observe(el);
    });
}

// ---- "Cars we code" page: built from the checkers' vehicle lists, so it always matches them ----
function renderCars() {
  if (!$("cars-remote-start")) return;
  const lists = { "remote-start": REMOTE_START_VEHICLES, "coding-menu": MENU_VEHICLES };
  const parts = (code) => code.split("/").map((c) => c.trim());
  const notesOf = (r) => [r.note, r.idrive7 && r.idrive7.msg].filter(Boolean);
  // items: [{ html, notes }]. A note every item shares is shown once under the list instead of repeating.
  const row = (title, items) => {
    if (!items.length) return "";
    const shared = items.length > 1 ? items[0].notes.filter((n) => items.every((i) => i.notes.includes(n))) : [];
    const li = items.map((i) => `<li>${i.html}${i.notes.filter((n) => !shared.includes(n)).map((n) => `<small>${esc(n)}</small>`).join("")}</li>`);
    return `<div class="car-row"><h3>${esc(title)}</h3><div><ul>${li.join("")}</ul>${shared.map((n) => `<p class="car-note">${esc(n)}</p>`).join("")}</div></div>`;
  };

  // Cars each service can do (eligible, or "check your VIN" for conditional ones)
  for (const [svc, list] of Object.entries(lists)) {
    const html = [];
    for (const [make, models] of Object.entries(list)) {
      for (const [model, rows] of Object.entries(models)) {
        const items = rows.filter((r) => r.status !== "excluded").map((r) => ({
          html: `${esc(r.label)}${r.trims ? ` <span class="car-trims">${esc(r.trims)}</span>` : ""}` +
            `${r.status === "conditional" ? ` <span class="car-tag">We check your VIN</span>` : ""}` +
            `${r.cutoff === null ? ` <span class="car-tag car-tag-yes">Any build year</span>` : ""}`,
          notes: notesOf(r),
        }));
        html.push(row(`${make} ${model}`, items));
      }
    }
    $(`cars-${svc}`).innerHTML = html.join("");
  }

  // Cars neither service can do, plus the ones only remote start can't do
  const allowed = (svc, code) => Object.values(lists[svc]).some((models) => Object.values(models).some((rows) =>
    rows.some((r) => r.status !== "excluded" && parts(r.code).some((p) => parts(code).includes(p)))));
  const seen = new Set();
  const groups = {};
  for (const [svc, list] of Object.entries(lists)) {
    for (const [make, models] of Object.entries(list)) {
      for (const [model, rows] of Object.entries(models)) {
        for (const r of rows.filter((x) => x.status === "excluded")) {
          if (parts(r.code).every((p) => seen.has(p))) continue;
          parts(r.code).forEach((p) => seen.add(p));
          const other = svc === "remote-start" ? "coding-menu" : "remote-start";
          const onlyThis = allowed(other, r.code);
          (groups[`${make} ${model}`] ||= []).push({
            html: `${esc(r.label)}${onlyThis ? ` <span class="car-tag">${svc === "remote-start" ? "No remote start, Coding Menu OK" : "No Coding Menu"}</span>` : ""}`,
            notes: r.note ? [r.note] : [],
          });
        }
      }
    }
  }
  $("cars-excluded").innerHTML = Object.entries(groups).map(([title, items]) => row(title, items)).join("");
}

// FAQ answers slide open and closed like the menu rows (native <details>, height animated here)
function smoothFaq() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll(".faq details").forEach((d) => {
    let anim = null;
    d.querySelector("summary").addEventListener("click", (e) => {
      if (reduce.matches || !d.animate) return; // plain instant toggle
      e.preventDefault();
      const closing = d.open && !d.classList.contains("closing");
      const from = d.offsetHeight; // measured before cancelling, so a reversed slide starts where it is
      anim?.cancel();
      d.open = !closing;
      const to = d.offsetHeight;
      d.open = true; // stay open while sliding shut so the answer stays visible
      d.classList.toggle("closing", closing); // flips the arrow straight away
      d.style.overflow = "hidden";
      anim = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: 300, easing: "ease" });
      anim.finished.then(() => {
        anim = null;
        d.style.overflow = "";
        if (closing) { d.open = false; d.classList.remove("closing"); }
      }, () => {}); // cancelled by another click: that click has taken over
    });
  });
}

// Clicking a toggle quickly (double or triple click) shouldn't highlight the text around it.
// Only multi-clicks are stopped, so text can still be selected by dragging.
document.addEventListener("mousedown", (e) => {
  if (e.detail > 1 && e.target.closest(".faq summary, .item-more, .item-main")) e.preventDefault();
});

// ---- tap a photo or app clip to see it big: it grows out of the page over a blurred grey haze ----
// Arrows, keys or a sideways swipe go to the next one in the same section.
// Esc, the close button, a tap on the haze or picture, or a swipe down puts it back where it came from.
const ZOOM = ".app-shot, a.look, [data-zoom], .shots-2 img, .about-shots img, .item-shots img, .demo-photo img";

function zoomGallery() {
  if (!document.querySelector(ZOOM)) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const EASE = "cubic-bezier(.22, 1, .36, 1)";
  const OPEN = { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0px 0px round 14px)" };
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.setAttribute("aria-label", "Full-screen view");
  dlg.innerHTML = '<div class="lightbox-haze"></div>' +
    '<div class="lightbox-top"><span class="lightbox-count" aria-live="polite"></span>' +
    `<button type="button" class="lightbox-btn lightbox-close" aria-label="Close">${icon("M6 6l12 12M18 6L6 18")}</button></div>` +
    `<button type="button" class="lightbox-btn lightbox-prev" aria-label="Previous">${icon("M15 5l-7 7 7 7")}</button>` +
    `<button type="button" class="lightbox-btn lightbox-next" aria-label="Next">${icon("M9 5l7 7-7 7")}</button>`;
  document.body.append(dlg);
  const haze = dlg.querySelector(".lightbox-haze");
  const count = dlg.querySelector(".lightbox-count");
  const ui = [...dlg.querySelectorAll(".lightbox-top, .lightbox-prev, .lightbox-next")];
  let list = [], at = 0, media = null, lifted = null, closing = false;

  const mediaOf = (el) => (el.matches("img, video") ? el : el.querySelector("video, img"));
  const groupOf = (el) => el.closest(".item-shots, .shots-2, .about-shots, section") || document.body;
  const px = (v) => parseFloat(v) || 0;

  function ratioOf(el) {
    const m = mediaOf(el);
    const w = m.videoWidth || m.naturalWidth || +m.getAttribute("width") || 16;
    const h = m.videoHeight || m.naturalHeight || +m.getAttribute("height") || 9;
    return w / h;
  }

  // Where the picture sits when open: as big as fits, clear of the buttons
  function frame(ratio) {
    const W = dlg.clientWidth, H = dlg.clientHeight, phone = W < 760;
    const pad = phone ? 76 : 68, side = phone ? 12 : 84;
    const maxH = H - pad * 2;
    let w = Math.min(W - side * 2, 1600), h = w / ratio;
    if (h > maxH) { h = maxH; w = h * ratio; }
    return { left: (W - w) / 2, top: pad + (maxH - h) / 2, width: w, height: h };
  }
  function place(m, r) {
    Object.assign(m.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  }

  // The transform that lays the open picture back over its spot on the page, cropped the way it is there
  function overThumb(el, r) {
    const s = mediaOf(el), t = s.getBoundingClientRect();
    if (!t.width || t.bottom < 0 || t.top > innerHeight) return null; // not on screen: just fade
    const contain = getComputedStyle(s).objectFit === "contain";
    const k = (contain ? Math.min : Math.max)(t.width / r.width, t.height / r.height);
    const ix = contain ? 0 : Math.max(0, (r.width - t.width / k) / 2);
    const iy = contain ? 0 : Math.max(0, (r.height - t.height / k) / 2);
    const dx = t.left + t.width / 2 - (r.left + r.width / 2);
    const dy = t.top + t.height / 2 - (r.top + r.height / 2);
    const round = px(getComputedStyle(s).borderTopLeftRadius) || px(getComputedStyle(el).borderTopLeftRadius);
    return { transform: `translate(${dx}px, ${dy}px) scale(${k})`, clipPath: `inset(${iy}px ${ix}px round ${round / k}px)` };
  }

  function makeMedia(el) {
    const src = mediaOf(el);
    let m;
    if (src.tagName === "VIDEO") {
      m = document.createElement("video");
      m.muted = true;
      m.loop = true;
      m.playsInline = true;
      m.poster = src.poster;
      m.src = src.currentSrc || src.querySelector("source").src;
      m.setAttribute("aria-label", src.getAttribute("aria-label") || "");
      const t = src.currentTime; // carry on from where the clip on the page is
      if (t) m.addEventListener("loadedmetadata", () => { m.currentTime = t; }, { once: true });
      if (reduce.matches) m.controls = true; else m.autoplay = true;
    } else {
      m = new Image();
      m.alt = src.alt;
      m.src = src.currentSrc || src.src; // already on screen, so it shows straight away
      const big = el.getAttribute("href");
      if (big && new URL(big, location.href).href !== m.src) { // then the full-size photo once it's ready
        const hi = new Image();
        hi.src = big;
        hi.decode().then(() => { if (m.isConnected) m.src = hi.src; }, () => {});
      }
    }
    m.className = "lightbox-media";
    m.draggable = false;
    return m;
  }

  // Hide the original while it's "lifted out", so the page shows a gap where it was
  function lift(el) {
    if (lifted) lifted.style.visibility = "";
    lifted = el;
    el.style.visibility = "hidden";
  }

  function show(el, how) {
    const old = media;
    const m = (media = makeMedia(el));
    const r = frame(ratioOf(el));
    place(m, r);
    const from = how === "zoom" ? overThumb(el, r) : null;
    haze.after(m);
    lift(el);
    count.textContent = `${at + 1} / ${list.length}`;
    if (reduce.matches) { old?.remove(); return; }
    if (how === "zoom") {
      m.animate(from ? [from, OPEN] : [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }],
        { duration: from ? 480 : 300, easing: EASE });
      haze.animate({ opacity: [0, 1] }, { duration: 360, easing: "ease-out" });
      ui.forEach((u) => u.animate({ opacity: [0, 1] }, { duration: 300, delay: 160, easing: "ease-out", fill: "backwards" }));
    } else {
      const d = how === "next" ? 1 : -1;
      m.animate({ opacity: [0, 1], transform: [`translateX(${d * 80}px)`, "none"] }, { duration: 420, easing: EASE });
      old?.animate({ opacity: [1, 0], transform: ["none", `translateX(${-d * 80}px)`] }, { duration: 240, easing: "ease-in", fill: "forwards" })
        .finished.then(() => old.remove(), () => old.remove());
    }
  }

  function open(el) {
    if (dlg.open) return;
    const g = groupOf(el);
    list = [...document.querySelectorAll(ZOOM)].filter((x) => groupOf(x) === g);
    at = Math.max(0, list.indexOf(el));
    dlg.classList.toggle("single", list.length < 2);
    dlg.showModal();
    show(el, "zoom");
  }

  function step(d) {
    if (list.length < 2 || closing || !dlg.open) return;
    at = (at + d + list.length) % list.length;
    show(list[at], d > 0 ? "next" : "prev");
  }

  function close() {
    if (!dlg.open || closing) return;
    closing = true;
    const m = media;
    if (reduce.matches || !m) { shut(); return; }
    m.getAnimations().forEach((a) => { try { a.commitStyles(); } catch {} a.cancel(); }); // carry on from where it is
    const r = { left: px(m.style.left), top: px(m.style.top), width: px(m.style.width), height: px(m.style.height) };
    const to = overThumb(list[at], r);
    const start = { transform: m.style.transform || OPEN.transform, clipPath: m.style.clipPath || OPEN.clipPath, opacity: m.style.opacity || 1 };
    const end = to ? { ...to, opacity: 1 } : { transform: "translate(0px, 0px) scale(.94)", clipPath: OPEN.clipPath, opacity: 0 };
    const hazeFrom = getComputedStyle(haze).opacity;
    haze.getAnimations().forEach((a) => a.cancel());
    const anims = [
      m.animate([start, end], { duration: to ? 380 : 220, easing: to ? "cubic-bezier(.32, 0, .18, 1)" : "ease-in", fill: "forwards" }),
      haze.animate({ opacity: [hazeFrom, 0] }, { duration: to ? 340 : 220, easing: "ease-in", fill: "forwards" }),
      ...ui.map((u) => u.animate({ opacity: [getComputedStyle(u).opacity, 0] }, { duration: 160, fill: "forwards" })),
    ];
    Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(shut);
  }

  // Tidy up straight away (the dialog's own close event comes a moment later, maybe after it's been opened again)
  function tidy() {
    if (dlg.open) return;
    dlg.querySelectorAll(".lightbox-media").forEach((x) => x.remove());
    [haze, ...ui].forEach((x) => { x.getAnimations().forEach((a) => a.cancel()); x.style.opacity = ""; });
    if (lifted) lifted.style.visibility = "";
    lifted = media = null;
    closing = false;
  }
  function shut() {
    dlg.close();
    tidy();
  }
  dlg.addEventListener("close", tidy); // also covers a second Esc, which closes it without asking
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Esc: animate it back too

  dlg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b?.classList.contains("lightbox-prev")) step(-1);
    else if (b?.classList.contains("lightbox-next")) step(1);
    else if (b || e.target === haze || (e.target === media && !media.controls)) close();
  });
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  });

  // Touch: drag it down to put it back (it follows your finger), swipe sideways for the next one
  let t0 = null, dragging = false;
  dlg.addEventListener("touchstart", (e) => {
    t0 = e.touches.length === 1 && !closing ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    dragging = false;
  }, { passive: true });
  dlg.addEventListener("touchmove", (e) => {
    if (!t0 || !media || reduce.matches) return;
    const dx = e.touches[0].clientX - t0.x, dy = e.touches[0].clientY - t0.y;
    if (!dragging && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) dragging = true;
    if (!dragging) return;
    media.style.transform = `translate(0px, ${dy}px) scale(${1 - Math.min(Math.abs(dy), 400) / 1600})`;
    haze.style.opacity = String(1 - Math.min(Math.abs(dy), 300) / 450);
  }, { passive: true });
  dlg.addEventListener("touchend", (e) => {
    if (!t0) return;
    const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
    t0 = null;
    if (dragging && media) {
      if (Math.abs(dy) > 90) { close(); return; }
      const from = media.style.transform, fade = haze.style.opacity; // not far enough: spring back
      media.style.transform = haze.style.opacity = "";
      media.animate({ transform: [from, OPEN.transform] }, { duration: 280, easing: EASE });
      haze.animate({ opacity: [fade, 1] }, { duration: 280, easing: "ease-out" });
    } else if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });

  addEventListener("resize", () => { if (dlg.open && media && !closing) place(media, frame(ratioOf(list[at]))); });

  // Every photo and clip it covers, wherever it is on the page (one listener, so rows built later work too)
  document.querySelectorAll(ZOOM).forEach((el) => {
    el.classList.add("zoomable");
    if (el.tagName === "A") return;
    const m = mediaOf(el);
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", "Show full screen: " + ((m && (m.getAttribute("aria-label") || m.alt)) || "picture"));
  });
  document.addEventListener("click", (e) => {
    const el = e.target.closest?.(ZOOM);
    if (!el || dlg.contains(el) || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // ctrl-click still opens a new tab
    e.preventDefault();
    open(el);
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(ZOOM) && e.target.tagName !== "A") {
      e.preventDefault();
      open(e.target);
    }
  });
}

renderChrome();
renderCrumbs();
renderServiceCards();
renderBundles();
renderMenu();
renderCars();
buildChecker();
buildQuotePage();
renderClosing();
fillServiceFacts();
fillDeals();
liteYouTube();
updateQuoteLinks();
revealOnScroll();
smoothFaq();
zoomGallery();
