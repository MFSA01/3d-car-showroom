"""Split and enhance the Nissan Skyline R34 GT-R GLB.

Outputs (public/models/r34):
  base_body.glb
  fb_stock.glb, fb_vertex.glb, fb_nismo.glb
  rb_stock.glb, rb_diffuser.glb
  ss_stock.glb, ss_aero.glb
  sp_gt.glb, sp_ducktail.glb
  mr_stock.glb, mr_aero.glb
  wheel_stock.glb, wheel_te37.glb, wheel_bbs.glb
  brake_kit.glb
  parts_meta.json

The source model is CC-BY-4.0 by Lexyc16 on Sketchfab.
"""

from __future__ import annotations

import copy
import json
import math
import struct
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/source/nissan_skyline_r34_gt-r.glb"
OUT = ROOT / "public/models/r34"
TEX_DIR = OUT / "textures"

# Model normalisation (world-space source -> 4.6 m long, ground at y=0).
SCALE = 4.6 / 3.34
CENTER = np.array([1.771, 0.265, 0.751])
WHEEL_BOTTOM = 0.3236
WHEEL_X = 0.709
WHEEL_Z_FRONT = 1.377
WHEEL_Z_REAR = -1.284
WHEELS = [
    (-WHEEL_X, WHEEL_BOTTOM, WHEEL_Z_FRONT),
    (WHEEL_X, WHEEL_BOTTOM, WHEEL_Z_FRONT),
    (-WHEEL_X, WHEEL_BOTTOM, WHEEL_Z_REAR),
    (WHEEL_X, WHEEL_BOTTOM, WHEEL_Z_REAR),
]

COMPONENT_TYPE = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
TYPE_COUNT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}

RENAME = {
    "Material": "Car_Headlight_Lens",
    "Material.001": "Car_Body_Paint",
    "Material.002": "Car_Trim_Chrome",
    "Material.003": "Car_Trim_Dark",
    "Material.004": "Car_Chrome",
    "Material.005": "Car_Trim_White",
    "Material.006": "Car_Glass",
    "Material.008": "Car_Grille",
    "Material.009": "Car_TailLight",
    "Material.010": "Tire_Rubber",
    "Material.011": "Car_Trim_Carbon",
    "Material.012": "Rim_Metal",
    "Material.013": "Car_Trim_Black",
    "Material.015": "Car_Badge_Red",
    "Material.032": "Car_Badge",
}
STRIP_TEXTURE = {"Material.011"}

# Share these decoded source textures between every output GLB.  Keeping them
# external avoids embedding the same 800 KB tire PNG in three wheel files.
TEXTURE_FILES = {
    0: "grille.png",
    1: "taillight.png",
    2: "tire.png",
    5: "badge.png",
}
_texture_written = set()


# --------------------------------------------------------------------------
# GLB input
# --------------------------------------------------------------------------
def load_glb(path: Path):
    blob = path.read_bytes()
    total = struct.unpack_from("<I", blob, 8)[0]
    off = 12
    js = None
    binary = b""
    while off < total:
        length, kind = struct.unpack_from("<I4s", blob, off)
        chunk = blob[off + 8 : off + 8 + length]
        if kind == b"JSON":
            js = json.loads(chunk)
        elif kind == b"BIN\x00":
            binary = chunk
        off += 8 + length
    return js, binary


def read_accessor(js, binary, index):
    acc = js["accessors"][index]
    view = js["bufferViews"][acc["bufferView"]]
    dtype = np.dtype(COMPONENT_TYPE[acc["componentType"]]).newbyteorder("<")
    count = TYPE_COUNT[acc["type"]]
    start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = view.get("byteStride", 0)
    itemsize = count * dtype.itemsize
    if stride and stride != itemsize:
        rows = [
            np.frombuffer(binary, dtype=dtype, count=count, offset=start + i * stride)
            for i in range(acc["count"])
        ]
        arr = np.stack(rows)
    else:
        arr = np.frombuffer(
            binary, dtype=dtype, count=acc["count"] * count, offset=start
        ).reshape(acc["count"], count)
    return arr.astype(np.float64 if dtype == np.float32 else np.int64)


def node_matrix(node):
    if "matrix" in node:
        return np.array(node["matrix"], dtype=np.float64).reshape(4, 4).T
    m = np.eye(4)
    if "rotation" in node:
        x, y, z, w = node["rotation"]
        m[:3, :3] = np.array(
            [
                [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
            ]
        )
    if "scale" in node:
        m[:3, :3] = m[:3, :3] @ np.diag(node["scale"])
    if "translation" in node:
        m[:3, 3] = node["translation"]
    return m


def world_matrices(js):
    out = {}

    def walk(index, parent):
        m = parent @ node_matrix(js["nodes"][index])
        out[index] = m
        for child in js["nodes"][index].get("children", []):
            walk(child, m)

    for root in js["scenes"][js.get("scene", 0)]["nodes"]:
        walk(root, np.eye(4))
    return out


# --------------------------------------------------------------------------
# Connected components
# --------------------------------------------------------------------------
def mesh_components(js, binary, mesh_index, world, material_name):
    prim = js["meshes"][mesh_index]["primitives"][0]
    raw_pos = read_accessor(js, binary, prim["attributes"]["POSITION"]).astype(np.float64)
    raw_norm = read_accessor(js, binary, prim["attributes"]["NORMAL"]).astype(np.float64)
    raw_uv = (
        read_accessor(js, binary, prim["attributes"]["TEXCOORD_0"]).astype(np.float64)
        if "TEXCOORD_0" in prim["attributes"]
        else None
    )
    raw_tan = (
        read_accessor(js, binary, prim["attributes"]["TANGENT"]).astype(np.float64)
        if "TANGENT" in prim["attributes"]
        else None
    )
    raw_ind = read_accessor(js, binary, prim["indices"]).reshape(-1).astype(np.int64)
    tris = raw_ind.reshape(-1, 3)

    rot = world[:3, :3]
    pos = (rot @ raw_pos.T).T + world[:3, 3]
    pos = (pos - CENTER) * SCALE
    norm = (rot @ raw_norm.T).T
    norm /= np.linalg.norm(norm, axis=1, keepdims=True) + 1e-12
    if raw_tan is not None:
        tan = (rot @ raw_tan[:, :3].T).T
        tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-12
        tan = np.concatenate([tan, raw_tan[:, 3:4]], axis=1)
    else:
        tan = None

    parent = np.arange(len(pos), dtype=np.int64)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for tri in tris:
        union(int(tri[0]), int(tri[1]))
        union(int(tri[1]), int(tri[2]))

    tri_component = []
    comp_tris = defaultdict(list)
    for ti, tri in enumerate(tris):
        root = int(find(int(tri[0])))
        tri_component.append(root)
        comp_tris[root].append(ti)

    comps = []
    for root, tri_ids in comp_tris.items():
        vids = np.unique(tris[tri_ids].reshape(-1))
        pts = pos[vids]
        mn = pts.min(axis=0)
        mx = pts.max(axis=0)
        comps.append(
            {
                "mesh": mesh_index,
                "material": material_name,
                "tri_component": root,
                "tris": np.array(tri_ids, dtype=np.int64),
                "vids": vids,
                "mn": mn,
                "mx": mx,
                "c": (mn + mx) / 2,
                "size": mx - mn,
            }
        )

    arrays = {
        "pos": pos,
        "norm": norm,
        "uv": raw_uv,
        "tan": tan,
        "tris": tris,
        "tri_component": np.array(tri_component, dtype=np.int64),
    }
    return comps, arrays


def nearest_wheel(point):
    best = min(
        range(4),
        key=lambda i: float(
            np.linalg.norm(np.array(point, dtype=np.float64) - np.array(WHEELS[i]))
        ),
    )
    return best, float(np.linalg.norm(np.array(point) - np.array(WHEELS[best])))


def in_wheel_region(comp):
    x, y, z = comp["c"]
    for xc, yc, zc in WHEELS:
        if abs(x - xc) < 0.25 and math.hypot(y - yc, z - zc) < 0.34:
            return True
    return False


def classify(comp):
    mat = comp["material"]
    x, y, z = comp["c"]
    sx, sy, sz = comp["size"]

    if in_wheel_region(comp):
        wheel, _ = nearest_wheel(comp["c"])
        if mat == "Material.010":
            return "wheel_tire", wheel
        if mat == "Material.012":
            return "wheel_rim", wheel
        if mat in ("Material.002", "Material.003", "Material.004"):
            return "brake", wheel
        if mat == "Material.001":
            return "base", None
        return "base", None

    if mat in (
        "Material.009",
        "Material.006",
        "Material.013",
        "Material.015",
        "Material.032",
        "Material",
    ):
        return "base", None

    # The stock GT wing: blade/uprights sit at y > 1.05; the small spoiler
    # mounting feet at y >= 0.93 are short in Z.  The wide trunk-lid skin
    # (large Z span, y ~1.0) must stay on the body.
    if y > 1.05 and z < -1.70 and abs(x) < 0.75:
        return "wing", None
    if y > 0.93 and z < -1.95 and abs(x) > 0.45 and sz < 0.20:
        return "wing", None
    # Long A-pillar trims live in the same X/Y/Z band as the mirror; keep them
    # on the body by rejecting very tall (Y) components.
    if abs(x) > 0.70 and 0.68 < y < 0.93 and -0.80 < z < -0.10 and sy < 0.20:
        return "mirror", None
    if z > 1.72 and y < 0.62:
        return "frontBumper", None
    if z < -1.70 and y < 0.62:
        return "rearBumper", None
    if abs(x) > 0.72 and 0.10 < y < 0.58 and -1.25 < z < 1.05:
        return "sideSkirt", None
    return "base", None


# --------------------------------------------------------------------------
# GLB writer
# --------------------------------------------------------------------------
class GlbBuilder:
    def __init__(self, source_js, source_bin, node_name):
        self.src = source_js
        self.src_bin = source_bin
        self.node_name = node_name
        self.bin = bytearray()
        self.accessors = []
        self.views = []
        self.materials = []
        self.mat_map = {}
        self.textures = []
        self.tex_map = {}
        self.images = []
        self.img_map = {}
        self.samplers = []
        self.sampler_map = {}
        self.primitives = []
        self.extensions = set()

    def add_accessor(self, arr, type_name, comp_type, target=None):
        dtype = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[comp_type]
        arr = np.ascontiguousarray(arr, dtype=dtype)
        self.bin.extend(b"\x00" * ((-len(self.bin)) % 4))
        offset = len(self.bin)
        data = arr.tobytes()
        self.bin.extend(data)
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target:
            view["target"] = target
        self.views.append(view)
        acc = {
            "bufferView": len(self.views) - 1,
            "componentType": comp_type,
            "count": int(arr.shape[0]),
            "type": type_name,
        }
        if type_name == "VEC3" and comp_type == 5126:
            acc["min"] = arr.min(axis=0).tolist()
            acc["max"] = arr.max(axis=0).tolist()
        self.accessors.append(acc)
        return len(self.accessors) - 1

    def add_image(self, src_index):
        if src_index in self.img_map:
            return self.img_map[src_index]
        src = self.src["images"][src_index]
        if src_index in TEXTURE_FILES:
            filename = TEXTURE_FILES[src_index]
            path = TEX_DIR / filename
            if src_index not in _texture_written:
                view = self.src["bufferViews"][src["bufferView"]]
                start = view.get("byteOffset", 0)
                path.write_bytes(self.src_bin[start : start + view["byteLength"]])
                _texture_written.add(src_index)
            self.images.append(
                {"uri": f"textures/{filename}", "mimeType": src.get("mimeType", "image/png")}
            )
        else:
            image = copy.deepcopy(src)
            if "bufferView" in image:
                view = self.src["bufferViews"][image["bufferView"]]
                start = view.get("byteOffset", 0)
                length = view["byteLength"]
                self.bin.extend(b"\x00" * ((-len(self.bin)) % 4))
                offset = len(self.bin)
                self.bin.extend(self.src_bin[start : start + length])
                self.views.append({"buffer": 0, "byteOffset": offset, "byteLength": length})
                image["bufferView"] = len(self.views) - 1
            self.images.append(image)
        idx = len(self.images) - 1
        self.img_map[src_index] = idx
        return idx

    def add_sampler(self, src_index):
        if src_index in self.sampler_map:
            return self.sampler_map[src_index]
        self.samplers.append(copy.deepcopy(self.src["samplers"][src_index]))
        idx = len(self.samplers) - 1
        self.sampler_map[src_index] = idx
        return idx

    def add_texture(self, src_index):
        if src_index in self.tex_map:
            return self.tex_map[src_index]
        src = self.src["textures"][src_index]
        tex = {}
        if "sampler" in src:
            tex["sampler"] = self.add_sampler(src["sampler"])
        if "source" in src:
            tex["source"] = self.add_image(src["source"])
        self.textures.append(tex)
        idx = len(self.textures) - 1
        self.tex_map[src_index] = idx
        return idx

    def _remap_textures(self, node):
        if isinstance(node, dict):
            for key, value in list(node.items()):
                if key.endswith("Texture") and isinstance(value, dict) and "index" in value:
                    value["index"] = self.add_texture(value["index"])
                else:
                    self._remap_textures(value)
        elif isinstance(node, list):
            for value in node:
                self._remap_textures(value)

    def add_material(self, src_index, override=None, strip_textures=False):
        if src_index in self.mat_map and override is None and not strip_textures:
            return self.mat_map[src_index]
        material = copy.deepcopy(self.src["materials"][src_index])
        name = RENAME.get(material.get("name", ""), material.get("name", ""))
        material["name"] = name
        if strip_textures:
            material.pop("normalTexture", None)
            material.pop("occlusionTexture", None)
            pbr = material.setdefault("pbrMetallicRoughness", {})
            pbr.pop("baseColorTexture", None)
            pbr.pop("metallicRoughnessTexture", None)
            pbr["baseColorFactor"] = [0.035, 0.038, 0.045, 1]
            pbr["metallicFactor"] = 0.35
            pbr["roughnessFactor"] = 0.45
        if name == "Car_Chrome":
            material.setdefault("pbrMetallicRoughness", {})["metallicFactor"] = 0.9
        if override:
            pbr = material.setdefault("pbrMetallicRoughness", {})
            pbr.update(override.get("pbr", {}))
            for key, value in override.items():
                if key != "pbr":
                    material[key] = value
        for ext in material.get("extensions", {}):
            self.extensions.add(ext)
        self._remap_textures(material)
        self.materials.append(material)
        idx = len(self.materials) - 1
        if override is None and not strip_textures:
            self.mat_map[src_index] = idx
        return idx

    def add_primitive(self, attributes, indices, material):
        attrs = {}
        for name, arr in attributes.items():
            type_name = {2: "VEC2", 3: "VEC3", 4: "VEC4"}[arr.shape[1]]
            attrs[name] = self.add_accessor(arr, type_name, 5126, 34962)
        idx = self.add_accessor(indices.reshape(-1, 1), "SCALAR", 5125, 34963)
        self.primitives.append({"attributes": attrs, "indices": idx, "material": material})
        return len(self.primitives) - 1

    def add_carbon_material(self):
        # External texture keeps each GLB small; the browser resolves it
        # relative to the GLB URL.
        image_idx = len(self.images)
        self.images.append({"uri": "textures/carbon_weave.png"})
        sampler_idx = len(self.samplers)
        self.samplers.append(
            {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}
        )
        tex_idx = len(self.textures)
        self.textures.append({"sampler": sampler_idx, "source": image_idx})
        self.materials.append(
            {
                "name": "Carbon_Fiber",
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": tex_idx},
                    "metallicFactor": 0.35,
                    "roughnessFactor": 0.36,
                },
            }
        )
        return len(self.materials) - 1

    def add_plain_material(self, name, color, metallic=0.0, roughness=0.6, emissive=None):
        material = {
            "name": name,
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [*color, 1],
                "metallicFactor": metallic,
                "roughnessFactor": roughness,
            },
        }
        if emissive:
            material["emissiveFactor"] = list(emissive)
        self.materials.append(material)
        return len(self.materials) - 1

    def finish(self):
        out = {
            "asset": {"version": "2.0", "generator": "r34-split (custom)"},
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [{"name": self.node_name, "mesh": 0}],
            "meshes": [{"name": self.node_name, "primitives": self.primitives}],
            "accessors": self.accessors,
            "bufferViews": self.views,
            "buffers": [{"byteLength": len(self.bin)}],
        }
        for key, value in (
            ("materials", self.materials),
            ("textures", self.textures),
            ("images", self.images),
            ("samplers", self.samplers),
        ):
            if value:
                out[key] = value
        if self.extensions:
            out["extensionsUsed"] = sorted(self.extensions)
        return out

    def write(self, path: Path):
        doc = self.finish()
        json_bytes = json.dumps(doc, separators=(",", ":")).encode("utf-8")
        json_bytes += b" " * ((-len(json_bytes)) % 4)
        bin_bytes = bytes(self.bin)
        bin_bytes += b"\x00" * ((-len(bin_bytes)) % 4)
        total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
        blob = bytearray()
        blob += struct.pack("<III", 0x46546C67, 2, total)
        blob += struct.pack("<I4s", len(json_bytes), b"JSON")
        blob += json_bytes
        blob += struct.pack("<I4s", len(bin_bytes), b"BIN\x00")
        blob += bin_bytes
        path.write_bytes(blob)
        return total


# --------------------------------------------------------------------------
# Add-on geometry
# --------------------------------------------------------------------------
def rotation_matrix(rot):
    rx, ry, rz = rot
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    mx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    my = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    mz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return mz @ my @ mx


CUBE_FACES = [
    ((4, 5, 6), (4, 6, 7)),  # +Z
    ((1, 0, 3), (1, 3, 2)),  # -Z
    ((0, 4, 7), (0, 7, 3)),  # -X
    ((5, 1, 2), (5, 2, 6)),  # +X
    ((3, 7, 6), (3, 6, 2)),  # +Y
    ((0, 1, 5), (0, 5, 4)),  # -Y
]
CUBE_CORNERS = np.array(
    [
        [-1, -1, -1],
        [1, -1, -1],
        [1, 1, -1],
        [-1, 1, -1],
        [-1, -1, 1],
        [1, -1, 1],
        [1, 1, 1],
        [-1, 1, 1],
    ],
    dtype=np.float64,
)


class AddOns:
    def __init__(self):
        self.groups = defaultdict(lambda: {"pos": [], "norm": [], "uv": [], "idx": []})
        self.materials = {}

    def material(self, key, builder, src_js=None):
        if key not in self.materials:
            if key == "carbon":
                self.materials[key] = builder.add_carbon_material()
            elif key == "black":
                self.materials[key] = builder.add_plain_material(
                    "Aero_Black", (0.012, 0.012, 0.015), 0.15, 0.55
                )
            elif key == "metal":
                self.materials[key] = builder.add_plain_material(
                    "Intercooler_Metal", (0.24, 0.25, 0.27), 0.85, 0.32
                )
            elif key == "rim":
                self.materials[key] = builder.add_plain_material(
                    "Rim_Metal", (0.56, 0.56, 0.58), 0.92, 0.26
                )
            elif key == "paint":
                self.materials[key] = builder.add_material(1)
            elif key == "chrome":
                self.materials[key] = builder.add_material(4)
            else:
                raise ValueError(key)
        return self.materials[key]

    def _bucket(self, key):
        return self.groups[key]

    def _push_tri(self, bucket, points, normal, uvs, idx_offset):
        base = len(bucket["pos"])
        for point, uv in zip(points, uvs):
            bucket["pos"].append(point)
            bucket["norm"].append(normal)
            bucket["uv"].append(uv)
        for i in range(1, len(points) - 1):
            bucket["idx"].extend([base, base + i, base + i + 1])

    def box(self, key, center, size, rot=(0, 0, 0), uv_scale=3.0):
        bucket = self._bucket(key)
        center = np.array(center, dtype=np.float64)
        size = np.array(size, dtype=np.float64)
        rotm = rotation_matrix(rot)
        corners = (CUBE_CORNERS * size / 2.0) @ rotm.T + center
        # per-face normal and planar UVs
        faces = [
            ((4, 5, 6, 7), (0, 0, 1)),  # +Z
            ((1, 0, 3, 2), (0, 0, -1)),  # -Z
            ((0, 4, 7, 3), (-1, 0, 0)),  # -X
            ((5, 1, 2, 6), (1, 0, 0)),  # +X
            ((3, 7, 6, 2), (0, 1, 0)),  # +Y
            ((0, 1, 5, 4), (0, -1, 0)),  # -Y
        ]
        for ids, local_normal in faces:
            normal = rotm @ np.array(local_normal, dtype=np.float64)
            normal /= np.linalg.norm(normal) + 1e-12
            pts = corners[list(ids)]
            # UVs from local coordinates so the carbon weave tiles.
            local = CUBE_CORNERS[list(ids)] * size / 2.0
            if local_normal[0] != 0:
                uv = np.stack([local[:, 2], local[:, 1]], axis=1)
            elif local_normal[1] != 0:
                uv = np.stack([local[:, 0], local[:, 2]], axis=1)
            else:
                uv = np.stack([local[:, 0], local[:, 1]], axis=1)
            uv = uv * uv_scale
            base = len(bucket["pos"])
            for point, normal_v, uv_v in zip(pts, [normal] * 4, uv):
                bucket["pos"].append(point)
                bucket["norm"].append(normal_v)
                bucket["uv"].append(uv_v)
            bucket["idx"].extend([base, base + 1, base + 2, base, base + 2, base + 3])

    def tube(self, key, x0, x1, r_in, r_out, segments=48, uv_scale=3.0):
        bucket = self._bucket(key)
        for i in range(segments):
            a0 = 2 * math.pi * i / segments
            a1 = 2 * math.pi * (i + 1) / segments
            c0, s0 = math.cos(a0), math.sin(a0)
            c1, s1 = math.cos(a1), math.sin(a1)
            # outer wall
            o0 = np.array([x0, r_out * c0, r_out * s0])
            o1 = np.array([x0, r_out * c1, r_out * s1])
            o2 = np.array([x1, r_out * c1, r_out * s1])
            o3 = np.array([x1, r_out * c0, r_out * s0])
            n = np.array([0, (c0 + c1) / 2, (s0 + s1) / 2])
            n /= np.linalg.norm(n) + 1e-12
            for tri in ((o0, o1, o2), (o0, o2, o3)):
                self._triangle(bucket, tri, n, uv_scale)
            # inner wall (normals inward)
            i0 = np.array([x0, r_in * c0, r_in * s0])
            i1 = np.array([x0, r_in * c1, r_in * s1])
            i2 = np.array([x1, r_in * c1, r_in * s1])
            i3 = np.array([x1, r_in * c0, r_in * s0])
            for tri in ((i0, i2, i1), (i0, i3, i2)):
                self._triangle(bucket, tri, -n, uv_scale)
            # end rings
            for x, normal_sign in ((x0, -1), (x1, 1)):
                p0 = np.array([x, r_in * c0, r_in * s0])
                p1 = np.array([x, r_in * c1, r_in * s1])
                p2 = np.array([x, r_out * c1, r_out * s1])
                p3 = np.array([x, r_out * c0, r_out * s0])
                nn = np.array([normal_sign, 0, 0], dtype=np.float64)
                if normal_sign > 0:
                    self._triangle(bucket, (p0, p1, p2), nn, uv_scale)
                    self._triangle(bucket, (p0, p2, p3), nn, uv_scale)
                else:
                    self._triangle(bucket, (p0, p2, p1), nn, uv_scale)
                    self._triangle(bucket, (p0, p3, p2), nn, uv_scale)

    def disc(self, key, x, radius, segments=36, facing=1):
        bucket = self._bucket(key)
        center = np.array([x, 0, 0])
        n = np.array([facing, 0, 0], dtype=np.float64)
        for i in range(segments):
            a0 = 2 * math.pi * i / segments
            a1 = 2 * math.pi * (i + 1) / segments
            p0 = np.array([x, radius * math.cos(a0), radius * math.sin(a0)])
            p1 = np.array([x, radius * math.cos(a1), radius * math.sin(a1)])
            if facing > 0:
                self._triangle(bucket, (center, p0, p1), n, 3.0)
            else:
                self._triangle(bucket, (center, p1, p0), n, 3.0)

    def cylinder(self, key, x0, x1, radius, segments=36, caps=True):
        # outer wall
        bucket = self._bucket(key)
        for i in range(segments):
            a0 = 2 * math.pi * i / segments
            a1 = 2 * math.pi * (i + 1) / segments
            c0, s0 = math.cos(a0), math.sin(a0)
            c1, s1 = math.cos(a1), math.sin(a1)
            p0 = np.array([x0, radius * c0, radius * s0])
            p1 = np.array([x0, radius * c1, radius * s1])
            p2 = np.array([x1, radius * c1, radius * s1])
            p3 = np.array([x1, radius * c0, radius * s0])
            n = np.array([0, (c0 + c1) / 2, (s0 + s1) / 2])
            n /= np.linalg.norm(n) + 1e-12
            self._triangle(bucket, (p0, p1, p2), n, 3.0)
            self._triangle(bucket, (p0, p2, p3), n, 3.0)
        if caps:
            self.disc(key, x0, radius, segments, facing=-1)
            self.disc(key, x1, radius, segments, facing=1)

    def _triangle(self, bucket, tri, normal, uv_scale):
        base = len(bucket["pos"])
        a, b, c = tri
        for p in tri:
            bucket["pos"].append(p)
            bucket["norm"].append(normal)
        bucket["uv"].extend(
            [
                [a[1] * uv_scale, a[2] * uv_scale],
                [b[1] * uv_scale, b[2] * uv_scale],
                [c[1] * uv_scale, c[2] * uv_scale],
            ]
        )
        bucket["idx"].extend([base, base + 1, base + 2])

    def add_to_builder(self, builder):
        for key, bucket in self.groups.items():
            if not bucket["idx"]:
                continue
            mat = self.material(key, builder)
            attrs = {
                "POSITION": np.asarray(bucket["pos"], dtype=np.float64),
                "NORMAL": np.asarray(bucket["norm"], dtype=np.float64),
            }
            if bucket["uv"]:
                attrs["TEXCOORD_0"] = np.asarray(bucket["uv"], dtype=np.float64)
            builder.add_primitive(attrs, np.asarray(bucket["idx"], dtype=np.int64), mat)


# --------------------------------------------------------------------------
# Build groups
# --------------------------------------------------------------------------
def component_bounds(components, arrays):
    mins = []
    maxs = []
    for comp in components:
        pts = arrays[comp["mesh"]]["pos"][comp["vids"]]
        mins.append(pts.min(axis=0))
        maxs.append(pts.max(axis=0))
    return np.min(mins, axis=0), np.max(maxs, axis=0)


def build_component_primitives(builder, group_tris, arrays, source_js, pivot):
    for mesh_index, tri_ids in group_tris.items():
        if len(tri_ids) == 0:
            continue
        array = arrays[mesh_index]
        tris = array["tris"][np.asarray(tri_ids, dtype=np.int64)]
        vids = np.unique(tris.reshape(-1))
        remap = -np.ones(len(array["pos"]), dtype=np.int64)
        remap[vids] = np.arange(len(vids), dtype=np.int64)
        indices = remap[tris]

        attrs = {
            "POSITION": array["pos"][vids] - pivot,
            "NORMAL": array["norm"][vids],
        }
        if array["uv"] is not None:
            attrs["TEXCOORD_0"] = array["uv"][vids]
        if array["tan"] is not None:
            attrs["TANGENT"] = array["tan"][vids]
        material = builder.add_material(
            source_js["meshes"][mesh_index]["primitives"][0].get("material", 0),
            strip_textures=source_js["meshes"][mesh_index]["primitives"][0].get("material", 0)
            in {i for i, m in enumerate(source_js["materials"]) if m.get("name") in STRIP_TEXTURE},
        )
        builder.add_primitive(attrs, indices, material)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    if not SRC.exists():
        raise SystemExit(f"missing source: {SRC}")

    make_carbon_texture(TEX_DIR / "carbon_weave.png")

    js, binary = load_glb(SRC)
    world = world_matrices(js)
    all_components = []
    arrays = {}

    for mesh_index in range(len(js["meshes"])):
        node = next(n for n in js["nodes"] if n.get("mesh") == mesh_index)
        node_index = js["nodes"].index(node)
        mat_index = js["meshes"][mesh_index]["primitives"][0].get("material", 0)
        mat_name = js["materials"][mat_index].get("name", str(mat_index))
        comps, array = mesh_components(js, binary, mesh_index, world[node_index], mat_name)
        arrays[mesh_index] = array
        for comp in comps:
            group, wheel = classify(comp)
            comp["group"] = group
            comp["wheel"] = wheel
            all_components.append(comp)

    groups = defaultdict(lambda: defaultdict(list))
    for comp in all_components:
        group = comp["group"]
        if group == "wheel_tire":
            if comp["wheel"] == 0:
                groups["wheel_stock"][comp["mesh"]].extend(comp["tris"].tolist())
            continue
        if group == "wheel_rim":
            if comp["wheel"] == 0:
                groups["wheel_stock"][comp["mesh"]].extend(comp["tris"].tolist())
            continue
        if group == "brake":
            if comp["wheel"] == 0:
                groups["brake"][comp["mesh"]].extend(comp["tris"].tolist())
            continue
        groups[group][comp["mesh"]].extend(comp["tris"].tolist())

    def comps_of(group_name):
        return [c for c in all_components if c["group"] == group_name]

    def pivot_of(group_name):
        cs = comps_of(group_name)
        mn, mx = component_bounds(cs, arrays)
        return (mn + mx) / 2

    meta = {"scale": SCALE, "wheelCenters": WHEELS, "parts": {}}

    # Base body
    builder = GlbBuilder(js, binary, "R34_BaseBody")
    build_component_primitives(builder, groups["base"], arrays, js, np.zeros(3))
    builder.write(OUT / "base_body.glb")

    # Organic body parts
    part_map = {
        "frontBumper": ["frontBumper"],
        "rearBumper": ["rearBumper"],
        "sideSkirt": ["sideSkirt"],
        "wing": ["wing"],
        "mirror": ["mirror"],
    }
    pivots = {}
    for part, keys in part_map.items():
        cs = [c for k in keys for c in comps_of(k)]
        mn, mx = component_bounds(cs, arrays)
        pivots[part] = (mn + mx) / 2
        meta["parts"][part] = {
            "pivot": pivots[part].tolist(),
            "bbox": [mn.tolist(), mx.tolist()],
        }

    def write_stock(name, group_name, pivot):
        b = GlbBuilder(js, binary, name)
        build_component_primitives(b, groups[group_name], arrays, js, pivot)
        b.write(OUT / f"{name}.glb")

    write_stock("fb_stock", "frontBumper", pivots["frontBumper"])
    write_stock("rb_stock", "rearBumper", pivots["rearBumper"])
    write_stock("ss_stock", "sideSkirt", pivots["sideSkirt"])
    write_stock("sp_stock", "wing", pivots["wing"])
    write_stock("mr_stock", "mirror", pivots["mirror"])

    # front bumper variants
    for variant in ("fb_vertex", "fb_nismo"):
        b = GlbBuilder(js, binary, variant)
        build_component_primitives(b, groups["frontBumper"], arrays, js, pivots["frontBumper"])
        add = AddOns()
        mn, mx = component_bounds(comps_of("frontBumper"), arrays)
        p = pivots["frontBumper"]
        bottom = mn[1] - p[1]
        front = mx[2] - p[2]
        halfw = mx[0]
        add.box("carbon", (0, bottom + 0.05, front - 0.07), (1.55, 0.042, 0.20))
        for side in (-1, 1):
            add.box(
                "carbon",
                (side * (halfw - 0.26), bottom + 0.10, front - 0.12),
                (0.22, 0.026, 0.12),
                rot=(0.10, side * 0.12, side * 0.10),
            )
        if variant == "fb_nismo":
            add.box("metal", (0, bottom + 0.13, front - 0.12), (0.80, 0.13, 0.024))
            for x in np.linspace(-0.33, 0.33, 7):
                add.box("black", (x, bottom + 0.13, front - 0.106), (0.016, 0.11, 0.006))
            for side in (-1, 1):
                add.box(
                    "black",
                    (side * 0.55, bottom + 0.14, front - 0.14),
                    (0.20, 0.06, 0.018),
                )
        add.add_to_builder(b)
        b.write(OUT / f"{variant}.glb")

    # rear bumper variants
    b = GlbBuilder(js, binary, "rb_diffuser")
    build_component_primitives(b, groups["rearBumper"], arrays, js, pivots["rearBumper"])
    add = AddOns()
    mn, mx = component_bounds(comps_of("rearBumper"), arrays)
    p = pivots["rearBumper"]
    bottom = mn[1] - p[1]
    rear = mn[2] - p[2]
    add.box("carbon", (0, bottom + 0.04, rear + 0.10), (1.46, 0.045, 0.24))
    for x in (-0.52, -0.17, 0.17, 0.52):
        add.box("carbon", (x, bottom + 0.015, rear + 0.10), (0.035, 0.11, 0.26), rot=(0.08, 0, 0))
    add.add_to_builder(b)
    b.write(OUT / "rb_diffuser.glb")

    # side skirt variants
    b = GlbBuilder(js, binary, "ss_aero")
    build_component_primitives(b, groups["sideSkirt"], arrays, js, pivots["sideSkirt"])
    add = AddOns()
    mn, mx = component_bounds(comps_of("sideSkirt"), arrays)
    p = pivots["sideSkirt"]
    bottom = mn[1] - p[1]
    length = mx[2] - mn[2]
    midz = (mn[2] + mx[2]) / 2 - p[2]
    for side in (-1, 1):
        add.box(
            "carbon",
            (side * (mx[0] + 0.025), bottom + 0.02, midz),
            (0.05, 0.07, length * 0.86),
            rot=(0, 0, side * 0.05),
        )
        add.box(
            "carbon",
            (side * (mx[0] + 0.02), bottom + 0.05, mx[2] - p[2] - 0.16),
            (0.04, 0.10, 0.16),
            rot=(0.16, 0, 0),
        )
    add.add_to_builder(b)
    b.write(OUT / "ss_aero.glb")

    # spoiler: GT = stock wing + carbon add-ons
    b = GlbBuilder(js, binary, "sp_gt")
    build_component_primitives(b, groups["wing"], arrays, js, pivots["wing"])
    add = AddOns()
    mn, mx = component_bounds(comps_of("wing"), arrays)
    p = pivots["wing"]
    top = mx[1] - p[1]
    trailing = mn[2] - p[2]
    add.box("carbon", (0, top - 0.015, trailing + 0.035), (1.33, 0.06, 0.055), rot=(0.12, 0, 0))
    for side in (-1, 1):
        add.box(
            "carbon",f
            (side * 0.72, top - 0.02, trailing + 0.14),
            (0.03, 0.22, 0.30),
            rot=(0.08, 0, 0),
        )
    add.add_to_builder(b)
    b.write(OUT / "sp_gt.glb")

    # ducktail is generated standalone (the stock wing is extracted)
    duck_pivot = np.array([0.0, 0.985, -1.99])
    meta["parts"]["ducktail"] = {"pivot": duck_pivot.tolist(), "bbox": None}
    b = GlbBuilder(js, binary, "sp_ducktail")
    add = AddOns()
    add.box("paint", (0, 0.02, 0.0), (1.52, 0.055, 0.32), rot=(0.20, 0, 0), uv_scale=1.0)
    add.box("carbon", (0, 0.055, -0.14), (1.46, 0.025, 0.07), rot=(0.20, 0, 0))
    add.add_to_builder(b)
    b.write(OUT / "sp_ducktail.glb")

    # mirrors: aero = stock + carbon caps and fins
    b = GlbBuilder(js, binary, "mr_aero")
    build_component_primitives(b, groups["mirror"], arrays, js, pivots["mirror"])
    add = AddOns()
    p = pivots["mirror"]
    # Housing centres in this model are around x=+-0.804, y=0.823, z=-0.35.
    for side in (-1, 1):
        add.box(
            "carbon",
            (side * 0.804, 0.823 - p[1], -0.35 - p[2]),
            (0.065, 0.075, 0.25),
            rot=(0, side * 0.06, 0),
        )
        add.box(
            "carbon",
            (side * 0.825, 0.79 - p[1], -0.48 - p[2]),
            (0.022, 0.11, 0.075),
        )
    add.add_to_builder(b)
    b.write(OUT / "mr_aero.glb")

    # brake kit (front-left wheel, static layer)
    b = GlbBuilder(js, binary, "R34_BrakeKit")
    brake_pivot = np.array(WHEELS[0])
    build_component_primitives(b, groups["brake"], arrays, js, brake_pivot)
    # replace Material.003's black with a dark metal for the discs
    for mat in b.materials:
        if mat.get("name") == "Car_Trim_Dark":
            mat["pbrMetallicRoughness"]["baseColorFactor"] = [0.16, 0.16, 0.18, 1]
            mat["pbrMetallicRoughness"]["metallicFactor"] = 0.75
            mat["pbrMetallicRoughness"]["roughnessFactor"] = 0.34
    b.write(OUT / "brake_kit.glb")

    # stock wheel + brake are separate; wheel_stock contains tire + rim only
    build_wheel(js, binary, arrays, all_components, "wheel_stock", None)

    # generated wheels
    make_carbon_texture(TEX_DIR / "carbon_weave.png")
    for name, spokes, style in (("wheel_te37", 6, "te37"), ("wheel_bbs", 10, "bbs")):
        build_wheel(js, binary, arrays, all_components, name, (spokes, style))

    meta["files"] = sorted(p.name for p in OUT.glob("*.glb"))
    (OUT / "parts_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    print("wrote", len(list(OUT.glob('*.glb'))), "glb files")
    for part, info in meta["parts"].items():
        print(part, "pivot", np.round(info["pivot"], 4).tolist())


def make_carbon_texture(path: Path):
    size = 512
    cell = 16
    img = Image.new("RGB", (size, size), (14, 14, 16))
    draw = ImageDraw.Draw(img)
    for y in range(0, size, cell):
        for x in range(0, size, cell):
            block = (x // cell + y // cell) % 4
            shade = 34 + (block % 2) * 8
            draw.rectangle([x, y, x + cell - 1, y + cell - 1], fill=(shade, shade, shade + 2))
            step = 4
            for d in range(-cell, cell * 2, step):
                if block < 2:
                    draw.line([x + d, y, x + d + cell, y + cell], fill=(shade + 16, shade + 16, shade + 18), width=2)
                else:
                    draw.line([x + d, y + cell, x + d + cell, y], fill=(shade + 14, shade + 14, shade + 16), width=2)
    # fine noise
    px = img.load()
    rng = np.random.default_rng(7)
    noise = rng.integers(-4, 5, size=(size, size, 1))
    for y in range(size):
        for x in range(size):
            r, g, b = px[x, y]
            n = int(noise[y, x, 0])
            px[x, y] = (max(0, r + n), max(0, g + n), max(0, b + n))
    img.save(path, "PNG")


def build_wheel(js, binary, arrays, all_components, name, generated):
    b = GlbBuilder(js, binary, name)
    tire_group = defaultdict(list)
    rim_group = defaultdict(list)
    for comp in all_components:
        if comp["wheel"] != 0:
            continue
        if comp["group"] == "wheel_tire":
            tire_group[comp["mesh"]].extend(comp["tris"].tolist())
        elif comp["group"] == "wheel_rim" and generated is None:
            rim_group[comp["mesh"]].extend(comp["tris"].tolist())
    pivot = np.array(WHEELS[0])
    build_component_primitives(b, tire_group, arrays, js, pivot)
    if generated is None:
        build_component_primitives(b, rim_group, arrays, js, pivot)
    else:
        spokes, style = generated
        add = AddOns()
        # Barrel / outer lip.  The left wheel's visible face is -X, matching
        # the original archetype (outer sidewall at x ~ -0.17).
        add.tube("rim", -0.16, 0.16, 0.232, 0.255, segments=56)
        add.tube("rim", -0.175, -0.15, 0.235, 0.265, segments=56)
        add.disc("rim", 0.158, 0.235, 56, facing=1)
        # Spokes: radial boxes, slightly recessed on the BBS.
        face_x = -0.145 if style == "te37" else -0.105
        width = 0.06 if style == "te37" else 0.03
        for i in range(spokes):
            angle = 2 * math.pi * i / spokes
            center = (
                face_x,
                -0.145 * math.sin(angle),
                0.145 * math.cos(angle),
            )
            add.box("rim", center, (0.042, width, 0.21), rot=(angle, 0, 0))
        if style == "bbs":
            # stepped mesh lip and a shallow dish ring
            add.tube("rim", -0.168, -0.155, 0.205, 0.255, segments=56)
            add.tube("rim", -0.13, -0.118, 0.072, 0.092, segments=40)
        else:
            add.tube("rim", -0.155, -0.145, 0.072, 0.092, segments=40)
        # centre cap
        add.cylinder("rim", -0.20, -0.148, 0.05, segments=32)
        add.disc("black", -0.202, 0.034, 24, facing=-1)
        add.add_to_builder(b)
    b.write(ROOT / "public/models/r34" / f"{name}.glb")


if __name__ == "__main__":
    main()
