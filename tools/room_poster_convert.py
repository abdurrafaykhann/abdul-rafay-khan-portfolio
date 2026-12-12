"""Convert the photographed opening shots into public/room/*.webp."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
src = root / "tools" / ".poster"
out = root / "public" / "room"
for name, q in (("poster-desktop", 80), ("poster-mobile", 78)):
    im = Image.open(src / f"{name}.png").convert("RGB")
    im.save(out / f"{name}.webp", "WEBP", quality=q, method=6)
    print(name, im.size, (out / f"{name}.webp").stat().st_size // 1024, "KB")
