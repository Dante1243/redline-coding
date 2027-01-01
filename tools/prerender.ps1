# Saves a static copy of the parts app.js builds (nav, footer, breadcrumbs, service cards, car checker, menu, cars lists) into each page,
# so search engines and AI tools that don't run JavaScript still see them. app.js updates them on load if anything has changed.
# Then tags each script and style link with a code from that file's content (app.js?v=1a2b3c4d), so a browser never mixes
# a new page with an old saved script, and sets each sitemap.xml <lastmod> to the date its page last changed.
# Run after changing services.js, vehicles.js, app.js or a page:  powershell -File tools\prerender.ps1

$ErrorActionPreference = "Stop"
$site = Split-Path $PSScriptRoot -Parent
$utf8 = New-Object Text.UTF8Encoding $false
$pages = "index", "remote-start", "coding-menu", "idrive-apps", "custom-coding", "cars", "enquire", "privacy", "terms"

$browser = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
             "$env:ProgramFiles\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw "Needs Microsoft Edge or Google Chrome installed." }
$work = Join-Path $env:TEMP "redline-prerender-$([guid]::NewGuid().ToString('N').Substring(0, 8))" # a new folder each run, so two runs can't clash
New-Item -ItemType Directory $work | Out-Null

# The page as the browser sees it after app.js has run. Network is blocked so Analytics doesn't count a visit,
# and reduced motion stops app.js adding its scroll-reveal classes. Starts one page; they all run at the same time.
function Start-Render($page) {
  $url = ([Uri](Join-Path $site "$page.html")).AbsoluteUri + "#prerender" # tells app.js to leave out what it adds for a live visitor
  $flags = "--headless --disable-gpu --no-first-run --user-data-dir=`"$work\$page`" " +
           "`"--host-resolver-rules=MAP * ~NOTFOUND`" --force-prefers-reduced-motion --dump-dom $url"
  Start-Process -FilePath $browser -ArgumentList $flags -RedirectStandardOutput "$work\$page.html" -RedirectStandardError "$work\$page.log" -NoNewWindow
}

# The browser can still be writing after its first process has ended, so wait until the file is let go and complete
function Read-Rendered($page) {
  for ($try = 0; $try -lt 600; $try++) {
    try {
      $stream = [IO.File]::Open("$work\$page.html", "Open", "Read", "None")
      $reader = New-Object IO.StreamReader $stream, $utf8
      $html = $reader.ReadToEnd()
      $reader.Dispose()
      if ($html.TrimEnd().EndsWith("</html>")) { return $html }
    } catch [IO.IOException] { }
    Start-Sleep -Milliseconds 100
  }
  throw "$page.html didn't finish loading in the browser"
}

foreach ($page in $pages) { Start-Render $page }

foreach ($page in $pages) {
  $file = Join-Path $site "$page.html"
  $source = [IO.File]::ReadAllText($file, $utf8)
  $rendered = Read-Rendered $page
  $updated = [regex]::Replace($source, '<!--prerender:([\w-]+)-->([\s\S]*?)<!--/prerender:\1-->', {
    param($m)
    $id = $m.Groups[1].Value
    $open = [regex]::Match($m.Groups[2].Value, '^\s*<div[^>]*>').Value
    $built = [regex]::Match($rendered, "<!--prerender:$id-->([\s\S]*?)<!--/prerender:$id-->")
    if (-not $built.Success) { throw "$page.html: app.js output for '$id' not found" }
    # app.js either fills the placeholder (it's still there) or replaces it outright (nav, footer)
    $inner = [regex]::Match($built.Groups[1].Value, "^\s*<div[^>]*\bid=`"$id`"[^>]*>([\s\S]*)</div>\s*$")
    $html = if ($inner.Success) { $inner.Groups[1].Value } else { $built.Groups[1].Value }
    "<!--prerender:$id-->$open$html</div><!--/prerender:$id-->"
  })
  if ($updated -ne $source) {
    [IO.File]::WriteAllText($file, $updated, $utf8)
    Write-Host "updated $page.html"
  }
}
Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue

# app.js?v=...: changes only when the file does
$tags = @{}
foreach ($name in "styles.css", "vehicles.js", "services.js", "photos.js", "app.js") {
  $tags[$name] = (Get-FileHash (Join-Path $site $name) -Algorithm SHA256).Hash.Substring(0, 8).ToLower()
}
foreach ($file in Get-ChildItem $site -Filter *.html) {
  $source = [IO.File]::ReadAllText($file.FullName, $utf8)
  $tagged = [regex]::Replace($source, '(href|src)="(styles\.css|vehicles\.js|services\.js|photos\.js|app\.js)(\?v=\w+)?"', {
    param($m)
    '{0}="{1}?v={2}"' -f $m.Groups[1].Value, $m.Groups[2].Value, $tags[$m.Groups[2].Value]
  })
  if ($tagged -ne $source) {
    [IO.File]::WriteAllText($file.FullName, $tagged, $utf8)
    Write-Host "tagged $($file.Name)"
  }
}

# sitemap lastmod: today for pages with uncommitted changes, otherwise the date of their last commit
$sitemapFile = Join-Path $site "sitemap.xml"
$sitemap = [IO.File]::ReadAllText($sitemapFile, $utf8)
$today = Get-Date -Format "yyyy-MM-dd"
$sitemap = [regex]::Replace($sitemap, '<url><loc>https://redlinecoding\.com\.au/([^<]*)</loc>(<lastmod>[^<]*</lastmod>)?</url>', {
  param($m)
  $name = if ($m.Groups[1].Value) { $m.Groups[1].Value } else { "index.html" }
  $changed = git -C $site status --porcelain -- $name
  $date = if ($changed) { $today } else { git -C $site log -1 --format=%cs -- $name }
  "<url><loc>https://redlinecoding.com.au/$($m.Groups[1].Value)</loc><lastmod>$date</lastmod></url>"
})
[IO.File]::WriteAllText($sitemapFile, $sitemap, $utf8)
Write-Host "sitemap.xml dates set"
