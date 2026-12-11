# Redline Coding: BMW Coding Services Perth

Static site for Redline Coding. It's hosted on GitHub Pages.

## Pages
- `index.html`: home page with the service cards, how it works and the general FAQ
- `remote-start.html`, `coding-menu.html`: one page per service, each with an eligibility checker and FAQ
- `idrive-apps.html`: iDrive 7 apps install (no checker: the car is confirmed from its VIN). The app clips are `media/app-*.mp4` with `app-*.jpg` posters, made from the apps' GIFs (the GIFs stay out of git). E85, Virtual Dyno, Live Data and Service were recorded from the apps' demo mode in the IDriveApps emulator (`kit/tools/emu.js`)
- `heated-seats.html`: redirects to the Coding Menu (automatic heated seats is now a menu feature)
- `404.html`: branded "page not found" page (GitHub Pages serves it for any missing URL)
- `sitemap.xml`: page list for Google Search Console
- `enquire.html`: the "Get a quote" page. Customers tick services and Coding Menu features, see an itemised total and send it. Links can preselect items: `?pick=remote-start,heated-seats`, `?f=adv,cluster` (menu features), `?other=1`.

## Shared files
- `services.js`: the list of services (name, price, time, which checker questions). The home cards, menu, quote page rows and footer links are built from it.
- `vehicles.js`: eligible vehicles for each service
- `app.js`: nav, footer, eligibility checker, pricing and the quote page. Quotes are emailed through [FormSubmit](https://formsubmit.co), and customers get an automatic confirmation with the same itemised total.
- `styles.css`: all styling

## Static copies for search engines
The nav, footer, home service cards, bundle banners, Coding Menu list and Cars we code lists are built by `app.js`. Each page also keeps a saved copy of them between `<!--prerender:...-->` markers, so search engines and AI tools that don't run JavaScript still see the links and content. `app.js` replaces them on load, so they never show stale prices to customers.

After changing `services.js`, `vehicles.js`, `app.js` or a page, run `powershell -File tools\prerender.ps1` before committing. It refreshes those copies (using Edge or Chrome in the background) and sets each page's `<lastmod>` date in `sitemap.xml`.

## Adding a Coding Menu feature
Add an entry to `FEATURES` in `services.js` (id, group, name, price, icon, needs, desc, and optionally note, img, addOn, noDeal). It appears on the home page card, the Coding Menu, the checker and the quote page automatically.

## Adding a new service
1. In `vehicles.js`, add a vehicle list, e.g. `const MY_FEATURE_VEHICLES = { "BMW": { ... } };`
2. In `services.js`, add an entry with `name`, `short`, `page`, `price`, `time`, `icon`, `checks` and `vehicles`. Add `addOn: { with: "<other-slug>", price: N }` to make it cheaper when booked with another service. The bundle banner, form price and emails update automatically.
3. Copy `remote-start.html` to the new `page` name. Set `<body data-service="...">` to the new slug and rewrite the hero, features, pricing and FAQ text.
4. Optionally add a link-preview image at `media/og-<slug>.jpg` and point the page's `og:image` at it.

## Photos
All photos live in `media/`. Each has a full-size version (`name.jpg`, about 1400px wide) and, for menu and quote rows, a thumbnail (`name-sm.jpg`, 360px wide).
- Service cards and page heroes use the `img` set on each service in `services.js`.
- Coding Menu rows use the `img` list on each feature. Features without a photo show their icon.
- To swap a photo, replace the file with one of the same name and shape.
