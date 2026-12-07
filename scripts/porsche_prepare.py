"""
Normalize the Porsche 911 Turbo S GLB for the customizer.

Input : assets/source/porsche_911_turbo_s.glb  (Sketchfab source, 19 MB)
Output: public/models/911/porsche_911_turbo_s.glb

What it does (JSON chunk only, binary geometry untouched):
  - rotates the car so it faces +Z (the app convention),
  - scales it to a real 911 Turbo S length (4.535 m),
  - centers it on X/Z and puts the tyres on Y=0,
  - renames materials into the semantic names used by carMaterials.js,
  - splits `rim_chrome` so the wheel rims (Object_71) can be recoloured
    independently from the other chrome trim (Object_37),
  - prints wheel centres for the catalog.

The original source stays in assets/source and is not shipped.
"""

import copy
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "source" / "porsche_911_turbo_s.glb"
OUT = ROOT / "public" / "models" / "911" / "porsche_911_turbo_s.glb"

# Real car length in metres; the app's R34 is normalised to 4.6 m.
TARGET_LENGTH = 4.535

JSON_CHUNK = 0x4E4F534A
BIN_CHUNK = 0x004E4942
IDENTITY = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]


def mat_mul(a, b):
    return [
        [sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)]
        for i in range(4)
    ]


def node_matrix(node):
    m = node.get("matrix")
    if not m:
        return IDENTITY
    return [
        [m[0], m[4], m[8], m[12]],
        [m[1], m[5], m[9], m[13]],
        [m[2], m[6], m[10], m[14]],
        [m[3], m[7], m[11], m[15]],
    ]


def transform_point(m, p):
    return [
        sum(m[i][j] * (p[0], p[1], p[2], 1)[j] for j in range(4))
        for i in range(3)
    ]


def read_glb(path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67 or version != 2:
        raise SystemExit("Not a glTF 2.0 binary")
    offset = 12
    chunks = []
    while offset < length:
        chunk_len, chunk_type = struct.unpack_from("<II", data, offset)
        chunks.append((chunk_type, data[offset + 8 : offset + 8 + chunk_len]))
        offset += 8 + chunk_len
    js = json.loads(next(c for t, c in chunks if t == JSON_CHUNK).decode("utf-8"))
    binary = next(c for t, c in chunks if t == BIN_CHUNK)
    return js, binary


def write_glb(path, js, binary):
    json_bytes = json.dumps(js, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * ((4 - len(json_bytes) % 4) % 4)
    binary += b"\x00" * ((4 - len(binary) % 4) % 4)
    total = 12 + 8 + len(json_bytes) + 8 + len(binary)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as fh:
        fh.write(struct.pack("<III", 0x46546C67, 2, total))
        fh.write(struct.pack("<II", len(json_bytes), JSON_CHUNK))
        fh.write(json_bytes)
        fh.write(struct.pack("<II", len(binary), BIN_CHUNK))
        fh.write(binary)


def world_matrices(nodes):
    world = {}
    roots = [i for i, n in enumerate(nodes) if n.get("name") == "Sketchfab_model"]
    # The scene root is node 0; walk from it.
    def walk(index, parent):
        m = mat_mul(parent, node_matrix(nodes[index]))
        world[index] = m
        for child in nodes[index].get("children", []):
            walk(child, m)

    walk(0, IDENTITY)
    return world


def mesh_bounds(js, world):
    accessors = js["accessors"]
    meshes = js["meshes"]
    mins = [float("inf")] * 3
    maxs = [float("-inf")] * 3
    for index, node in enumerate(js["nodes"]):
        if node.get("mesh") is None:
            continue
        m = world[index]
        for prim in meshes[node["mesh"]]["primitives"]:
            acc = accessors[prim["attributes"]["POSITION"]]
            lo, hi = acc["min"], acc["max"]
            for x in (lo[0], hi[0]):
                for y in (lo[1], hi[1]):
                    for z in (lo[2], hi[2]):
                        p = transform_point(m, [x, y, z])
                        for k in range(3):
                            mins[k] = min(mins[k], p[k])
                            maxs[k] = max(maxs[k], p[k])
    return mins, maxs


def read_positions(js, binary, accessor_index):
    acc = js["accessors"][accessor_index]
    view = js["bufferViews"][acc["bufferView"]]
    stride = view.get("byteStride", 12)
    start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    for i in range(acc["count"]):
        yield struct.unpack_from("<fff", binary, start + i * stride)


def tire_clusters(js, binary, world):
    """Four tyre bounding boxes, in the current (pre-normalisation) world."""
    accessors = js["accessors"]
    meshes = js["meshes"]
    for index, node in enumerate(js["nodes"]):
        if node.get("mesh") is None:
            continue
        prim = meshes[node["mesh"]]["primitives"][0]
        material = js["materials"][prim.get("material", 0)]["name"]
        if material not in ("tires", "Tire_Rubber"):
            continue
        points = [
            transform_point(world[index], p)
            for p in read_positions(js, binary, prim["attributes"]["POSITION"])
        ]
        cx = sum(p[0] for p in points) / len(points)
        cz = sum(p[2] for p in points) / len(points)
        groups = {}
        for p in points:
            key = ("front" if p[0] > cx else "rear", "left" if p[2] < cz else "right")
            groups.setdefault(key, []).append(p)
        clusters = {}
        for key, pts in groups.items():
            lo = [min(p[k] for p in pts) for k in range(3)]
            hi = [max(p[k] for p in pts) for k in range(3)]
            clusters[key] = {
                "center": [(lo[k] + hi[k]) / 2 for k in range(3)],
                "min": lo,
                "max": hi,
            }
        return clusters
    raise SystemExit("Tyre mesh not found")


def main():
    if not SRC.exists():
        raise SystemExit(f"Missing source: {SRC}")
    js, binary = read_glb(SRC)
    nodes = js["nodes"]
    world = world_matrices(nodes)
    lo, hi = mesh_bounds(js, world)
    size = [hi[k] - lo[k] for k in range(3)]
    print("source bbox", [round(v, 4) for v in lo], [round(v, 4) for v in hi])
    print("source size", [round(v, 4) for v in size])

    clusters = tire_clusters(js, binary, world)
    front_bottom = clusters[("front", "left")]["min"][1]
    rear_bottom = clusters[("rear", "left")]["min"][1]
    ground_y = (front_bottom + rear_bottom) / 2
    print("tyre bottoms front/rear", round(front_bottom, 4), round(rear_bottom, 4))

    scale = TARGET_LENGTH / size[0]
    center_x = (lo[0] + hi[0]) / 2
    center_z = (lo[2] + hi[2]) / 2
    tx = scale * center_z
    ty = -scale * ground_y
    tz = -scale * center_x
    # p_final = T + s * R_y(-90deg) * p ; x' = -z, z' = x
    norm = [
        [0, 0, -scale, tx],
        [0, scale, 0, ty],
        [scale, 0, 0, tz],
        [0, 0, 0, 1],
    ]
    m0 = node_matrix(nodes[0])
    new_m0 = mat_mul(norm, m0)
    col = [new_m0[i][j] for j in range(4) for i in range(4)]
    nodes[0]["matrix"] = [round(v, 10) for v in col]
    print("normalisation scale", round(scale, 6), "translate", [round(tx, 4), round(ty, 4), round(tz, 4)])

    # Split shared chrome: wheel rims and other metal trim must react differently.
    rim_index = next(i for i, m in enumerate(js["materials"]) if m.get("name") == "rim_chrome")
    chrome = copy.deepcopy(js["materials"][rim_index])
    chrome["name"] = "Car_Chrome"
    chrome_index = len(js["materials"])
    js["materials"].append(chrome)
    for node in nodes:
        if node.get("name") == "Object_37" and node.get("mesh") is not None:
            for prim in js["meshes"][node["mesh"]]["primitives"]:
                if prim.get("material") == rim_index:
                    prim["material"] = chrome_index
            break

    name_map = {
        "body_main": "Car_Body_Paint",
        "windows": "Car_Glass",
        "windows_edge": "Car_Trim_Black",
        "windows_dots": "Car_Trim_Black",
        "headlights_plastic_ring": "Car_Trim_Black",
        "headlights_pattern": "Car_Headlight_Glow",
        "hedlights_grid": "Car_Trim_Black",
        "lights": "Car_Headlight_Cover",
        "red_light_main": "Car_TailLight",
        "tires": "Tire_Rubber",
        "rim_chrome": "Rim_Metal",
        "rim_black": "Wheel_Barrel_Dark",
        "Discs": "Brake_Disc",
        "brakes": "Brake_Caliper",
        "black_metal": "Car_Trim_Black",
        "pipes_chrom": "Car_Chrome",
        "invisible_all": "Invisible_All",
        "LOGO1": "Car_Badge",
    }
    for material in js["materials"]:
        material["name"] = name_map.get(material.get("name"), material.get("name"))

    write_glb(OUT, js, binary)
    print("wrote", OUT, OUT.stat().st_size, "bytes")

    # Re-read and verify the normalised bounds / wheel centres.
    js2, bin2 = read_glb(OUT)
    world2 = world_matrices(js2["nodes"])
    lo2, hi2 = mesh_bounds(js2, world2)
    print("normalised bbox", [round(v, 4) for v in lo2], [round(v, 4) for v in hi2])
    print("normalised size", [round(hi2[k] - lo2[k], 4) for k in range(3)])
    clusters2 = tire_clusters(js2, bin2, world2)
    for key, c in sorted(clusters2.items()):
        ctr = c["center"]
        print("wheel", key, "center", [round(v, 4) for v in ctr], "radius", round((c["max"][1] - c["min"][1]) / 2, 4))


if __name__ == "__main__":
    main()
