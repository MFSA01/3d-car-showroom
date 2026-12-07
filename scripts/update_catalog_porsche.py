"""Replace the Toyota Supra A80 catalog entry with the Porsche 911 Turbo S.

Run after scripts/porsche_prepare.py has produced
public/models/911/porsche_911_turbo_s.glb.

The 911 is an integrated show-car GLB (its wheels, brakes and bumpers are part
of the body), so it exposes only the paint, wheel-colour and lighting
categories. Body-kit / spoiler / mirror categories are hidden via `categories`.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src/data/carCatalog.json"

data = json.loads(CATALOG.read_text(encoding="utf-8"))

porsche = {
    "id": "porsche_911_turbo_s",
    "name": "Porsche 911 Turbo S",
    "manufacturer": "Porsche",
    "baseModel": "/models/911/porsche_911_turbo_s.glb",
    "thumbnail": "/models/911/thumbnail.webp",
    "defaultBodyColor": "#c9ced6",
    "categories": ["wheels", "paint", "lights"],
    "wheelPositions": [
        [-0.78, 0.3426, 1.2531],
        [0.78, 0.3426, 1.2531],
        [-0.785, 0.3473, -1.1991],
        [0.785, 0.3473, -1.1991],
    ],
    "wheelSetup": {
        "scale": [1, 1, 1],
        "rotation": [0, 0, 0],
        "mirrorAxis": "y",
    },
    "parts": {},
    "defaults": {
        "bodyColor": "#c9ced6",
        "paintType": "metallic",
        "windowTint": 0.42,
        "wheelColor": "#23262b",
        "headlightsOn": True,
        "underglowOn": False,
        "underglowColor": "#00e5ff",
        "environmentPreset": "city",
        "equippedParts": {},
    },
    "credits": {
        "model": "Porsche 911 Turbo S",
        "author": "3D Cars Studio",
        "license": "CC BY-NC-SA 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
        "url": "https://sketchfab.com/3d-models/porsche-911-turbo-s-081cf9a708bb4b8b8f14d55b56ffdfe9",
        "notes": "Integrated show-car model; normalized scale/orientation and runtime paint, glass, light and rim tuning.",
    },
}

# Drop Supra / any previous Porsche entry and insert the new car after the R34.
kept = [c for c in data if c["id"] not in ("toyota_supra_a80", "porsche_911_turbo_s")]
r34_index = next((i for i, c in enumerate(kept) if c["id"] == "nissan_gtr_r34"), len(kept) - 1)
kept.insert(r34_index + 1, porsche)

CATALOG.write_text(json.dumps(kept, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("updated", CATALOG, "->", [c["id"] for c in kept])
