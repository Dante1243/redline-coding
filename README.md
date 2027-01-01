# Redline Coding: BMW Coding Services Perth

Static site for Redline Coding. It's hosted on GitHub Pages.

## Pages
- `index.html`: home page with the service cards, how it works and the general FAQ
- `remote-start.html`, `coding-menu.html`: one page per service, each with an eligibility checker and FAQ
- `idrive-apps.html`: iDrive 7 apps install (no checker: the car is confirmed from its VIN). The app clips are `media/app-*.mp4` with `app-*.jpg` posters, made from the apps' GIFs (the GIFs stay out of git). E85, Virtual Dyno, Live Data and Service were recorded from the apps' demo mode in the IDriveApps emulator (`kit/tools/emu.js`)
- `custom-coding.html`: retrofits, option code (FA) changes, VO and FDL coding, backups and FSC checks, quoted per car. Its button opens the quote page with "Custom coding" ticked (`?other=1`).
- `heated-seats.html`: redirects to the Coding Menu (automatic heated seats is now a menu feature)
- `404.html`: branded "page not found" page (GitHub Pages serves it for any missing URL)
- `sitemap.xml`: page list for Google Search Console
- `enquire.html`: the "Get a quote" page. Customers tick services and Coding Menu features, see an itemised total and send it. Links can preselect items: `?pick=remote-start&f=heated-seats`, `?f=adv,cluster` (menu features), `?other=1`.

## Shared files
- `services.js`: the list of services (name, price, time, which checker questions). The home cards, menu, quote page rows and footer links are built from it.
  `MOBILE_MIN` is the least a mobile visit costs ($50): the quote page tops small mobile jobs up to it. The amount is also written out in the pages and `terms.html`, so search for "$50" if it changes.
- `vehicles.js`: eligible vehicles for each service. `first` and `last` are the build months of that version, written "2020-06" (a car picked with a build date outside them gets "Car and build date don't match"), `firstGen` means no older version of that model exists, `onCar` means we can only tell once connected to the car, `noApps` hides the iDrive Apps suggestion.
- `app.js`: nav, footer, eligibility checker, pricing and the quote page. Quotes are emailed through [FormSubmit](https://formsubmit.co), and customers get an automatic confirmation with the same itemised total. If sending fails, the page shows a link that opens an email with the whole quote filled in. Analytics events: `quote_review`, `generate_lead`, `quote_failed`.
- `photos.js`: the size of each photo and which sharp versions it has. Made by `tools/photos.py`, don't edit it by hand.
- `styles.css`: all styling

## What the site remembers
Kept in the browser until the tab closes (`sessionStorage`), and never sent unless they send a quote:
- `rc-picks`: services and features ticked so far. It shows as the number on "Get a quote", and the quote page starts with them ticked.
- `rc-car`, `rc-checker`: the car they checked and the results. Fills in the other checker and the car on the quote page. If they type a different car on the quote page, the email names the car each result was for.
- `rc-draft`: what they've typed on the quote page (not the terms tick).
- `rc-sent`: the quote they just sent, so the thank-you page survives a reload or a lost signal. The lead is counted in Analytics once.
- `rc-source`: the site or app they came from (or the `utm_source` in the link). It's the "Came from" row in the quote email.

## Links worth sharing
- `coding-menu.html#start-stop` opens that feature (any feature id from `services.js`)
- `coding-menu.html#cluster-styles`: the drag-to-compare cluster photos
- `enquire.html?pick=remote-start&f=heated-seats,cluster`: a ready-made quote

## Static copies for search engines
The nav, footer, home service cards, bundle banners, Coding Menu list and Cars we code lists are built by `app.js`. Each page also keeps a saved copy of them between `<!--prerender:...-->` markers, so search engines and AI tools that don't run JavaScript still see the links and content. `app.js` replaces them on load, so they never show stale prices to customers.

After changing `services.js`, `vehicles.js`, `app.js` or a page, run `powershell -File tools\prerender.ps1` before committing. It refreshes those copies (using Edge or Chrome in the background, about 7 seconds), adds a version to the script and style links (`app.js?v=1a2b3c4d`) so returning visitors never get old files, and sets each page's `<lastmod>` date in `sitemap.xml`.

## Adding a Coding Menu feature
Add an entry to `FEATURES` in `services.js` (id, group, name, price, icon, needs, desc, and optionally note, img, addOn, noDeal). It appears on the home page card, the Coding Menu, the checker and the quote page automatically.

## Adding a new service
1. In `vehicles.js`, add a vehicle list, e.g. `const MY_FEATURE_VEHICLES = { "BMW": { ... } };`
2. In `services.js`, add an entry with `name`, `short`, `page`, `price`, `time`, `icon`, `checks` and `vehicles`. Add `addOn: { with: "<other-slug>", price: N }` to make it cheaper when booked with another service. The bundle banner, form price and emails update automatically.
3. Copy `remote-start.html` to the new `page` name. Set `<body data-service="...">` to the new slug and rewrite the hero, features, pricing and FAQ text.
4. Optionally add a link-preview image at `media/og-<slug>.jpg` and point the page's `og:image` at it.

## Photos
All photos live in `media/`. Most have:
- `name-800.avif`, `name-1400.avif`, `name-2400.avif`: sharp versions made straight from the phone originals, with the phone's full colours. The browser picks the size it needs, and full-screen view uses the biggest one that helps.
- `name.jpg`: for old browsers and search engines, and `name-sm.jpg`: the thumbnail in menu and quote rows (360px wide).

To add or replace a photo, add it to `tools/photos.json` (which original in the Media folder, and where to crop), then run `py tools/photos.py name`. It makes the AVIF files, a `name.jpg` if there isn't one, and updates `photos.js`. Then run the prerender step above.
- Service cards and page heroes use the `img` set on each service in `services.js`.
- Coding Menu rows use the `img` list on each feature. Features without a photo show their icon.
- Don't remake `rs-cluster`, `home-waze-cluster` or `app-waze-cluster` from the originals: they were edited by hand (glare removed, street names blurred).
