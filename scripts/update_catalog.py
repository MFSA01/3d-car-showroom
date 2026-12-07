"""Update carCatalog.json with the modular R34 kit metadata."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src/data/carCatalog.json"
data = json.loads(CATALOG.read_text(encoding="utf-8"))

def part(pid, name, url, pos, thumb=None):
    return {
        "id": pid,
        "name": name,
        "url": url,
        "position": [round(v, 4) for v in pos],
        "rotation": [0, 0, 0],
        "scale": [1, 1, 1],
        "thumbnail": thumb,
    }

r34 = next(c for c in data if c["id"] == "nissan_gtr_r34")
r34.update(
    {
        "baseModel": "/models/r34/base_body.glb",
        "thumbnail": "/models/r34/thumbnail.webp",
        "defaultBodyColor": "#1e5bd6",
        "brakeKit": "/models/r34/brake_kit.glb",
        "wheelPositions": [
            [-0.709, 0.3236, 1.377],
            [0.709, 0.3236, 1.377],
            [-0.709, 0.3236, -1.284],
            [0.709, 0.3236, -1.284],
        ],
        "wheelSetup": {
            "scale": [1, 1, 1],
            "rotation": [0, 0, 0],
            "mirrorAxis": "y",
        },
        "parts": {
            "frontBumper": [
                part("fb_stock", "Stock Bumper", "/models/r34/fb_stock.glb", (0, 0.4009, 1.9752), "/models/r34/thumbs/fb_stock.webp"),
                part("fb_vertex", "Vertex Aero", "/models/r34/fb_vertex.glb", (0, 0.4009, 1.9752), "/models/r34/thumbs/fb_vertex.webp"),
                part("fb_nismo", "Nismo Z-Tune", "/models/r34/fb_nismo.glb", (0, 0.4009, 1.9752), "/models/r34/thumbs/fb_nismo.webp"),
            ],
            "rearBumper": [
                part("rb_stock", "Stock Rear Bumper", "/models/r34/rb_stock.glb", (0, 0.464, -1.9083), "/models/r34/thumbs/rb_stock.webp"),
                part("rb_diffuser", "Carbon Diffuser", "/models/r34/rb_diffuser.glb", (0, 0.464, -1.9083), "/models/r34/thumbs/rb_diffuser.webp"),
            ],
            "sideSkirt": [
                part("ss_stock", "Stock Side Skirt", "/models/r34/ss_stock.glb", (0, 0.3635, 0.0232), "/models/r34/thumbs/ss_stock.webp"),
                part("ss_aero", "Aero Side Skirt", "/models/r34/ss_aero.glb", (0, 0.3635, 0.0232), "/models/r34/thumbs/ss_aero.webp"),
            ],
            "spoiler": [
                part("sp_none", "Tanpa Spoiler", None, (0, 0, 0)),
                part("sp_stock", "Stock Wing", "/models/r34/sp_stock.glb", (0, 1.0754, -1.997), "/models/r34/thumbs/sp_stock.webp"),
                part("sp_gt", "Carbon GT Wing", "/models/r34/sp_gt.glb", (0, 1.0754, -1.997), "/models/r34/thumbs/sp_gt.webp"),
                part("sp_ducktail", "Ducktail", "/models/r34/sp_ducktail.glb", (0, 0.985, -1.99), "/models/r34/thumbs/sp_ducktail.webp"),
            ],
            "mirrors": [
                part("mr_stock", "Standard Mirror", "/models/r34/mr_stock.glb", (0, 0.8408, -0.3929), "/models/r34/thumbs/mr_stock.webp"),
                part("mr_aero", "F1 Carbon Mirror", "/models/r34/mr_aero.glb", (0, 0.8408, -0.3929), "/models/r34/thumbs/mr_aero.webp"),
            ],
            "wheels": [
                part("wh_stock", "Stock GT-R Wheel", "/models/r34/wheel_stock.glb", (0, 0, 0), "/models/r34/thumbs/wh_stock.webp"),
                part("wh_te37", "Volk Racing TE37", "/models/r34/wheel_te37.glb", (0, 0, 0), "/models/r34/thumbs/wh_te37.webp"),
                part("wh_bbs", "BBS LM", "/models/r34/wheel_bbs.glb", (0, 0, 0), "/models/r34/thumbs/wh_bbs.webp"),
            ],
        },
        "defaults": {
            "bodyColor": "#1e5bd6",
            "paintType": "metallic",
            "windowTint": 0.62,
            "wheelColor": "#c98b4b",
            "headlightsOn": True,
            "underglowOn": True,
            "underglowColor": "#00e5ff",
            "environmentPreset": "night",
            "equippedParts": {
                "frontBumper": "fb_vertex",
                "rearBumper": "rb_diffuser",
                "sideSkirt": "ss_aero",
                "spoiler": "sp_gt",
                "mirrors": "mr_aero",
                "wheels": "wh_te37",
            },
        },
        "credits": {
            "model": "Nissan Skyline R34 GT-R",
            "author": "Lexyc16",
            "license": "CC BY 4.0",
            "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
            "url": "https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c",
            "notes": "Split into a modular body/part kit; aftermarket aero, wheels and brake kit added procedurally.",
        },
    }
)

CATALOG.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("updated", CATALOG)
