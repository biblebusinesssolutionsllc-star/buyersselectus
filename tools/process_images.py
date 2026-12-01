"""Convert raw downloads in incoming-images/ into web-ready WebP files under images/.

- Each raw file must be named with its target stem (any extension), e.g.
  incoming-images/kitchen-01-stanley-quencher-ash.png -> images/products/kitchen-01-stanley-quencher-ash.webp
- Resizes to max 1200px on the long edge, encodes WebP, steps quality down until <= 300 KB.
- Writes images/manifest.json with width/height for every image (used by build.js for layout-stable <img> tags).
Run: python3 tools/process_images.py
"""
import json
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "incoming-images"
OUT = ROOT / "images"
MAX_EDGE = 1200
MAX_BYTES = 300 * 1024

TARGETS = {
    "kitchen-01-stanley-quencher-ash": "products",
    "kitchen-02-ninja-air-fryer-pro-af141": "products",
    "kitchen-03-kitchenaid-artisan-ksm150ps": "products",
    "automotive-01-rainx-810363": "products",
    "automotive-02-noco-boost-plus-gb40": "products",
    "automotive-03-garmin-dash-cam-mini-3": "products",
    "fashion-01-adidas-velour-tracksuit": "products",
    "fashion-02-adidas-samba-og": "products",
    "luxury-01-lv-neverfull-mm": "products",
    "luxury-02-gucci-sukey-hobo": "products",
    "hero-flatlay": "banners",
    "kitchen-cooking": "banners",
    "automotive-road-trip": "banners",
    "fashion-sneaker-street": "banners",
    "luxury-handbag": "banners",
}


def convert(src: pathlib.Path, dest: pathlib.Path):
    im = Image.open(src)
    im.load()
    has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    if has_alpha:
        # Flatten transparent product cut-outs onto white so they match the site's white frames.
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert("RGB")
    dest.parent.mkdir(parents=True, exist_ok=True)
    # Step quality down first; if a very detailed photo is still too big, shrink the dimensions too.
    for edge in (MAX_EDGE, 1000, 800):
        sized = im.copy()
        sized.thumbnail((edge, edge), Image.LANCZOS)
        for q in (82, 75, 68, 60, 52):
            sized.save(dest, "WEBP", quality=q, method=6)
            if dest.stat().st_size <= MAX_BYTES:
                return sized.size, q
    return sized.size, q


def main():
    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    found = {p.stem: p for p in SRC.glob("*") if p.is_file()} if SRC.exists() else {}
    unknown = sorted(set(found) - set(TARGETS))
    if unknown:
        print("Unrecognised files (not processed):", ", ".join(unknown))
    for stem, folder in TARGETS.items():
        src = found.get(stem)
        if not src:
            print(f"MISSING  {stem}")
            continue
        rel = f"{folder}/{stem}.webp"
        try:
            (w, h), q = convert(src, OUT / rel)
        except Exception as e:  # unreadable/corrupt download
            print(f"FAILED   {stem}: {e}")
            continue
        manifest[rel] = {"width": w, "height": h}
        print(f"OK       {rel}  {w}x{h}  q{q}  {(OUT / rel).stat().st_size // 1024} KB")
    OUT.mkdir(exist_ok=True)
    manifest_path.write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")


if __name__ == "__main__":
    sys.exit(main())
