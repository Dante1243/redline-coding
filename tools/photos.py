"""Makes the sharp AVIF versions of the site's photos from the full-size phone originals.

    python tools/photos.py            every photo in tools/photos.json
    python tools/photos.py rs-cluster only the ones named

Each photo in photos.json has the original it comes from (inside the Media folder) and where to crop it:
  "crop": [left, top, width, height]   in the original's pixels
  "quad": [[x,y] x4]                   instead of crop: top-left, top-right, bottom-left, bottom-right corners,
                                       for photos lined up with each other (the cluster styles)
  "srgb": true                         for a photo in normal colours, not from the phone
It writes media/<name>-<width>.avif in a few sizes, and the list in photos.js that app.js builds the pages from.
The phone's wide colours (Display P3) are kept. media/<name>.jpg stays as the copy for old browsers and search engines,
and is made here (in normal colours) if there isn't one yet.
Needs ffmpeg. The originals aren't in this repo, so photos whose original is missing are skipped.
"""
import json, re, subprocess, sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
ORIGINALS = SITE.parent.parent / "Media"
WIDTHS = [800, 1400, 2400]
QUALITY = 15  # lower is better quality and a bigger file
TAG = "setparams=range=pc:color_primaries={}:color_trc=iec61966-2-1:colorspace={}"


def sizes(width):
    """The widths to make: never bigger than the original crop."""
    out = [w for w in WIDTHS if w < width * 0.9]
    return out + [min(width, WIDTHS[-1]) // 2 * 2] if width < WIDTHS[-1] * 1.1 else WIDTHS


def frame(p):
    if "quad" in p:
        w, h = p["size"]
        points = ":".join(f"{v:.2f}" for xy in p["quad"] for v in xy)
        return f"perspective={points}:interpolation=cubic:sense=source", w, h
    x, y, w, h = p["crop"]
    return f"crop={w}:{h}:{x}:{y}", w, h


recipes = json.loads((SITE / "tools/photos.json").read_text(encoding="utf-8"))
only = set(sys.argv[1:])
listing = {}
for name, p in recipes.items():
    shape, w, h = frame(p)
    colours = "bt709" if p.get("srgb") else "smpte432"  # normal, or the phone's Display P3
    widths = sizes(w)
    listing[name] = [w, h, widths]
    source = ORIGINALS / p["from"]
    if only and name not in only:
        continue
    if not source.exists():
        print(f"skipped {name}: {source} not found")
        continue
    total = 0
    for width in widths:
        out = SITE / f"media/{name}-{width}.avif"
        height = round(width * h / w / 2) * 2
        subprocess.run(["ffmpeg", "-v", "fatal", "-y", "-i", str(source), "-frames:v", "1", "-map_metadata", "-1",
                        "-vf", f"{shape},scale={width}:{height}:flags=lanczos,format=yuv444p10le,{TAG.format(colours, 'bt470bg')}",
                        "-c:v", "libaom-av1", "-still-picture", "1", "-crf", str(QUALITY), "-cpu-used", "3", str(out)], check=True)
        total += out.stat().st_size
    print(f"{name}: {', '.join(map(str, widths))} ({total // 1024} KB)")

    jpg = SITE / f"media/{name}.jpg"
    if not jpg.exists():
        subprocess.run(["ffmpeg", "-v", "fatal", "-y", "-i", str(source), "-frames:v", "1", "-map_metadata", "-1",
                        "-vf", f"{shape},scale=1400:{round(1400 * h / w / 2) * 2}:flags=lanczos,format=gbrp16le,{TAG.format(colours, 'gbr')},"
                               "zscale=p=bt709:t=iec61966-2-1:m=gbr,format=gbrp,format=yuvj444p",
                        "-q:v", "3", str(jpg)], check=True)
        print(f"{name}.jpg made")


def jpeg_size(path):
    b, i = path.read_bytes(), 2
    while b[i + 1] not in (0xC0, 0xC1, 0xC2):
        i += 2 + int.from_bytes(b[i + 2:i + 4], "big")
    return int.from_bytes(b[i + 7:i + 9], "big"), int.from_bytes(b[i + 5:i + 7], "big")


# The other photos app.js uses only have a JPEG: list their size too, so the page leaves the right space for them
used = set(re.findall(r'"((?:feat|card|rs|hs)-[\w-]+)"', (SITE / "services.js").read_text(encoding="utf-8")))
for name in sorted(used - set(listing)):
    listing[name] = [*jpeg_size(SITE / f"media/{name}.jpg"), []]

rows = ",\n".join(f"  {json.dumps(n)}: {json.dumps(v)}" for n, v in listing.items())
(SITE / "photos.js").write_text(
    "// Made by tools/photos.py, don't edit by hand. name: [width, height, [widths of its sharp AVIF versions]]\n"
    f"const PHOTOS = {{\n{rows},\n}};\n", encoding="utf-8", newline="\n")
