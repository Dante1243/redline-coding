// Where enquiries are emailed. FormSubmit.co forwards form posts to the business Gmail; this is its alias, so the address isn't in the code.
const ENQUIRY_EMAIL = "5032f7264e4468c244df70bc8821d656";
// Shown to customers: footer, quote page, thank-you page and emails
const CONTACT_EMAIL = "redlinecodingperth@gmail.com";
const INSTAGRAM = "https://www.instagram.com/redlinecodingperth/";
const contactLinks = () => `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> or message <a href="${INSTAGRAM}" target="_blank" rel="noopener">@redlinecodingperth</a> on Instagram`;

const UNSURE = "__unsure";
const OTHER = "__other";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const thisYear = new Date().getFullYear();
const pageService = document.body.dataset.service || "";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (n) => `$${n}`;
const sum = (arr) => arr.reduce((a, b) => a + b, 0);
const track = (name, data) => { if (typeof gtag === "function") gtag("event", name, data); }; // Google Analytics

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

// tools/prerender.ps1 opens each page with this hash to save its static copy, so skip anything that marks up the page afterwards
const PRERENDER = location.hash === "#prerender";

// Fill a part of the page. The page ships with a saved copy of it; if that's already right, leave it alone
// so photos don't reload and nothing flickers.
function setHtml(el, html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  if (t.innerHTML !== el.innerHTML) el.innerHTML = html;
}

// A photo: sharp AVIF versions in a few sizes (the browser picks one), with the JPEG for old browsers.
// sizes: how wide it shows on the page. PHOTOS is in photos.js, made by tools/photos.py; if that file didn't load, use the JPEGs.
const SIZES = typeof PHOTOS === "undefined" ? {} : PHOTOS;
function photo(name, alt, sizes) {
  const [w, h, widths] = SIZES[name] || [0, 0, []];
  const img = `<img src="media/${name}.jpg"${w ? ` width="${w}" height="${h}"` : ""} alt="${esc(alt)}" loading="lazy" decoding="async">`;
  if (!widths.length) return img;
  return `<picture><source type="image/avif" srcset="${widths.map((x) => `media/${name}-${x}.avif ${x}w`).join(", ")}" sizes="${sizes}">${img}</picture>`;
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

// Itemised quote for { services: [slug], features: [id], other: bool, where: "mobile" | "drop" | "" (not decided) }
function buildQuote({ services = [], features = [], other = false, where = "" }) {
  const lines = [], discounts = [];
  const addOnDiscount = (item) => {
    if (item.addOn && services.includes(item.addOn.with))
      discounts.push({ name: `${item.name} with ${SERVICES[item.addOn.with].name}`, amount: item.price - item.addOn.price });
  };
  for (const slug of services) {
    const s = SERVICES[slug];
    if (!s || s.menu || s.custom) continue;
    lines.push({ name: s.name, price: s.price });
    addOnDiscount(s);
  }
  for (const f of FEATURES.filter((f) => features.includes(f.id))) {
    lines.push({ name: f.name, price: f.price });
    addOnDiscount(f);
  }
  const m = menuQuote(features);
  if (m.saved) discounts.push({ name: m.deal, amount: m.saved });
  if (other) lines.push({ name: "Custom coding", price: null });

  const full = sum(lines.map((l) => l.price || 0));
  const saved = sum(discounts.map((d) => d.amount));
  const items = full - saved;
  // A small mobile job is topped up to the minimum. With "Custom coding" ticked the real total isn't known yet.
  const topUp = where === "mobile" && lines.length && !other ? Math.max(0, MOBILE_MIN - items) : 0;
  return {
    lines, discounts, full, saved, items, topUp, where, total: items + topUp, count: lines.length, other,
    apps: services.includes("idrive-apps"), appsOnly: services.includes("idrive-apps") && lines.length === 1,
    noPrice: other && lines.length === 1, // only "Custom coding": nothing to add up yet
  };
}

const totalText = (q) => (q.noPrice ? "To be quoted" : `${money(q.total)} AUD${q.other ? " + custom coding to quote" : ""}`);

// What they pay if the car turns out not to take it
const payNote = (q) => {
  const [cant, wont] = q.appsOnly ? ["the apps can't be installed on your car", "the apps won't install"] : ["your car can't be coded", "the car won't code"];
  if (q.where === "drop") return `If ${cant}, you pay nothing.`;
  const vin = `If your VIN shows ${cant}, you pay nothing.`; // we'd never make the trip
  if (q.where === "mobile") return `${vin} The ${money(MOBILE_MIN)} trip is only charged if we come out and ${wont} on the day.`;
  return `${vin} If ${wont} on the day, drop-off costs nothing and a mobile visit is ${money(MOBILE_MIN)}.`;
};

// Said when the minimum could change the price: a small job, or one we haven't priced yet
const minNote = (q) => {
  if (q.topUp) return `Drop the car off instead and it's ${money(q.items)}.`;
  if (q.where === "drop" || (q.items >= MOBILE_MIN && !q.noPrice)) return "";
  return `Mobile visits are ${money(MOBILE_MIN)} minimum.`;
};

// ---- what the customer has picked so far ----
// Kept until the tab closes, so it follows them from page to page and shows as a count on "Get a quote"
function getPicks() {
  const p = load("rc-picks") || {};
  return {
    services: (p.services || []).filter((s) => SERVICES[s] && !SERVICES[s].menu && !SERVICES[s].custom),
    features: (p.features || []).filter((id) => FEATURES.some((f) => f.id === id)),
    other: !!p.other,
  };
}
function savePicks(p) {
  store("rc-picks", p);
  showPickCount();
}
function showPickCount() {
  const p = getPicks(), n = p.services.length + p.features.length + (p.other ? 1 : 0);
  document.querySelectorAll(".nav-links a[data-quote]").forEach((a) => {
    a.querySelector(".nav-count")?.remove();
    if (n) a.insertAdjacentHTML("beforeend", `<span class="nav-count" aria-label="(${n} picked)">${n}</span>`);
  });
}

// Which site or app this visit came from (or the utm_source tag on the link), so the quote email can say
function rememberSource() {
  if (load("rc-source")) return;
  let from = new URLSearchParams(location.search).get("utm_source") || "";
  try { from = from || new URL(document.referrer).hostname.replace(/^www\./, ""); } catch { /* opened directly */ }
  if (from !== location.hostname) store("rc-source", from.slice(0, 60) || "Opened directly");
}

// ---- links to the quote page ----
let menuPicked = []; // features ticked on the Coding Menu page

function quoteHref(slug = pageService) {
  const s = SERVICES[slug];
  if (s && s.menu) return menuPicked.length ? `enquire.html?f=${menuPicked.join(",")}` : "enquire.html";
  if (s && s.custom) return "enquire.html?other=1";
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
        <span>${esc(s.name)}<small>${s.custom ? "Quoted from your VIN" : `${s.fixed ? "" : "From "}${money(s.price)} · ${esc(s.time)}`}</small></span>
      </a>`).join("");
    setHtml(nav, `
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
            <a class="btn btn-primary btn-sm" href="${quoteHref()}" data-quote>Get a quote</a>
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
              <a href="${quoteHref()}" data-quote>Get a quote</a>
            </div>
          </div>
        </div>
      </nav>`);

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
    setHtml(foot, `
      <footer class="footer">
        <div class="mstripe" aria-hidden="true"></div>
        <div class="wrap">
          <div class="foot-grid">
            <div class="foot-about">
              <p class="foot-brand">REDLINE <b>CODING</b></p>
              <p>Independent BMW coding in Perth. We switch on factory features already in your car's software. Mobile across Perth, or drop-off.</p>
              <a class="btn btn-primary btn-sm" href="${quoteHref()}" data-quote>Get a quote</a>
              <p class="foot-contact">Email ${contactLinks()}.</p>
              <div class="foot-social">
                <a href="${INSTAGRAM}" target="_blank" rel="noopener" aria-label="Redline Coding on Instagram" title="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg></a>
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
              <a href="${quoteHref()}" data-quote>Get a quote</a>
              <a href="privacy.html">Privacy</a>
              <a href="terms.html">Terms</a>
            </div>
          </div>
          <p class="disclaimer">Redline Coding is an independent business. It is not affiliated with, authorised by, sponsored by or endorsed by BMW AG, BMW M GmbH, Bayerische Motoren Werke AG, Toyota Motor Corporation, or any of their subsidiaries or dealers. BMW, M, iDrive, Supra and all related model names are trademarks of their respective owners and are used on this site only to identify compatible vehicles.</p>
          <p class="copy">© ${thisYear} Redline Coding · ABN 55 424 847 928 · Perth, WA</p>
        </div>
      </footer>`);
  }
}

// "Home / Remote Engine Start" above the hero on inner pages
function renderCrumbs() {
  const root = $("crumbs");
  if (!root) return;
  const pages = { quote: "Get a quote", privacy: "Privacy", terms: "Terms", cars: "Cars we code" };
  const here = SERVICES[pageService]?.name || pages[document.body.dataset.page];
  setHtml(root, `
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
    </ul>` : s.does ? `
    <ul class="svc-feats">${s.does.map((d) => `<li><span>${esc(d)}</span></li>`).join("")}</ul>` : "";
  return `
    <a class="svc-card" href="${s.page}">
      ${s.img
        ? `<div class="svc-cover">${photo(s.img, "", "(max-width: 760px) 100vw, 430px")}</div>`
        : `<div class="f-icon" aria-hidden="true">${ICONS[s.icon] || ""}</div>`}
      <div class="svc-body">
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.short)}</p>
        ${feats}
        <p class="svc-meta">${s.custom ? "<span><b>Quoted from your VIN</b></span>" : `<span>${s.fixed ? "" : "From "}<b>${money(s.price)}</b></span><span>${esc(s.time)}</span>`}</p>
        ${s.addOn ? `<p class="svc-deal">Only ${esc(addOnText(s))}</p>` : ""}
        ${s.menu ? `<p class="svc-deal">Features priced ${dealRange()}: ${dealsText()}</p>` : ""}
        <span class="svc-more">${s.menu ? "See the full menu" : s.custom ? "See what we can do" : "Details and eligibility"} <span aria-hidden="true">→</span></span>
      </div>
    </a>`;
}

function ctaCard(note = "We confirm the price from your VIN before you book.") {
  return `
    <div class="cta-card">
      <div>
        <h2>Get a free quote</h2>
        <p>${esc(note)}</p>
      </div>
      <a class="btn btn-primary" href="${quoteHref()}" data-quote>Get a quote</a>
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
  setHtml(root, Object.values(SERVICES).map(svcCard).join(""));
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

  setHtml(root, offers.map(({ item, q, href }) => {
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
  }).join(""));
}

// ---- compact item rows (Coding Menu page and quote page) ----
const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
let rowCount = 0;

// anchor: the row can be linked to (coding-menu.html#start-stop opens it).
// more: [address, text] of an extra link under the description.
function itemRow({ kind, id, name, price, sub, desc, note, link, more, checked, img, icon, closeUp, anchor }) {
  const did = `item-desc-${++rowCount}`;
  const photos = [].concat(img || []);
  const thumb = photos.length
    ? `<img class="item-thumb" src="media/${photos[0]}-sm.jpg" alt="" loading="lazy">`
    : icon ? `<span class="item-thumb item-icon" aria-hidden="true">${ICONS[icon] || ""}</span>` : "";
  const shots = photos.length
    ? `<div class="item-shots${closeUp ? " item-shots-sm" : ""}">${photos.map((p) => photo(p, `${name} on a BMW`, photos.length > 1 ? "(max-width: 560px) 100vw, 450px" : "(max-width: 560px) 100vw, 860px")).join("")}</div>`
    : "";
  return `
    <div class="item"${anchor ? ` id="${esc(id)}"` : ""}>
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
          ${more ? `<p><a href="${more[0]}">${esc(more[1])} →</a></p>` : ""}
        </div>
      </div>` : ""}
    </div>`;
}

const MAX_OPEN_ROWS = 2; // opening another row closes the one opened longest ago

// Row details slide open and closed (CSS, driven by aria-expanded on the arrow button)
function wireRows(root) {
  const open = []; // expanded arrow buttons, oldest first
  const setOpen = (btn, on) => {
    btn.setAttribute("aria-expanded", String(on));
    if (on) btn.closest(".item").classList.add("seen"); // its photos only download from now on (styles.css)
  };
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
    if (!btn) return;
    btn.closest(".item").classList.add("seen");
    $(btn.getAttribute("aria-controls")).querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = "eager"; });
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
  // only the 3 and 4 Series can have every one of them
  return n < DEAL_FEATURES.length ? ` · All ${DEAL_FEATURES.length} for ${money(MENU_DEALS.all)} on the 3 and 4 Series` : "";
}

function dealsText() {
  return [...MENU_DEALS.packs.map((p) => `Any ${p.count} for ${money(p.price)}`), `All ${DEAL_FEATURES.length} for ${money(MENU_DEALS.all)}`].join(" · ");
}

// The deals only cover the features in this price range
const dealRange = () => {
  const p = DEAL_FEATURES.map((f) => f.price);
  return `${money(Math.min(...p))} to ${money(Math.max(...p))}`;
};

// Small line under a feature's name: which models it's for, what it needs, and any add-on price
function featureSub(f) {
  return [f.only, needsText(f), f.addOn ? `Only ${addOnText(f)}` : ""].filter(Boolean).join(" · ");
}

// ---- Coding Menu page ----
function menuSummary(ids) {
  if (!ids.length) return `<b>${dealsText()}</b>`;
  const m = menuQuote(ids);
  return `${m.count} selected · Total <b class="total-num">${money(m.total)}</b>` +
    (m.saved ? ` <span class="save-pill">Save ${money(m.saved)}</span>` : "") + nextDealHint(m.dealCount) +
    (m.total < MOBILE_MIN && !getPicks().services.length ? ` · Mobile visits are ${money(MOBILE_MIN)} minimum` : "");
}

function renderMenu() {
  const root = $("menu");
  if (!root) return;
  const groups = [...new Set(FEATURES.map((f) => f.group))];
  setHtml(root, groups.map((g) => `
    <h3 class="item-group">${esc(g)}</h3>
    <div class="items">
      ${FEATURES.filter((f) => f.group === g)
        .map((f) => itemRow({ kind: "feature", id: f.id, name: f.name, price: money(f.price), sub: featureSub(f), desc: f.desc, note: f.note, more: f.more, img: f.img, icon: f.icon, closeUp: f.closeUp, anchor: true }))
        .join("")}
    </div>`).join("") + `
    <div class="total-bar">
      <p id="menuSummary">${menuSummary([])}</p>
      <a class="btn btn-primary btn-sm" href="enquire.html" data-quote>Get a quote</a>
    </div>`);
  wireRows(root);

  const update = () => {
    menuPicked = picked(root, "feature");
    updateQuoteLinks();
    $("menuSummary").innerHTML = menuSummary(menuPicked);
  };
  // The browser can bring back old ticks after "Back", so always start from what's saved
  const restore = () => {
    const saved = getPicks().features;
    root.querySelectorAll('input[data-kind="feature"]').forEach((i) => { i.checked = saved.includes(i.value); });
    update();
  };
  root.addEventListener("change", () => {
    update();
    savePicks({ ...getPicks(), features: menuPicked });
  });
  addEventListener("pageshow", (e) => { if (e.persisted || load("rc-picks")) restore(); });
  restore();
}

// coding-menu.html#start-stop scrolls to that feature and opens it
function openLinkedRow() {
  const id = location.hash.slice(1);
  const row = $("menu") && FEATURES.some((f) => f.id === id) && $(id);
  if (!row) return;
  const btn = row.querySelector(".item-more");
  if (btn.getAttribute("aria-expanded") !== "true") btn.click();
  row.scrollIntoView({ block: "start", behavior: "instant" });
  row.classList.remove("item-flash");
  void row.offsetWidth; // so the highlight plays again if the same link is used twice
  row.classList.add("item-flash");
}

// ---- cluster styles: drag the line between the standard dash and a coded one ----
function compareStyles() {
  const box = $("compare");
  if (!box) return;
  const range = box.querySelector("input"), tag = box.querySelector(".compare-tag-new");
  const buttons = [...document.querySelectorAll("[data-style]")];
  const move = (x) => box.style.setProperty("--x", `${Math.min(100, Math.max(0, x))}%`);
  range.addEventListener("input", () => move(+range.value)); // keyboard and screen readers
  const follow = (e) => {
    const r = box.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 100;
    range.value = x;
    move(x);
  };
  // On a phone the line waits for a sideways drag or a tap, so scrolling past doesn't move it
  box.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    box.setPointerCapture(e.pointerId);
    if (e.pointerType === "mouse") follow(e);
  });
  box.addEventListener("pointermove", (e) => { if (box.hasPointerCapture(e.pointerId)) follow(e); });
  box.addEventListener("click", (e) => { if (e.detail) follow(e); });
  const pick = (btn) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    box.querySelectorAll("[data-shot]").forEach((s) => s.classList.toggle("on", s.dataset.shot === btn.dataset.style));
    tag.textContent = btn.textContent;
  };
  buttons.forEach((b) => b.addEventListener("click", () => pick(b)));

  // "Add to my quote" ticks the same box as the menu row
  const add = $("addCluster"), tick = document.querySelector('#menu input[value="cluster"]');
  const label = () => { add.textContent = tick.checked ? "Added to your quote ✓" : `Add cluster style, ${money(FEATURES.find((f) => f.id === "cluster").price)}`; };
  add.addEventListener("click", () => tick.click());
  $("menu").addEventListener("change", label);
  addEventListener("pageshow", label);
  label();
}

// ---- eligibility rules, shared by the checkers ----
// ans: the answers so far, { month, year, engine, trans, cluster, dap, acc, sli, heated }, "" when not answered
// cluster: "yes" = digital dash beside a separate centre screen, "curved" = the long curved screen, "no" = dials with needles

// The car's build date against a "2020-07" month: -1 before it, 0 in it, 1 after it, null when we can't tell
function builtVs(ans, ym) {
  const y = +ans.year, m = +ans.month, [ry, rm] = ym.split("-").map(Number);
  return !y ? null : y !== ry ? Math.sign(y - ry) : m ? Math.sign(m - rm) : null;
}

// Built in that month or later? No when we can't tell.
const builtSince = (ans, ym) => [0, 1].includes(builtVs(ans, ym));

// Leaves out versions that weren't being built at the car's build date (vehicles.js `first` and `last`)
const builtThen = (cars, ans) => cars.filter((c) => !(c.first && builtVs(ans, c.first) === -1) && !(c.last && builtVs(ans, c.last) === 1));
const isPre = (c) => c.code.includes("pre-LCI"), isFacelift = (c) => c.code.includes("LCI") && !isPre(c);

// "5 Series", or "M3" for the Coding Menu's list of M models
const modelOf = (c, modelName) => (modelName === "M models" ? c.label.split(" (")[0].replace(/ (pre-)?facelift/, "") : modelName);
// "facelift 5 Series", "G20 3 Series"
const versionOf = (c, modelName) => `${isPre(c) ? "pre-facelift" : isFacelift(c) ? "facelift" : c.code} ${modelOf(c, modelName)}`;
// "3 Series cars", "X5s"
const pluralOf = (name) => (/Series$/.test(name) ? `${name} cars` : `${name}s`);
const isLate = (ans) => builtSince(ans, BMW_CUTOFF); // BMW has locked some cars since then
const LATE = "BMW has locked the coding on some cars built since March 2021. We'll check yours from your VIN.";
const CURVED = "The long curved screen means iDrive 8 or newer. BMW locked the coding on those cars, so yours can't be coded.";
const MENU_ROWS = new Set(Object.values(MENU_VEHICLES).flatMap((models) => Object.values(models).flat()));

// "2020-07" as "July 2020"
function monthName(ym) {
  const [y, m] = ym.split("-");
  return new Date(y, m - 1).toLocaleDateString("en-AU", { month: "long", year: "numeric" });
}

// Does it have the long curved screen, going by its build date? true, false, or null when it could be either
function hasCurved(c, ans) {
  const screen = CURVED_SCREEN[c.code];
  if (!screen || builtVs(ans, screen.from) === -1) return false;
  return builtSince(ans, screen.all) || null;
}

// Which iDrive a car has (vehicles.js `idrive7`): 6 or 7, or what's needed to tell: "date", "dash" or "vin"
function iDriveOf(c, ans) {
  if (!c.idrive7) return 7;
  const from = (rule) => {
    if (typeof rule === "boolean") return rule ? 7 : 6;
    if (rule.some6) {
      const [a, b] = rule.some6.map((ym) => builtVs(ans, ym));
      return a === -1 || b === 1 ? 7 : +ans.year && a !== null && b !== null ? "vin" : "date";
    }
    const start = builtVs(ans, rule[0]), sure = rule[1] ? builtVs(ans, rule[1]) : -1;
    if (start === -1) return 6;
    if (sure !== null && sure >= 0) return 7;
    return +ans.year && (!rule[1] || (start !== null && sure !== null)) ? "vin" : "date";
  };
  const digital = from(c.idrive7.digital), dials = from(c.idrive7.dials);
  if (ans.cluster === "yes") return digital;
  if (ans.cluster === "no") return dials;
  return digital === dials ? digital : "dash";
}

// Why, in a sentence. "" when it only needs the build date, which is asked for anyway.
function iDriveWhy(c, modelName, ans) {
  const { digital, dials } = c.idrive7, state = iDriveOf(c, ans);
  const withDash = (cluster) => iDriveOf(c, { ...ans, cluster });
  const cars = pluralOf((isPre(c) ? "Pre-facelift " : "") + modelOf(c, modelName));
  if (state === 6) {
    if (withDash("") === 6) return digital ? `${cars} built before ${monthName(digital[0])} have iDrive 6.` : `${cars} have iDrive 6.`;
    return `${cars} with needles on the dash have iDrive 6${dials ? ` if they were built before ${monthName(dials[0])}` : ""}.`;
  }
  if (state === "dash") {
    if (withDash("yes") !== 7) return "This car has iDrive 6 if the dash has needles. If it's fully digital, it could have iDrive 7.";
    return withDash("no") === 6 ? "This car has iDrive 7 if the dash is fully digital, and iDrive 6 if it has needles."
      : "This car has iDrive 7 if the dash is fully digital. If it has needles, it could have iDrive 6.";
  }
  if (!+ans.year) return "";
  const rule = ans.cluster === "no" ? dials : digital, [start, sure] = rule.some6 ? [] : rule;
  const which = String(digital) === String(dials) || !["yes", "no"].includes(ans.cluster) ? cars : `${cars} with ${ans.cluster === "no" ? "needles on the dash" : "a digital dash"}`;
  if (!sure) return `Some ${which} have iDrive 7 and some have iDrive 6. Your VIN shows which one yours has.`;
  return `${which} changed from iDrive 6 to iDrive 7 around ${monthName(start)}${state === "date" ? ", so we need the build month." : ". Your VIN shows which one yours has."}`;
}

// For the "Cars we code" page: when this model has iDrive 6
function iDriveNote({ digital, dials }) {
  if (!digital) return "These have iDrive 6.";
  if (digital === true || digital.some6) return `Cars with needles on the dash built before ${monthName(dials[0])} have iDrive 6.${dials[1] ? "" : " Some later ones do too."}`;
  return `Cars built before ${monthName(digital[0])} have iDrive 6.${String(digital) === String(dials) ? ""
    : dials ? ` So do cars with needles on the dash built before ${monthName(dials[0])}.` : " So do later ones with needles on the dash."}`;
}

const canCode = (c, modelName, ans) => { const r = carReasons([c], modelName, ans); return !r.no.length && !r.mismatch; };
// Can only connecting to the car settle it? (vehicles.js `onCar`)
const onlyOnCar = (c, ans) => !!c.onCar && builtVs(ans, c.onCar) !== 1;

// Can these versions of a model be coded? "no" beats "check" beats nothing (yes). info: worth knowing either way.
// versions: every version of the model. mismatch: set when the car they picked wasn't being built at their build date.
// some: iDrive 6 or an X1 or X2, so only part of the Coding Menu. needMonth, needDash: the answer that would settle it.
function carReasons(candidates, modelName, ans, versions = candidates) {
  const no = [], check = [], info = [];
  const menu = MENU_ROWS.has(candidates[0]); // a Coding Menu car, otherwise remote start
  const possible = builtThen(candidates, ans);
  let live = candidates.filter((c) => c.status !== "excluded");
  if (!possible.length) {
    const when = +ans.month ? `${new Date(2000, ans.month - 1).toLocaleDateString("en-AU", { month: "long" })} ${ans.year}` : ans.year;
    const picked = candidates.length === 1 && versions.length > 1; // they chose the version, it wasn't filled in for them
    const name = picked || modelName !== "M models" ? modelOf(candidates[0], modelName) : "M car";
    const cant = menu ? "can't be coded" : "can't have remote start";
    const lines = [`The ${picked ? versionOf(candidates[0], modelName) : name} wasn't being built in ${when}.`];
    // A 5 Series, 7 Series, M5 or Supra could be another version in the list. Elsewhere the others are different bodies, like a coupe and a convertible.
    const others = versions.filter((c) => modelOf(c, modelName) === modelOf(candidates[0], modelName));
    const fits = others.some(isFacelift) || modelName === "Supra" ? builtThen(others, ans) : [];
    const other = fits.find((c) => canCode(c, modelName, { ...ans, cluster: "" })), ok = !!other;
    if (ok) lines.push(`If the date is right, pick the ${fits.some(isFacelift) && fits.some(isPre) ? `facelift or pre-facelift ${name}` : versionOf(other, modelName)} above.`);
    else if (isLate(ans) && fits.length) lines.push(`If the date is right, yours is a newer ${name}. BMW locked the coding on those, so it ${cant}.`);
    else if (isLate(ans) || candidates.every((c) => c.firstGen)) lines.push("Check the model and the build date.");
    else if (fits.length) lines.push(`If the date is right, yours is the ${versionOf(fits[0], modelName)}, which ${cant}.`);
    else if (picked) lines.push(`If the date is right, yours is an older ${name}, which ${cant}.`);
    else return { no: [`${/^[8MX]/.test(name) ? "An" : "A"} ${name} built in ${when} is an older model.`], check, info, live: [] };
    return { no, check, info, live: [], mismatch: { lines, ok } };
  }
  if (live.length === 0) {
    no.push(candidates[0].note || "This model isn't supported.");
    return { no, check, info, live };
  }
  live = possible.filter((c) => c.status !== "excluded");
  if (live.length === 0) {
    no.push(possible[0].note);
    return { no, check, info, live };
  }
  // The long curved screen is iDrive 8 or newer, which BMW locked
  const flat = ans.cluster === "yes" || ans.cluster === "no";
  const codable = candidates.filter((c) => c.status !== "excluded"); // whatever the build date
  const name = codable.length === 1 ? modelOf(codable[0], modelName) : modelName;
  const plural = name === "M models" ? name : pluralOf((codable.every(isPre) ? "Pre-facelift " : "") + name);
  const curved = live.map((c) => hasCurved(c, ans));
  const months = (key, cars = live) => cars.map((c) => CURVED_SCREEN[c.code]?.[key]).filter(Boolean).sort().map(monthName);
  const dashMismatch = (...lines) => ({ no, check, info, live: [], mismatch: { title: "Build date and dash don't match", ok: true, lines } });
  if (ans.cluster === "curved") {
    if (curved.some((x) => x !== false)) return { no: [CURVED], check, info, live };
    const [from] = months("from", codable);
    if (!from) return dashMismatch(`${plural} never had the long curved screen.`, "Check the model and the dash.");
    // the 4 Series Gran Coupe had it before the coupe and convertible, so say which one this is about
    const who = candidates.length === 1 && modelName === "4 Series" ? `The ${versionOf(live[0], modelName)}` : plural;
    return dashMismatch(`${who} didn't have the long curved screen until ${from}.`, "Check the build date and the dash.");
  }
  if (curved.every((x) => x === true)) {
    if (flat) return dashMismatch(`All ${plural} built from ${months("all").at(-1)} have the long curved screen.`, "Check the build date and the dash.");
    return { no: [`${plural} built from ${months("all").at(-1)} have the long curved screen (iDrive 8 or newer). BMW locked the coding on those, so yours can't be coded.`], check, info, live };
  }
  live = live.filter((c, i) => curved[i] !== true);
  const dashTells = !!+ans.year && !flat && curved.includes(null);
  // Built in the year of the facelift, but we don't have the month
  let needMonth = live.some((c) => [isFacelift(c) && c.first, isPre(c) && c.last].some((ym) => ym && ym.startsWith(ans.year) && ans.year && builtVs(ans, ym) === null));
  if (needMonth) check.push(`The facelift arrived during ${ans.year}, so we need the build month to know which version you have.`);
  const mixed = live.length < possible.length || (candidates.length > 1 && candidates.some((c) => c.overlap) && !isLate(ans));
  if (mixed) check.push(`We can code some ${modelName === "M models" ? "M models" : modelName + " versions"} but not others. Your VIN shows which one you have.`);

  const drives = live.map((c) => iDriveOf(c, ans)), all = (d) => drives.every((x) => x === d);
  const whys = [...new Set(live.map((c, i) => (drives[i] === 7 ? "" : iDriveWhy(c, modelName, ans))))];
  const needDash = all("dash") || dashTells;
  if (all(6)) {
    const why = whys.length === 1 ? whys[0] : "This car has iDrive 6.";
    if (menu) check.push(`${why} We'll confirm the ticked features from your VIN.`);
    else no.push(`${why} Remote start needs iDrive 7.`);
  } else if (!all(7) && ans.year) {
    const why = whys.length === 1 ? whys[0] : mixed || needMonth ? "" : "This car could have iDrive 6 or iDrive 7. Your VIN shows which.";
    if (why) check.push(`${why} ${menu ? "iDrive 6 cars can only have some of the features." : "Remote start needs iDrive 7."}`);
    if (+ans.year && all("date")) needMonth = true;
  }
  const { note, onCar, status } = live[0]; // only worth saying when it's about every version this could be
  if (!no.length && note && live.every((c) => c.note === note) && (!onCar || onlyOnCar(live[0], ans))) (status === "conditional" ? check : info).push(note);

  if (live.some((c) => c.cutoff)) {
    if (!+ans.year) {
      // a pre-facelift car is always old enough, so the date only matters if it decides the iDrive
      if (!live.every((c) => isPre(c)) || !(all(6) || all(7)))
        check.push(`We need the build date. ${menu || all(7) ? "Cars built before March 2021 qualify, and later ones need a VIN check. " : ""}It's on the sticker in the driver's door jamb.`);
    } else if (builtVs(ans, BMW_CUTOFF) === null) {
      check.push("Cars built from March 2021 need a VIN check, so we need the build month.");
      needMonth = true;
    } else if (dashTells) {
      check.push(`Some ${plural} built from ${months("from")[0]} have the long curved screen (iDrive 8), and BMW locked the coding on those. If yours has two separate screens, we'll check it from your VIN.`);
    } else if (isLate(ans)) {
      check.push(LATE);
    }
  }
  // several versions can share a reason: say it once
  return { no: [...new Set(no)], check: [...new Set(check)], info: [...new Set(info)], live, needMonth, needDash,
    some: menu && live.every((c, i) => drives[i] === 6 || c.some) };
}

// Which Coding Menu features a car can have, given the versions it could be and its equipment answers
function featureFit(cars, ans) {
  const drives = cars.map((c) => iDriveOf(c, ans));
  return FEATURES.map((f) => {
    // a model limit only rules the feature out when it applies to every version this could be
    const found = cars.map((c) => carLimit(f, c.code));
    const limits = found.map((l) => (l && l.state ? l : null));
    const needs = [...new Set([...f.needs, ...found.flatMap((l) => (l && l.needs) || [])])];
    const hit = limits.find(Boolean);
    if (hit && limits.every((l) => l && l.state === "no")) return { f, state: "no", why: hit.why };
    const needs7 = cars.map((c, i) => drives[i] !== 7 && f.idrive6 !== true && !f.idrive6?.includes(c.code)); // iDrive 6, or could be
    if (needs7.every((n, i) => n && drives[i] === 6)) return { f, state: "no", why: "Needs iDrive 7" };
    const missing = needs.filter((k) => ans[k] === "no");
    const unknown = needs.filter((k) => ans[k] !== "yes" && ans[k] !== "no");
    const label = (keys) => keys.map((k) => REQUIREMENTS[k].label).join(" + ");
    if (missing.length) return { f, state: "no", why: `Needs ${label(missing)}` };
    if (hit) return { f, state: "maybe", why: limits.every(Boolean) ? (limits.find((l) => l.state === "maybe") || hit).why : "Depends which version you have" };
    // a digital dash settles the iDrive too, so asking for both would say it twice
    const only = [unknown.length && label(unknown), needs7.some(Boolean) && !unknown.includes("cluster") && "iDrive 7"].filter(Boolean);
    if (only.length) return { f, state: "maybe", why: `Only with ${only.join(" + ")}` };
    return { f, state: "yes", why: "" };
  });
}

// The two vehicle lists group some models differently ("F91/F92/F93" in one, "F91" in the other)
const sameCar = (a, b) => a === b || a.split("/").includes(b) || b.split("/").includes(a);

// Remember the car for the other checkers. Answers given earlier are kept only while it's still the same car.
function saveCar(code, ans) {
  const before = load("rc-car");
  if (before && code.split("/").includes(before.code)) code = before.code; // keep "F92" when a checker only knows "F91/F92/F93"
  store("rc-car", { code, ans: { ...(before && sameCar(before.code, code) ? before.ans : {}), ...ans } });
}

// ---- which iDrive is it? The "?" beside a question or a word opens pictures of both dashes ----
const ASK = (label) => `<button type="button" class="ask-btn" aria-label="${label}" aria-expanded="false">?</button>`;

// pick: on a checker, where tapping a picture answers the question
function dashPictures(pick) {
  const card = (photoName, answer, title, line, alt) => {
    const inner = `${photo(photoName, alt, "(max-width: 640px) calc(100vw - 100px), 450px")}<b>${title}</b><span>${line}</span>`;
    return pick ? `<button type="button" class="dash-pic" data-dash="${answer}">${inner}</button>` : `<div class="dash-pic">${inner}</div>`;
  };
  return `
    <div class="dash-pics">
      ${card("idrive-7", "yes", "iDrive 7", "Two separate screens", "BMW iDrive 7 dash with a digital screen behind the wheel and a separate centre screen")}
      ${card("idrive-8", "curved", "iDrive 8", "One long curved screen", "BMW iDrive 8 dash with one long curved screen from behind the wheel to the centre")}
    </div>
    ${pick ? `<button type="button" class="dash-none" data-dash="no">Neither, mine has dials with needles</button>` : ""}
    <p>Cars with needles on the dash, and some older ones with two screens, can have iDrive 6. Your build date or VIN settles it.</p>
    <p class="dash-credit">iDrive 7 photo: <a href="https://commons.wikimedia.org/wiki/File:2019_BMW_X5_30d_M_Sport_3.0_Interior.jpg" target="_blank" rel="noopener">Vauxford</a>. iDrive 8 photo: <a href="https://commons.wikimedia.org/wiki/File:BMW_G20_LCI_Sensatec_Perforated_Cognac_(2).jpg" target="_blank" rel="noopener">Damian B Oh</a>. Both <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, cropped.</p>`;
}

// The "?" in a page's own text (<span data-ask>, with any words to put before it): the pictures open under that paragraph
function askInText() {
  document.querySelectorAll("[data-ask]").forEach((el, i) => {
    el.innerHTML = esc(el.dataset.ask) + ASK("Which iDrive do I have?");
    const btn = el.lastElementChild, panel = document.createElement("div");
    panel.className = "dash-help";
    panel.id = `dashHelp${i}`;
    panel.hidden = true;
    panel.innerHTML = dashPictures(false);
    btn.setAttribute("aria-controls", panel.id);
    el.closest("p").after(panel);
    btn.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      btn.setAttribute("aria-expanded", String(!panel.hidden));
    });
  });
}

// ---- eligibility checker (service pages) ----
function buildChecker() {
  const root = $("checker");
  const svc = SERVICES[pageService];
  if (!root || !svc) return;
  const has = (c) => svc.checks.includes(c);
  const question = ([key, r]) => {
    const label = `
      <label>${r.curved ? `<span class="ask-q">${esc(r.question)}</span>` : esc(r.question)}
        <select data-req="${key}">
          <option value="">Select…</option>
          ${["yes", "curved", "no"].filter((v) => r[v]).map((v) => `<option value="${v}">${esc(r[v])}</option>`).join("")}
          <option value="unsure">I'm not sure</option>
        </select>
        <small class="hint">${esc(r.hint)}</small>
      </label>`;
    return r.curved ? `<div class="ask">${label}${ASK("Show pictures of each dash")}</div>
      <div class="dash-help span2" id="dashHelp" role="group" aria-label="Which dash looks like yours?" hidden><p class="dash-q">Which one looks like yours?</p>${dashPictures(true)}</div>` : label;
  };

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
      ${Object.entries(REQUIREMENTS).filter(([key]) => has(key)).map(question).join("")}
    </div>
    <div id="result" class="result" hidden></div>`;

  const make = $("make"), model = $("model"), chassis = $("chassis"), result = $("result");
  const bm = $("buildMonth"), by = $("buildYear"), engine = $("engine"), trans = $("trans");
  const reqs = [...root.querySelectorAll("[data-req]")];
  const dash = root.querySelector('[data-req="cluster"]'), ask = root.querySelector(".ask"), help = $("dashHelp");
  const asked = (s) => s !== dash || !ask.hidden; // remote start hides the dash question unless it's needed

  fill(make, [...Object.keys(svc.vehicles).map((m) => [m, m]), [OTHER, "Other make"], [UNSURE, "I'm not sure"]], "Select make…");
  if (bm) {
    fill(bm, [...MONTHS.map((m, i) => [String(i + 1), m]), [UNSURE, "Not sure"]], "Month…");
    fill(by, [...yearOptions(), [UNSURE, "Not sure"]], "Year…");
  }

  function fillModels() {
    const models = svc.vehicles[make.value];
    if (models) {
      fill(model, [...Object.keys(models).map((m) => [m, m]), [OTHER, "Other / not listed"], [UNSURE, "I'm not sure"]], "Select model…");
      model.disabled = false;
    } else {
      fill(model, [], make.value ? "N/A" : "Select make first…");
      model.disabled = true;
    }
  }
  function fillChassis() {
    const list = svc.vehicles[make.value]?.[model.value];
    if (list) {
      fill(chassis, [...list.map((c, i) => [String(i), c.label]), [UNSURE, "I'm not sure"]], "Select body / chassis…");
      chassis.disabled = false;
      if (list.length === 1) chassis.value = "0";
    } else {
      fill(chassis, [], model.value ? "N/A" : "Select model first…");
      chassis.disabled = true;
    }
  }
  make.addEventListener("change", () => { fillModels(); fillChassis(); evaluate(); });
  model.addEventListener("change", () => { fillChassis(); evaluate(); });

  [chassis, bm, by, engine, trans, ...reqs].forEach((el) => el && el.addEventListener("change", () => evaluate()));

  // The dash pictures: the "?" opens and closes them, "I'm not sure" opens them, and an answer closes them
  function showHelp(open) {
    help.hidden = !open;
    ask.querySelector(".ask-btn").setAttribute("aria-expanded", String(open));
    help.querySelectorAll("[data-dash]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.dash === dash.value)));
  }
  if (ask) {
    ask.querySelector(".ask-btn").setAttribute("aria-controls", help.id);
    ask.querySelector(".ask-btn").addEventListener("click", () => showHelp(help.hidden));
    // load the pictures as soon as they get to this question, so they're there when it opens
    ask.addEventListener("focusin", () => help.querySelectorAll("img").forEach((i) => { i.loading = "eager"; }), { once: true });
    dash.addEventListener("change", () => showHelp(dash.value === "unsure"));
    help.addEventListener("click", (e) => {
      const pick = e.target.closest("[data-dash]");
      if (!pick) return;
      dash.value = pick.dataset.dash;
      dash.dispatchEvent(new Event("change"));
      dash.focus({ preventScroll: true });
      ask.scrollIntoView({ block: "nearest" });
    });
  }

  // What's been answered on this checker
  const answers = () => ({
    month: bm?.value || "", year: by?.value || "", engine: engine?.value || "", trans: trans?.value || "",
    ...Object.fromEntries(reqs.map((s) => [s.dataset.req, asked(s) ? s.value : ""])),
  });

  // The chassis the selection could be: one, or every version of the model when "I'm not sure"
  function candidates() {
    const list = svc.vehicles[make.value]?.[model.value];
    if (!list || chassis.value === "") return [];
    return chassis.value === UNSURE ? list : [list[+chassis.value]];
  }

  // Remote start only asks about the dash when it decides the answer, so nobody else gets the extra question:
  // the iDrive depends on it, or it could have the long curved screen
  function showDash() {
    if (svc.menu || !dash) return;
    const ans = { ...answers(), cluster: "" };
    const cars = make.value === "BMW" ? builtThen(candidates(), ans).filter((c) => c.status !== "excluded" && hasCurved(c, ans) !== true) : [];
    ask.hidden = !cars.some((c) => dash.value === "curved" || (ans.year && (hasCurved(c, ans) === null || iDriveOf(c, ans) === "dash")));
    if (ask.hidden) showHelp(false);
  }

  // What else this car can have when the answer here is no
  function otherOptions() {
    const ans = answers(), year = +ans.year;
    let cars = builtThen(candidates(), ans);
    // the version they picked doesn't fit the build date: go by the facelift or pre-facelift one that does
    const all = MENU_VEHICLES[make.value]?.[model.value] || svc.vehicles[make.value]?.[model.value] || [];
    if (!cars.length && year && model.value !== "M models" && all.some(isFacelift)) cars = builtThen(all, ans);
    if (!cars.length) return "";
    const lines = [];
    const menuOk = (c) => Object.values(MENU_VEHICLES[make.value] || {}).flat()
      .some((m) => sameCar(m.code, c.code) && canCode(m, model.value, ans));
    if (!svc.menu && year && cars.every(menuOk))
      lines.push(`It can still have features from the <a href="coding-menu.html#check">Coding Menu</a>.`);
    // the first cars with the long curved screen
    if (cars.some((c) => CURVED_SCREEN[c.code]?.apps && builtVs(ans, CURVED_SCREEN[c.code].apps) !== 1 && (ans.cluster === "curved" || hasCurved(c, ans))))
      lines.push(`Some cars BMW has locked can still have our <a href="idrive-apps.html">iDrive Apps</a>.`);
    return lines.map((l) => `<p>${l}</p>`).join("");
  }

  let live = []; // the versions this car could be, from the last check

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
    if (bm) fields["Build date"] = [text(bm), text(by)].filter((v) => v !== "-" && v !== "Not sure").join(" ") || "-";
    if (engine) fields["Engine"] = text(engine);
    if (trans) fields["Transmission"] = text(trans);
    for (const s of reqs.filter(asked)) fields[REQUIREMENTS[s.dataset.req].label.replace(/^./, (c) => c.toUpperCase())] = text(s);
    if (svc.menu && live.length && !result.hidden && !result.classList.contains("no"))
      fields["Menu features it can have"] = featureFit(live, answers()).filter((x) => x.state === "yes").map((x) => x.f.name).join(", ") || "-";
    fields[`Checker result (${svc.name})`] = result.hidden ? "Not checked" : result.dataset.verdict;
    const car = [make, model].map(text).filter((v) => v !== "-" && !/not sure|other/i.test(v)).join(" ");
    const built = bm && by.value && by.value !== UNSURE
      ? `, built ${bm.value && bm.value !== UNSURE ? text(bm) + " " : ""}${by.value}` : "";
    // answers from the other checker stay with it while it's still the same car
    const prev = load("rc-checker"), same = prev && prev.code && c && sameCar(prev.code, c.code);
    const kept = same ? { ...prev.fields } : {};
    const newDate = bm && kept["Build date"] && kept["Build date"] !== fields["Build date"];
    if (newDate || svc.menu) delete kept["Menu features it can have"];
    if (newDate) for (const k in kept) if (k.startsWith("Checker result")) delete kept[k]; // it was for another build date
    store("rc-checker", {
      service: svc.name, code: c ? c.code : "",
      car: !car ? "" : model.value === "M models" ? `${text(make)} ${c ? c.label : "M model"}${built}` : `${car}${c ? " " + c.code : ""}${built}`,
      verdict: result.hidden ? "" : result.dataset.verdict,
      fields: { ...kept, ...fields },
    });
    // so the other checkers, and the build date on the quote page, start filled in
    // (no code when they picked "I'm not sure", so an earlier car and its date don't come back)
    const { month, year, engine: fuel, trans: gearbox } = answers();
    saveCar(c ? c.code : "", { ...(bm && { month, year }), ...(engine && { engine: fuel }), ...(trans && { trans: gearbox }),
      ...Object.fromEntries(reqs.filter(asked).map((s) => [s.dataset.req, s.value])) });
  }

  // Each check pushes a reason: "no" beats "check" beats "yes".
  // byHand is false when the answers were filled in from an earlier check, which shouldn't replace what was remembered.
  function evaluate(byHand = true) {
    showDash();
    if (!make.value) { result.hidden = true; return; }
    const no = [], check = [], info = [];
    let mismatch = null, needMonth = false, needDash = false, some = false; // see carReasons
    live = [];

    if (make.value === OTHER || make.value === UNSURE) {
      check.push(`We code ${svc.makes} models for this service. If you're not sure what you have, send us your VIN.`);
    } else if (!model.value) {
      result.hidden = true; return;
    } else if (model.value === OTHER || model.value === UNSURE) {
      check.push("Send us your VIN and we'll check your model.");
    } else if (!chassis.value) {
      result.hidden = true; return;
    } else {
      const found = carReasons(candidates(), model.value, answers(), svc.vehicles[make.value][model.value]);
      ({ live, mismatch = null, needMonth = false, needDash = false, some = false } = found);
      no.push(...found.no); check.push(...found.check); info.push(...found.info);
      if (engine && found.live.some((c) => c.mhevRisk) && engine.value === "petrol")
        info.push("Some M340i, M440i, M550i, 40i and M50i cars have a hidden 48V mild-hybrid system even though the badge doesn't say hybrid. We'll confirm this on your car.");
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
    const cars = candidates();
    if (no.length) { cls = "no"; title = pageService === "remote-start" ? "No, this car can't have remote start" : "No, this car isn't eligible"; }
    else if (mismatch) { cls = "check"; title = mismatch.title || "Car and build date don't match"; }
    else if (check.length) {
      cls = "check";
      const onCar = cars.length > 0 && cars.every((c) => onlyOnCar(c, answers()));
      const last = check.filter((t) => !cars.some((c) => c.note === t)).length <= 1; // one thing left to settle
      if (last && needMonth && !bm.value) title = "Add your build month above";
      else if (last && needDash && !dash.value) title = "Choose your dash above";
      else if (onCar) title = "We can only tell once we're connected to your car";
      else if (some && check.length === 1) title = "This car can have some of the features";
      else title = "We need your VIN to confirm this car";
    }
    else { cls = "yes"; title = "Yes, this car is eligible"; }

    // Coding Menu: list each feature as available, not available, or depends on equipment
    const fit = svc.menu && live.length && cls !== "no" ? featureFit(live, answers()) : [];
    const fitList = fit.length ? `
      <p class="fit-head">Features for your car</p>
      <ul class="fit">${fit.map(({ f, state, why }) =>
        `<li class="fit-${state}"><span>${esc(f.name)}</span>${why ? `<small>${esc(why)}</small>` : ""}</li>`).join("")}
      </ul>` : "";

    if (no.length) mismatch = null; // a diesel or a manual is a no whatever the date is
    const reasons = cls === "no" ? [...new Set(no)] : cls === "check" && !mismatch ? check : [];
    result.className = "result " + cls;
    result.innerHTML =
      `<h3>${title}</h3>` +
      (mismatch ? mismatch.lines.map((l) => `<p>${l}</p>`).join("") : "") +
      (reasons.length ? `<ul>${reasons.map((r) => `<li>${r}</li>`).join("")}</ul>` : "") +
      (info.length && cls !== "no" && !mismatch ? `<ul class="info">${info.map((r) => `<li>${r}</li>`).join("")}</ul>` : "") +
      fitList +
      (cls === "no"
        ? `${otherOptions()}<p>Think that's wrong? <a href="${quoteHref()}" data-quote>Send us your VIN</a> and we'll check.</p>`
        : mismatch
        ? `${mismatch.ok ? "" : otherOptions()}<p>Not sure? <a href="${quoteHref()}" data-quote>Send us your VIN</a> and we'll check.</p>`
        : `<p><a class="btn btn-primary" href="${quoteHref()}" data-quote>Get a quote</a></p>`);
    result.hidden = false;
    result.dataset.verdict = title;
    if (byHand) remember();
  }
  showDash();

  // Start with the car they've already told us about on another checker
  const saved = load("rc-car");
  if (saved) {
    const set = (el, v) => { if (el && v && [...el.options].some((o) => o.value === v)) el.value = v; };
    const same = Object.entries(svc.vehicles).flatMap(([mk, models]) => Object.entries(models).flatMap(([md, list]) =>
      list.map((c, i) => [mk, md, i, c.code]).filter((x) => sameCar(x[3], saved.code))));
    if (same.length === 1) { // more than one: could be either, so let them pick
      const [mk, md, i] = same[0];
      make.value = mk;
      fillModels();
      model.value = md;
      fillChassis();
      chassis.value = String(i);
    }
    if (!make.value) return; // this service doesn't cover that car
    set(bm, saved.ans.month); set(by, saved.ans.year); set(engine, saved.ans.engine); set(trans, saved.ans.trans);
    reqs.forEach((s) => set(s, saved.ans[s.dataset.req]));
    evaluate(false);
  }
}

// ---- quote page ----
function buildQuotePage() {
  const root = $("quote-items");
  if (!root) return;
  const params = new URLSearchParams(location.search);

  // After a quote is sent, the page reloads as enquire.html?sent=1 and shows the thank-you message. It stays there if they
  // reload, and shows on the next visit if that page didn't open (no signal). Counted once in Google Analytics.
  const sent = load("rc-sent");
  if (sent && (params.has("sent") || !sent.counted)) {
    history.replaceState(null, "", "enquire.html?sent=1");
    showThanks($("quote"), sent.data, sent.q, sent.car);
    if (!sent.counted) {
      track("generate_lead", { currency: "AUD", value: sent.q.total });
      store("rc-sent", { ...sent, counted: true });
    }
    return;
  }
  if (params.has("sent")) history.replaceState(null, "", "enquire.html"); // opened directly: show the normal quote page

  // Tick what the link asks for, plus anything picked earlier on other pages. The link part then comes off the
  // address, so reloading doesn't bring back something they've since unticked. Ad and campaign tags stay for Analytics.
  const before = getPicks();
  const pickS = [...(params.get("pick") || "").split(","), ...before.services];
  const pickF = [...(params.get("f") || "").split(","), ...before.features];
  const pickOther = params.has("other") || before.other;
  if (location.search && !PRERENDER) {
    const tags = String(new URLSearchParams([...params].filter(([k]) => /^(utm_|gclid|gbraid|wbraid|fbclid|ttclid)/.test(k))));
    history.replaceState(null, "", location.pathname + (tags && "?" + tags) + location.hash);
  }

  const services = Object.entries(SERVICES).filter(([, s]) => !s.menu && !s.custom);
  root.innerHTML = `
    <h3 class="item-group">Services</h3>
    <div class="items">
      ${services.map(([slug, s]) => itemRow({
        kind: "service", id: slug, name: s.name, price: money(s.price), checked: pickS.includes(slug),
        sub: [s.time, s.addOn ? `${money(s.addOn.price)} with ${SERVICES[s.addOn.with].name}` : ""].filter(Boolean).join(" · "),
        desc: s.short, link: s.page, img: s.img, icon: s.icon,
      })).join("")}
    </div>
    <h3 class="item-group">Coding Menu <small>Features priced ${dealRange()}: ${dealsText()}</small></h3>
    <div class="items">
      ${FEATURES.map((f) => itemRow({
        kind: "feature", id: f.id, name: f.name, price: money(f.price), checked: pickF.includes(f.id), sub: featureSub(f),
        desc: f.desc, note: f.note, more: f.more, img: f.img, icon: f.icon, closeUp: f.closeUp,
      })).join("")}
    </div>
    <h3 class="item-group">Something else</h3>
    <div class="items">
      ${itemRow({ kind: "other", id: "other", name: "Custom coding", price: "Quote", sub: "Retrofits, option codes, control units, or anything not listed. Tell us in the message below", link: "custom-coding.html", checked: pickOther, icon: "chat" })}
    </div>`;
  wireRows(root);

  // Car details, prefilled from the eligibility checker if the customer used one
  fill($("qMonth"), [...MONTHS.map((m, i) => [String(i + 1), m]), [UNSURE, "Not sure"]], "Month…");
  fill($("qYear"), yearOptions(), "Year…");
  const chk = load("rc-checker");
  const form = $("quote");
  const chkCar = (chk && chk.car) || "";
  if (chkCar) {
    form.car.value = chkCar;
    const ans = load("rc-car")?.ans || {};
    if (+ans.month || ans.month === UNSURE) $("qMonth").value = ans.month;
    if (+ans.year) $("qYear").value = ans.year;
  }

  // What they've typed is kept until the tab closes, so looking at another page doesn't lose it
  const KEEP = ["car", "vin", "name", "email", "phone", "location", "service", "message", "qMonth", "qYear"];
  const chkDate = [$("qMonth").value, $("qYear").value].join();
  const draft = load("rc-draft") || {};
  for (const k of KEEP) if (draft[k]) form[k].value = draft[k];
  form.addEventListener("input", (e) => {
    // the checker puts the build date in the car box too, so it follows the date picked here
    if (e.target === form.qMonth || e.target === form.qYear) {
      const date = builtText(form);
      form.car.value = form.car.value.replace(/, built (?:[A-Z][a-z]{2} )?\d{4}$/, date && `, built ${date}`);
    }
    const d = Object.fromEntries(KEEP.map((k) => [k, form[k].value]));
    // filled in by the checker, not typed
    if (d.car === chkCar) d.car = "";
    if ([d.qMonth, d.qYear].join() === chkDate) d.qMonth = d.qYear = "";
    store("rc-draft", d);
    for (const el of [form.car, form.qMonth, form.qYear]) el.setCustomValidity(""); // checked again when they press send
    form.message.setCustomValidity("");
  });

  // VIN: tidy it as it's typed or pasted, and say what's wrong before they press send
  const vinHint = $("vinHint") || document.createElement("small"), vinText = vinHint.textContent;
  const checkVin = () => {
    const v = form.vin.value;
    const msg = !v ? "" : /[IOQ]/.test(v) ? "A VIN never has the letters I, O or Q. Check for a 1 or a 0." : v.length < 17 ? `${v.length} of 17 characters` : "";
    form.vin.setCustomValidity(msg && (v.length < 17 && !/[IOQ]/.test(v) ? `A VIN has 17 characters, this has ${v.length}. Fix it or leave it blank.` : msg));
    vinHint.textContent = msg || vinText;
  };
  form.vin.addEventListener("input", () => {
    const tidy = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const pos = tidy(form.vin.value.slice(0, form.vin.selectionStart)).length;
    form.vin.value = tidy(form.vin.value).slice(0, 17);
    form.vin.setSelectionRange(pos, pos);
    checkVin();
  });
  checkVin();

  const selection = () => ({
    services: picked(root, "service"),
    features: picked(root, "feature"),
    other: picked(root, "other").length > 0,
    where: { M: "mobile", D: "drop" }[form.service.value[0]] || "",
  });

  // Most X3s and X4s reject remote start, so say it before they book a visit they'd pay $50 for
  const showDropOffTip = () => {
    const tip = $("dropOffTip"); // not on a copy of the page their browser kept from before it was added
    if (!tip) return;
    const sel = selection(), car = `${form.car.value} ${form.vin.value ? "" : form.message.value}`;
    tip.hidden = !(sel.where !== "drop" && sel.services.includes("remote-start") && /\bx\s?[34]\b/i.test(car));
  };

  // The message box asks for what we need to know about the things they've ticked
  const CHOICES = { cluster: "cluster style", badge: "start-up badge", "idrive-startup": "start-up animation", "default-mode": "driving mode", "start-stop": "start/stop setting (memory or always off)" };
  const plainMessage = form.message.placeholder;
  const messageHelp = (sel) => {
    form.message.placeholder = sel.other ? "What would you like coded? If it's for a part you've had fitted, tell us the part and its part number." : plainMessage;
    const hint = $("messageHint"); // not on a copy of the page their browser kept from before it was added
    if (!hint) return;
    const which = Object.keys(CHOICES).filter((id) => sel.features.includes(id)).map((id) => CHOICES[id]);
    hint.textContent = [
      which.length ? `Tell us which ${which.length > 1 ? `${which.slice(0, -1).join(", ")} and ${which.at(-1)}` : which[0]} you'd like.` : "",
      sel.other ? "If you know the option code, control unit or setting, include it." : "",
    ].filter(Boolean).join(" ");
    hint.hidden = !hint.textContent;
  };

  const update = () => {
    const sel = selection();
    messageHelp(sel);
    const q = buildQuote(sel);
    // show add-on prices as discounted when their partner service is ticked
    const addOns = [...services, ...FEATURES.map((f) => [f.id, f])].filter(([, x]) => x.addOn);
    for (const [id, x] of addOns) {
      root.querySelector(`[data-price="${id}"]`).innerHTML = sel.services.includes(x.addOn.with)
        ? `<s>${money(x.price)}</s> ${money(x.addOn.price)}`
        : money(x.price);
    }
    savePicks(sel);
    $("quote-summary").innerHTML = summaryHtml(q);
    showDropOffTip();
    $("quoteBar").hidden = !q.count;
    $("quoteBarText").innerHTML = `${q.count} item${q.count === 1 ? "" : "s"} · ` + (q.noPrice ? "<b>To be quoted</b>" : `Total <b class="total-num">${money(q.total)}</b>${q.other ? "+" : ""}`) +
      (q.saved ? ` <span class="save-pill">Save ${money(q.saved)}</span>` : "");
    $("pickErr").hidden = true;
  };
  root.addEventListener("change", update);
  form.service.addEventListener("change", update);
  form.car.addEventListener("input", showDropOffTip);
  update();
  // Coming back with the Back button: show what they ticked on the page they came from
  addEventListener("pageshow", () => {
    if (!load("rc-picks")) return;
    const p = getPicks();
    root.querySelectorAll("input[data-kind]").forEach((i) => { i.checked = i.dataset.kind === "other" ? p.other : p[i.dataset.kind + "s"].includes(i.value); });
    update();
  });

  form.addEventListener("submit", (e) => submitQuote(e, form, selection));
  if (params.has("other")) $("qMonth").closest(".qstep").scrollIntoView({ behavior: "instant" }); // "Ask us": skip the price list
}

// brief: leaves out what they pay if the car can't be coded, where the page says it right beside the table anyway
function summaryHtml(q, brief) {
  if (!q.count) return `<p class="muted">Nothing selected yet. Tick at least one item above.</p>`;
  return `
    <table class="sum">
      <tbody>
        ${q.lines.map((l) => `<tr><td>${esc(l.name)}</td><td>${l.price == null ? "Quote" : money(l.price)}</td></tr>`).join("")}
        ${q.discounts.map((d) => `<tr class="sum-disc"><td>${esc(d.name)}</td><td>−${money(d.amount)}</td></tr>`).join("")}
        ${q.topUp ? `<tr><td>Mobile visit minimum (${money(MOBILE_MIN)})</td><td>+${money(q.topUp)}</td></tr>` : ""}
      </tbody>
      <tfoot>
        <tr class="sum-total"><td>Total${q.other && !q.noPrice ? " <small>+ custom coding to quote</small>" : ""}</td><td>${q.noPrice ? "To be quoted" : `${money(q.total)} <small>AUD</small>`}</td></tr>
      </tfoot>
    </table>
    <p class="hint">${q.noPrice ? "We'll reply with a price." : "Estimated price. We confirm your final price from your VIN before booking."} ${minNote(q)}${brief ? "" : ` ${payNote(q)}`}</p>`;
}

function quoteText(q) {
  const lines = q.lines.map((l) => `- ${l.name}: ${l.price == null ? "to quote" : money(l.price)}`);
  const disc = q.discounts.map((d) => `- ${d.name}: -${money(d.amount)}`);
  const min = q.topUp ? [`- Mobile visit minimum (${money(MOBILE_MIN)}): +${money(q.topUp)}`] : [];
  return [...lines, ...disc, ...min, `Estimated total: ${totalText(q)}`].join("\n");
}

// The build date on the quote form: "Aug 2020", or "2020" when they aren't sure of the month
const builtText = (form) => (+form.qYear.value ? [text(form.qMonth), text(form.qYear)].filter((v) => v !== "-" && v !== "Not sure").join(" ") : "");

async function submitQuote(e, form, selection) {
  e.preventDefault();
  const statusEl = $("formStatus"), btn = $("submitBtn");
  statusEl.className = "status";
  let sel = selection();
  const vin = form.vin.value, message = form.message.value.trim();
  if (!sel.services.length && !sel.features.length && !sel.other && (vin || message)) { // just a VIN or a question is fine
    $("quote-items").querySelector('input[data-kind="other"]').click();
    sel = selection();
  }
  const q = buildQuote(sel);
  if (!q.count) {
    $("pickErr").hidden = false;
    $("pickErr").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  // We need the car and its build date, or the VIN, which gives us both
  form.car.setCustomValidity(!vin && !form.car.value.trim() ? "Tell us your car, or enter your VIN below." : "");
  form.qMonth.setCustomValidity(!vin && !form.qMonth.value ? "Pick the build month, or Not sure." : "");
  form.qYear.setCustomValidity(!vin && !form.qYear.value ? "Pick the build year, or enter your VIN." : "");
  form.message.setCustomValidity(q.noPrice && !message && !vin ? "Tell us what you'd like coded, or type your question here." : "");
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  const data = Object.fromEntries(new FormData(form));
  if (data._honey) return; // bot

  const car = data.car.trim();
  // The checker's answers, unless they've since typed a different car: then only its result, with the car it was for
  const chk = load("rc-checker"), sameAsChecked = !chk?.car || car.startsWith(chk.car.replace(/, built .*$/, ""));
  const built = builtText(form);
  const checked = !chk?.fields ? {} : sameAsChecked ? { ...chk.fields } : { [`Checker result (${chk.service})`]: `${chk.car}: ${chk.verdict}` };
  // They changed the build date after the check: say which date the result was for
  const checkedDate = sameAsChecked && checked["Build date"];
  if (checkedDate && checkedDate !== "-" && built && built !== checkedDate) {
    delete checked["Menu features it can have"];
    for (const k in checked) if (k.startsWith("Checker result")) checked[k] += ` (checked as ${checkedDate})`;
  }
  const shortList = [
    ...sel.services.map((s) => SERVICES[s].name),
    ...(sel.features.length ? [`${sel.features.length} menu feature${sel.features.length > 1 ? "s" : ""}`] : []),
    ...(sel.other ? ["custom coding"] : []),
  ].join(" + ");

  const payload = {
    _subject: `Redline Coding quote${q.noPrice ? "" : ` ${money(q.total)}${q.other ? "+" : ""}`}: ${shortList}${car ? " – " + car : ""} (${data.name})`,
    _template: "table",
    _replyto: data.email,
    // Confirmation email FormSubmit sends to the customer (needs the field to be named "email")
    _autoresponse: autoReply(data.name, q, car, data.vin),
    "Name": data.name,
    "email": data.email,
    "Phone": data.phone || "-",
    "Suburb": data.location || "-",
    "Mobile or drop-off": data.service || "-",
    "Items": q.lines.map((l) => `${l.name} (${l.price == null ? "quote" : money(l.price)})`).join(", "),
    "Discounts": q.discounts.map((d) => `${d.name} (-${money(d.amount)})`).join(", ") || "-",
    "Came from": load("rc-source") || "-", // the Workshop app skips this line as long as it stays right after Discounts
    "Estimated total": totalText(q) + (q.topUp ? ` (${money(MOBILE_MIN)} mobile minimum, the items come to ${money(q.items)})` : ""),
    "Car": car || "-",
    "VIN": (data.vin || "-").toUpperCase(),
    ...checked,
    "Build date": built || checked["Build date"] || "-", // what they typed here beats the checker
    "Message": data.message || "-",
    // proof of agreement: which terms they ticked, and when
    "Agreed to terms": `Yes, ticked on the quote form (booking terms, ${TERMS_VERSION} version)`,
    "Agreed at": `${new Date().toLocaleString("en-AU", { timeZone: "Australia/Perth", dateStyle: "medium", timeStyle: "medium" })} Perth time`,
  };

  track("quote_review");
  const answer = await confirmQuote(q, data, car, built);
  if (answer === "vin") form.vin.focus();
  if (answer !== true) return; // customer chose to go back and edit

  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Sending…";
  btn.scrollIntoView({ behavior: "smooth", block: "center" }); // they may have pressed Enter further up
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${ENQUIRY_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout?.(30000), // don't leave them on "Sending…" for ever on a bad connection
    });
    // FormSubmit answers {"success": "true"}. Anything else means we can't be sure it arrived.
    const json = (await res.json().catch(() => null)) || {};
    if (!res.ok || !json.success || String(json.success) === "false") throw new Error(json.message || `status ${res.status}`);
    store("rc-picks", null); // done with these
    store("rc-draft", null);
    store("rc-sent", { data: { name: data.name, email: data.email, vin: data.vin || "" }, q, car });
    if (load("rc-sent")) {
      location.replace("enquire.html?sent=1"); // the button stays off so it can't be sent twice. Reload as the "sent" page, a real page Google Ads can count as a booking
    } else { // storage blocked: thank them right here instead
      track("generate_lead", { currency: "AUD", value: q.total });
      showThanks(form, data, q, car);
    }
  } catch (err) {
    console.error("Quote didn't send:", err);
    track("quote_failed");
    statusEl.className = "status err";
    // the link opens an email with the whole quote in it
    const lines = Object.entries(payload).filter(([k]) => !k.startsWith("_")).map(([k, v]) => `${k}: ${k === "Message" ? v.slice(0, 600) : v}`);
    const mail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(payload._subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
    statusEl.innerHTML = `That didn't send. Your details are still here, so you can try again. Or email your quote to us: <a href="${esc(mail)}">${CONTACT_EMAIL}</a>`;
    btn.disabled = false;
    btn.textContent = label;
    statusEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

// Keep in step with "Last updated" on terms.html, so each quote records which terms were agreed to
const TERMS_VERSION = "26 December 2026";

const chargeNote = (q) => (q.appsOnly
  ? `We check your car and its software version from your VIN, and only book you in if the apps are supported. ${payNote(q)}`
  : `You won't be charged for any feature your car already has, or for anything that can't be coded on it. ${payNote(q)}`);

// Review step: shows the request and the eligibility note. Resolves true to send, false to go back, "vin" to go and add the VIN.
function confirmQuote(q, data, car, built) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    if (!dlg.showModal) { resolve(true); return; } // iPhones before iOS 15.4: send without this step
    dlg.className = "confirm";
    dlg.setAttribute("aria-labelledby", "confirmTitle");
    dlg.innerHTML = `
      <div class="confirm-inner">
        <h2 id="confirmTitle">Check and send</h2>
        <p class="muted"><b>Not sent yet.</b> If this looks right, press Confirm and send. Nothing is booked or charged.</p>
        ${data.vin ? "" : `<div class="confirm-note confirm-warn">
          <p class="confirm-note-title">You haven't added your VIN</p>
          <p>You can still send this. We'll need your VIN later to confirm your car and price before we book you in. <button type="button" class="linklike" data-act="vin">Add it now</button></p>
        </div>`}
        ${summaryHtml(q, true)}
        <dl class="confirm-details">
          <div><dt>Car</dt><dd>${esc(car || "Not given")}${built && !car.includes(built) ? ` · Built ${esc(built)}` : ""}${data.vin ? ` · VIN ${esc(data.vin.toUpperCase())}` : ""}</dd></div>
          <div><dt>Contact</dt><dd>${esc(data.name)} · ${esc(data.email)}${data.phone ? ` · ${esc(data.phone)}` : ""}</dd></div>
          <div><dt>Where</dt><dd>${esc(data.service)}${data.location ? `, ${esc(data.location)}` : ""}</dd></div>
          ${data.message.trim() ? `<div><dt>Message</dt><dd>${esc(data.message.trim())}</dd></div>` : ""}
          <div><dt>Terms</dt><dd>Agreed (booking terms, ${TERMS_VERSION})</dd></div>
        </dl>
        <div class="confirm-note">
          <p class="confirm-note-title">We check your car first</p>
          <p>${chargeNote(q)}</p>
        </div>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" data-act="back">Edit</button>
          <button type="button" class="btn btn-primary" data-act="send">Confirm and send</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);
    const done = (ok) => { dlg.close(); dlg.remove(); resolve(ok); };
    dlg.querySelector('[data-act="send"]').addEventListener("click", () => done(true));
    dlg.querySelector('[data-act="back"]').addEventListener("click", () => done(false));
    dlg.querySelector('[data-act="vin"]')?.addEventListener("click", () => done("vin"));
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); done(false); }); // Escape key
    dlg.showModal();
    dlg.querySelector('[data-act="send"]').focus({ preventScroll: true });
    dlg.scrollTop = 0;
  });
}

function autoReply(name, q, car, vin) {
  const first = name.trim().split(/\s+/)[0];
  return `Hi ${first},

Thanks for requesting a quote from Redline Coding${car ? ` for your ${car}` : ""}. Here's what you asked for:

${quoteText(q)}

${vin ? "We'll check your car from your VIN" : `You didn't add your VIN. Please email it to ${CONTACT_EMAIL} when you can. We need it to confirm your car and price before we book you in.

We'll check your car from what you told us`} and get back to you within one business day with ${vin ? "your final price" : "a price"} and available times, either mobile anywhere in Perth or drop-off.

${chargeNote(q)}

Before we start, please make sure:
- the car has been driven recently, so the battery is charged
- the battery isn't too old
- the battery hasn't been drained, and the car hasn't been sitting unused for an extended period
We connect a battery charger while we work, but a weak battery can still let the voltage drop mid-coding, which can corrupt a module. If you're unsure about any of these, let us know before we book.

You agreed to our booking terms (${TERMS_VERSION} version) when you sent this request. You can read them any time: https://redlinecoding.com.au/terms.html

Need to add something, or heard nothing after one business day? Email ${CONTACT_EMAIL} or message @redlinecodingperth on Instagram.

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
      <h3>Thanks, ${esc(first)}! Your quote request is in.</h3>
      <p>We've emailed a copy to <b>${esc(data.email)}</b>. If you can't see it, check your spam folder.</p>
      <ol>
        <li>We check ${car ? "your " + esc(car) : "your car"}${data.vin ? " using your VIN" : ""}.</li>
        <li>We reply within one business day with ${data.vin ? "your final price" : "a price"} and available times.</li>
        ${data.vin ? "" : `<li>You send us your VIN, so we can confirm your car and price before we book you in. Email it to ${contactLinks()}.</li>`}
      </ol>
      <p class="thanks-note">${chargeNote(q)}</p>
      <p class="thanks-note">Heard nothing after one business day? Email ${contactLinks()}.</p>
    </div>
    <h3 class="sum-head">Your quote</h3>
    ${summaryHtml(q, true)}`;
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

// App clips load as they get close and only play while they're on screen
function lazyClips() {
  const clips = document.querySelectorAll("video[data-poster]");
  if (!clips.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
  const poster = (v) => { if (!v.poster) v.poster = v.dataset.poster; };
  if (!("IntersectionObserver" in window)) { clips.forEach(poster); return; }
  const near = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { poster(e.target); near.unobserve(e.target); }
  }), { rootMargin: "600px" });
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause();
  }), { threshold: 0.25 });
  clips.forEach((v) => { near.observe(v); if (!still) seen.observe(v); });
}

// Fetch the next page while the pointer is still on its link, so it opens straight away (browsers that can't, ignore it)
function prefetchLinks() {
  const s = document.createElement("script");
  s.type = "speculationrules";
  s.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/media/*" } }] }, eagerness: "moderate" }] });
  document.head.append(s);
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
    ".section > .h2, .spotlight, .about-text, .about-shots, .look-wide, .looks-grid .look, .store-block, .shots-2 > figure, .compare")
    .forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return; // already on screen: leave as is
      el.classList.add("reveal");
      el.addEventListener("transitionend", settle);
      io.observe(el);
    });
}

// ---- "Cars we code" page: one list by model, built from the checkers' vehicle lists so it always matches them ----
// Models people look for that the lists don't spell out
const CAR_TRIMS = {
  "F40": "118i, 128ti, M135i", "F44": "218i, 220i, M235i", "G29": "20i, 30i, M40i", "F48": "18i, 20i, 25i", "F39": "18i, 20i, M35i",
  "G30/G31 pre-LCI": "520i, 530i, 540i, M550i", "G11/G12 pre-LCI": "740i, 750i", "F97": "X3 M, X3 M Competition", "F98": "X4 M, X4 M Competition",
};
const CAR_ORDER = ["1 Series", "2 Series Gran Coupe", "3 Series", "4 Series", "5 Series", "7 Series", "8 Series", "X1", "X2", "X3", "X4", "X5", "X6", "X7", "Z4",
  "M2", "M3", "M4", "M5", "M8", "X3 M", "X4 M", "X5 M", "X6 M", "Electric BMWs", "Toyota Supra"];
const NEXT_MODEL = new Set(["F40", "F44", "G30/G31 LCI", "G11/G12 LCI", "F48", "F39", "G01", "F90 LCI"]); // the long screen came with the next model, not an update

// [{ model, rows: [{ name, code, trims, from, to, remote, coding, apps, notes }] }]
function carList() {
  const models = new Map(CAR_ORDER.map((m) => [m, []]));
  const same = (a, b) => a === b || (!/ /.test(a + b) && a.split("/").some((c) => b.split("/").includes(c)));
  const add = (model, r, svc) => {
    const rows = models.get(model) || models.set(model, []).get(model);
    const old = rows.filter((x) => same(x.code, r.code));
    for (const x of old) x[svc] = r;
    if (!old.length) rows.push({ code: r.code, [svc]: r });
  };
  for (const [make, list] of Object.entries(REMOTE_START_VEHICLES)) {
    for (const [model, rows] of Object.entries(list)) {
      for (const r of rows) add(r.code === "EV" ? "Electric BMWs" : make === "BMW" ? model : `${make} ${model}`, r, "rs");
    }
  }
  for (const [model, rows] of Object.entries(MENU_VEHICLES.BMW)) {
    for (const r of rows) add(model === "M models" ? r.label.match(/^(?:X\d M|M\d)/)[0] : model, r, "menu");
  }

  const YES = ["yes", "Yes"], NO = ["no", "No"], VIN = ["check", "VIN check"], SOME = ["check", "Some features"];
  const year = (ym, back = 0) => { const [y, m] = ym.split("-"); return new Date(y, m - 1 - back).getFullYear(); };
  return [...models].filter(([, rows]) => rows.length).map(([model, rows]) => {
    const out = rows.map(({ code, rs, menu }) => {
      const r = rs || menu, live = (x) => x && x.status !== "excluded";
      const curve = CURVED_SCREEN[code], i7 = (menu || rs).idrive7, noCode = !live(rs) && !live(menu);
      // "G20 Sedan" is the sedan, "M5 facelift (F90 LCI)" is the facelift
      const body = r.label.replace(/\(.*?\)/g, "").replace(/\b[FGA]\d\d\b/g, "").replace(/^\s*(?:X\d M|M\d)\b/, "").replace(/\//g, "").trim();
      return {
        code: code === "EV" ? "" : code.replace(/ (pre-)?LCI/, "").replace(/\//g, " / "),
        name: code === "EV" ? "i4, i5, i7, iX, iX3" : /\(wagon\)/.test(r.label) ? "Touring (wagon)" : /4-door/.test(r.label) ? "Gran Coupe (4-door)" : body ? body[0].toUpperCase() + body.slice(1) : "",
        trims: rs?.trims || CAR_TRIMS[code] || "",
        from: r.first ? year(r.first) : 0,
        to: r.last ? year(r.last) : curve && !noCode ? year(curve.all, 1) : 0,
        remote: !live(rs) ? NO : rs.onCar ? ["check", "Test on the car"] : code[0] === "A" ? ["check", "Ask us first"] : rs.status === "conditional" ? VIN : YES,
        coding: !live(menu) ? NO : menu.some || i7 === IDRIVE6_ONLY ? SOME : menu.status === "conditional" ? VIN : YES,
        apps: !live(menu) || menu.some || i7 === IDRIVE6_ONLY ? NO : i7 ? ["check", "iDrive 7 only"] : menu.status === "conditional" ? VIN : YES,
        notes: [...new Set([live(rs) ? rs.note : live(menu) ? menu.note || (rs && rs.note) : code === "EV" ? "" : "BMW locked the coding on these.",
          live(menu) && i7 && iDriveNote(i7)])].filter(Boolean),
      };
    });
    // The versions with the long curved screen, unless that model is already in the list
    const curved = rows.filter((x) => CURVED_SCREEN[x.code]), locked = out.some((x) => x.coding === NO && x.apps === NO && x.remote === NO);
    if (curved.length && !locked) {
      const cs = curved.map((x) => CURVED_SCREEN[x.code]), apps = cs.some((c) => c.apps);
      out.push({ code: curved.every((x) => NEXT_MODEL.has(x.code)) ? "" : [...new Set(curved.flatMap((x) => x.code.replace(/ .*/, "").split("/")))].join(" / "), name: curved.every((x) => NEXT_MODEL.has(x.code)) ? "Newer model" : "With the curved screen", trims: "", was: [...new Set(out.flatMap((x) => x.trims.split(", ")))].filter(Boolean).join(", "), from: Math.min(...cs.map((c) => year(c.from))), to: 0,
        remote: NO, coding: NO, apps: apps ? VIN : NO, notes: ["Has one long curved screen (iDrive 8 or newer). BMW locked the coding."] });
    }
    return { model, rows: out };
  });
}

function renderCars() {
  const root = $("cars-list");
  if (!root) return;
  const list = carList(), slug = (m) => `bmw-${m.toLowerCase().replace(/bmws?|toyota/g, "").trim().replace(/\s+/g, "-")}`.replace("bmw-supra", "toyota-supra");
  const full = (m) => (/BMW|Toyota/.test(m) ? m : `BMW ${m}`);
  const cell = ([kind, text], label) => `<td data-label="${label}"><span class="can can-${kind}">${text}</span></td>`;
  setHtml($("cars-jump"), list.map(({ model }) => `<a href="#${slug(model)}">${esc(model.replace("Toyota ", "").replace("Electric BMWs", "Electric"))}</a>`).join(""));
  setHtml(root, `
    <table class="fits">
      <thead><tr><th scope="col">Model</th><th scope="col"><a href="remote-start.html">Remote start</a></th><th scope="col"><a href="coding-menu.html">Coding</a></th><th scope="col"><a href="idrive-apps.html">iDrive Apps</a></th></tr></thead>
      ${list.map(({ model, rows }) => {
        const shared = rows.length > 1 ? rows[0].notes.filter((n) => rows.every((r) => r.notes.includes(n))) : [];
        return `<tbody id="${slug(model)}" data-model="${esc(full(model))}">
        <tr class="fits-model"><th colspan="4" scope="rowgroup"><h3>${esc(full(model))}</h3></th></tr>
        ${rows.map((r) => `<tr data-from="${r.from}" data-to="${r.to}"${r.was ? ` data-trims="${esc(r.was)}"` : ""}>
          <th scope="row"><b>${esc([r.name, r.code].filter(Boolean).join(" · ") || full(model))}</b>${r.from ? ` <span class="fits-years">${r.to === r.from ? r.from : r.to ? `${r.from}–${r.to}` : `${r.from} on`}</span>` : ""}
            ${r.trims ? `<small>${esc(r.trims)}</small>` : ""}${r.notes.filter((n) => !shared.includes(n)).map((n) => `<small class="fits-note">${esc(n)}</small>`).join("")}</th>
          ${cell(r.remote, "Remote start")}${cell(r.coding, "Coding")}${cell(r.apps, "iDrive Apps")}</tr>`).join("")}
        ${shared.map((n) => `<tr class="fits-shared"><td colspan="4">${esc(n)}</td></tr>`).join("")}</tbody>`;
      }).join("")}
    </table>`);

  setHtml($("cars-dash"), dashPictures(false));

  // Search: "330i", "G20", "X5 2020", "3 series wagon"
  const box = $("carSearch"), none = $("carNone");
  if (!box) return;
  const split = (s) => s.toLowerCase().replace(/[xs]drive ?/g, " ").replace(/\b(x\d)m\b/g, "$1 m").replace(/(\d)series/g, "$1 series").split(/[^a-z0-9]+/).filter(Boolean);
  const groups = [...root.querySelectorAll("tbody")].map((el) => ({ el, model: el.dataset.model.toLowerCase(), rows: [...el.querySelectorAll("tr[data-from]")].map((tr) => {
    const name = tr.querySelector("b").textContent;
    return { tr, from: +tr.dataset.from, to: +tr.dataset.to || 9999,
      words: split(`${el.dataset.model} ${name} ${/^facelift/i.test(name) ? "lci" : ""} ${tr.dataset.trims || ""} ${[...tr.querySelectorAll("th small:not(.fits-note)")].map((s) => s.textContent).join(" ")}`) };
  }) }));
  const tip = $("carTip");
  const filter = () => {
    const said = split(box.value);
    const years = said.filter((w) => /^20[12]\d$/.test(w)).map(Number), words = said.filter((w) => !/^20[12]\d$/.test(w));
    // Diesels and plug-in hybrids ("320d", "330e", "X5 30d") aren't written in the list, but the number gives the model
    const fuel = (w) => /^m?[13-8]?\d\d(d|e)$/.test(w);
    const other = (w, model) => (fuel(w) || w === "318i") && (/^m?\d{3}/.test(w) ? model.startsWith(`bmw ${w.match(/\d/)[0]} series`) : /^bmw x\d$/.test(model));
    const exact = (r, g) => words.every((w) => r.words.includes(w) || other(w, g.model));
    const starts = (r) => words.every((w) => r.words.some((x) => x.startsWith(w)));
    tip.textContent = [words.some(fuel) ? "Remote start is for petrol cars only, so a diesel or plug-in hybrid can't have it." : "",
      years.some((y) => y > 2020) ? "If yours was built in March 2021 or later, we check the VIN before we say yes." : ""].filter(Boolean).join(" ");
    tip.hidden = !tip.textContent;
    const inYear = (r) => years.every((y) => !r.from || (y >= r.from && y <= r.to));
    const all = groups.flatMap((g) => g.rows.map((r) => [r, g]));
    const match = all.some(([r, g]) => exact(r, g)) ? exact : starts;
    let shown = 0;
    for (const g of groups) {
      let any = 0;
      for (const r of g.rows) { const ok = match(r, g) && inYear(r); r.tr.hidden = !ok; any += ok; }
      g.el.hidden = !any;
      shown += any;
    }
    none.hidden = shown > 0;
    root.hidden = !shown;
    if (!shown) tip.hidden = true;
    $("cars-jump").hidden = said.length > 0;
  };
  box.addEventListener("input", filter);
  box.form.addEventListener("submit", (e) => { e.preventDefault(); box.blur(); });
  if (box.value) filter(); // the browser put their search back after Back or a reload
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
  if (!window.HTMLDialogElement || !document.querySelector(ZOOM)) return;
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
      m.poster = src.poster || src.dataset.poster || "";
      m.src = src.currentSrc || src.querySelector("source").src;
      m.setAttribute("aria-label", src.getAttribute("aria-label") || "");
      const t = src.currentTime; // carry on from where the clip on the page is
      if (t) m.addEventListener("loadedmetadata", () => { m.currentTime = t; }, { once: true });
      if (reduce.matches) m.controls = true; else m.autoplay = true;
    } else {
      m = new Image();
      m.alt = src.alt;
      m.src = src.currentSrc || src.src; // already on screen, so it shows straight away
      const big = bigVersion(el, src);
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

  // The sharpest copy worth loading for this screen: an AVIF if the page is showing one, or the linked JPEG
  function bigVersion(el, img) {
    const name = (img.getAttribute("src") || "").match(/media\/(.+?)(?:-sm)?\.jpg$/)?.[1];
    const widths = SIZES[name]?.[2] || [];
    const avif = [...document.images].some((i) => i.currentSrc.endsWith(".avif")); // this browser can show them
    if (!widths.length || !avif) return el.getAttribute("href");
    const need = frame(ratioOf(el)).width * devicePixelRatio;
    return `media/${name}-${widths.find((w) => w >= need) || widths.at(-1)}.avif`;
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
    if (lifted) lifted.style.visibility = ""; // before closing, so the keyboard goes back to this photo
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
updateQuoteLinks();
if (!PRERENDER) {
  askInText();
  rememberSource();
  showPickCount();
  addEventListener("pageshow", showPickCount); // coming back with the Back button
  liteYouTube();
  compareStyles();
  revealOnScroll();
  smoothFaq();
  zoomGallery();
  lazyClips();
  prefetchLinks();
  openLinkedRow();
  addEventListener("hashchange", openLinkedRow);
}
