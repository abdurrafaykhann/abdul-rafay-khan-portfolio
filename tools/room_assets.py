"""Build the shippable assets for the 3D room hero into public/room/.

Usage (from the project root):
    tools/.venv/Scripts/python tools/room_assets.py

Reads the original Poly Haven downloads (CC0) from tools/room-src/ (git-ignored,
re-downloadable, see components/three/room/ASSETS.md) and the PBR textures from
public/_room-preview/tex, then writes smaller copies:
  - model textures resized to at most 512 px (jpg quality 80)
  - models whose textures are replaced in code (the desk) get 16 px stand-ins
  - PBR textures for the desk, floor resized to 512 px
Geometry (.gltf / .bin) is copied unchanged.
"""

import json
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "room-src"
PREVIEW = ROOT / "public" / "_room-preview"
OUT = ROOT / "public" / "room"

MODELS = {
    # id: max texture size
    "painted_wooden_table": 16,  # re-skinned with wood_table_001 in code
    "television_02": 512,
    "desk_lamp_arm_01": 512,
    "potted_plant_02": 512,
    "modern_arm_chair_01": 512,
    "alarm_clock_01": 512,
    "sofa_02": 512,
    "modern_coffee_table_01": 512,
}
PBR = ["wood_table_001", "dark_wooden_planks"]
PBR_SIZE = 512


def shrink(src: Path, dst: Path, size: int) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src)
    im.thumbnail((size, size), Image.LANCZOS)
    if src.suffix.lower() in (".jpg", ".jpeg"):
        im.convert("RGB").save(dst, "JPEG", quality=80, optimize=True)
    else:
        im.save(dst, optimize=True)


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    total = 0
    for mid, size in MODELS.items():
        src = SRC / mid
        if not src.exists():
            sys.exit(f"missing {src}: download the model from polyhaven.com first")
        for f in src.rglob("*"):
            if not f.is_file():
                continue
            rel = f.relative_to(src)
            dst = OUT / "models" / mid / rel
            if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
                shrink(f, dst, size)
            else:
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, dst)
            total += dst.stat().st_size
        # sanity: every image the glTF names must exist
        g = json.loads((OUT / "models" / mid / f"{mid}_1k.gltf").read_text())
        for im in g.get("images", []):
            assert (OUT / "models" / mid / im["uri"]).exists(), (mid, im["uri"])
    for pid in PBR:
        for f in (PREVIEW / "tex" / pid).glob("*.jpg"):
            dst = OUT / "tex" / pid / f.name
            shrink(f, dst, PBR_SIZE)
            total += dst.stat().st_size
    photo = PREVIEW / "photo-frame.webp"
    shutil.copy2(photo, OUT / "photo-frame.webp")
    total += (OUT / "photo-frame.webp").stat().st_size
    print(f"public/room: {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
