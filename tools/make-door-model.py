#!/usr/bin/env python3
"""Builds src/assets/city/door/door.glb: a hinged house door with a frame and a lever handle, plus the clips Open and Close.

Units are metres, Y up. The origin is the hinge axis at the floor; the leaf extends along +X (1.0 m wide, 2.1 m tall, 0.1 m thick),
the front of the door faces +Z. Open swings the leaf outward (toward +Z) by about 100 degrees; Close swings it back and settles.
Run: python3 tools/make-door-model.py
"""
import json, math, struct, os
import numpy as np

materials = {
    'door':   {'color': (0.31, 0.56, 0.46, 1), 'metal': 0.0, 'rough': 0.65},
    'panel':  {'color': (0.25, 0.47, 0.38, 1), 'metal': 0.0, 'rough': 0.7},
    'frame':  {'color': (0.93, 0.92, 0.89, 1), 'metal': 0.0, 'rough': 0.8},
    'gold':   {'color': (0.91, 0.78, 0.35, 1), 'metal': 0.5, 'rough': 0.4},
    'hinge':  {'color': (0.16, 0.16, 0.18, 1), 'metal': 0.6, 'rough': 0.5},
    'glass':  {'color': (0.70, 0.83, 0.91, 0.75), 'metal': 0.0, 'rough': 0.15},
}
mat_names = list(materials)

def box(x0, x1, y0, y1, z0, z1):
    """24 vertices (flat normals), 36 indices."""
    P, N, I = [], [], []
    faces = [
        ((1, 0, 0), [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)]),
        ((-1, 0, 0), [(x0, y0, z1), (x0, y1, z1), (x0, y1, z0), (x0, y0, z0)]),
        ((0, 1, 0), [(x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0)]),
        ((0, -1, 0), [(x0, y0, z1), (x0, y0, z0), (x1, y0, z0), (x1, y0, z1)]),
        ((0, 0, 1), [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]),
        ((0, 0, -1), [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)]),
    ]
    for n, quad in faces:
        b = len(P)
        P += quad
        N += [n] * 4
        I += [b, b + 1, b + 2, b, b + 2, b + 3]
    return P, N, I

def cylinder_z(cx, cy, r, z0, z1, seg=14):
    P, N, I = [], [], []
    for k in range(seg):
        a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
        am = (a0 + a1) / 2
        b = len(P)
        P += [(cx + r * math.cos(a0), cy + r * math.sin(a0), z0), (cx + r * math.cos(a1), cy + r * math.sin(a1), z0),
              (cx + r * math.cos(a1), cy + r * math.sin(a1), z1), (cx + r * math.cos(a0), cy + r * math.sin(a0), z1)]
        N += [(math.cos(am), math.sin(am), 0)] * 4
        I += [b, b + 1, b + 2, b, b + 2, b + 3]
    for z, nz in ((z1, 1), (z0, -1)):
        c = len(P)
        P.append((cx, cy, z)); N.append((0, 0, nz))
        for k in range(seg + 1):
            a = 2 * math.pi * k / seg
            P.append((cx + r * math.cos(a), cy + r * math.sin(a), z)); N.append((0, 0, nz))
        for k in range(seg):
            I += [c, c + 1 + k, c + 2 + k] if nz > 0 else [c, c + 2 + k, c + 1 + k]
    return P, N, I

class Prim:
    def __init__(self): self.P, self.N, self.I = [], [], []
    def add(self, g):
        P, N, I = g
        b = len(self.P)
        self.P += P; self.N += N; self.I += [i + b for i in I]

# ---- geometry ---------------------------------------------------------------------------------------------------------------
W, H, T = 1.0, 2.1, 0.1
frame = Prim()
frame.add(box(-0.10, 0.0, 0, H + 0.10, -0.20, 0.10))      # hinge post
frame.add(box(W, W + 0.10, 0, H + 0.10, -0.20, 0.10))     # latch post
frame.add(box(-0.10, W + 0.10, H, H + 0.10, -0.20, 0.10))  # lintel
frame.add(box(0.0, W, 0, 0.03, -0.20, 0.10))               # threshold
leaf = {m: Prim() for m in ('door', 'panel', 'hinge')}
leaf['door'].add(box(0, W, 0, H, -T / 2, T / 2))
for (px0, px1, py0, py1) in [(0.12, 0.88, 1.15, 1.95), (0.12, 0.88, 0.15, 1.0)]:  # raised panels on both faces
    leaf['panel'].add(box(px0, px1, py0, py1, T / 2, T / 2 + 0.018))
    leaf['panel'].add(box(px0, px1, py0, py1, -T / 2 - 0.018, -T / 2))
for y in (0.25, 1.05, 1.85):                                 # three hinges on the hinge edge
    leaf['hinge'].add(box(-0.012, 0.05, y - 0.07, y + 0.07, T / 2, T / 2 + 0.012))
    leaf['hinge'].add(box(-0.012, 0.05, y - 0.07, y + 0.07, -T / 2 - 0.012, -T / 2))
handle = {m: Prim() for m in ('gold',)}
handle['gold'].add(cylinder_z(0, 0, 0.032, -T / 2 - 0.03, T / 2 + 0.03))             # rose + spindle
handle['gold'].add(box(-0.02, 0.15, -0.014, 0.014, T / 2 + 0.03, T / 2 + 0.058))      # lever, front
handle['gold'].add(box(-0.02, 0.15, -0.014, 0.014, -T / 2 - 0.058, -T / 2 - 0.03))    # lever, back
letter = Prim()
letter.add(box(0.30, 0.70, 1.15, 1.18, T / 2 + 0.018, T / 2 + 0.03))                  # letter box slot plate (gold)

# ---- glTF assembly -----------------------------------------------------------------------------------------------------------
blob = bytearray()
views, accessors = [], []

def add_view(data: bytes, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})})
    blob.extend(data)
    return len(views) - 1

def add_acc(arr, ctype, atype, target=None, minmax=False):
    arr = np.asarray(arr)
    v = add_view(arr.tobytes(), target)
    a = {'bufferView': v, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': atype}
    if minmax:
        a['min'] = arr.min(axis=0).tolist() if arr.ndim > 1 else [float(arr.min())]
        a['max'] = arr.max(axis=0).tolist() if arr.ndim > 1 else [float(arr.max())]
    accessors.append(a)
    return len(accessors) - 1

def prim_json(p: Prim, mat: str):
    pa = add_acc(np.array(p.P, dtype=np.float32), 5126, 'VEC3', 34962, True)
    na = add_acc(np.array(p.N, dtype=np.float32), 5126, 'VEC3', 34962)
    ia = add_acc(np.array(p.I, dtype=np.uint16), 5123, 'SCALAR', 34963)
    return {'attributes': {'POSITION': pa, 'NORMAL': na}, 'indices': ia, 'material': mat_names.index(mat)}

meshes = [
    {'name': 'Frame', 'primitives': [prim_json(frame, 'frame')]},
    {'name': 'Leaf', 'primitives': [prim_json(leaf['door'], 'door'), prim_json(leaf['panel'], 'panel'), prim_json(leaf['hinge'], 'hinge')]},
    {'name': 'Handle', 'primitives': [prim_json(handle['gold'], 'gold')]},
    {'name': 'LetterBox', 'primitives': [prim_json(letter, 'gold')]},
]

def quat_y(a): return [0.0, math.sin(a / 2), 0.0, math.cos(a / 2)]
def quat_z(a): return [0.0, 0.0, math.sin(a / 2), math.cos(a / 2)]

def clip(name, keys):
    """keys: list of (time, leaf angle about Y, handle angle about Z)."""
    t = np.array([k[0] for k in keys], dtype=np.float32)
    leaf_q = np.array([quat_y(k[1]) for k in keys], dtype=np.float32)
    hand_q = np.array([quat_z(k[2]) for k in keys], dtype=np.float32)
    ti = add_acc(t, 5126, 'SCALAR', None, True)
    lo = add_acc(leaf_q, 5126, 'VEC4')
    ho = add_acc(hand_q, 5126, 'VEC4')
    return {'name': name, 'samplers': [{'input': ti, 'output': lo, 'interpolation': 'LINEAR'}, {'input': ti, 'output': ho, 'interpolation': 'LINEAR'}],
            'channels': [{'sampler': 0, 'target': {'node': 2, 'path': 'rotation'}}, {'sampler': 1, 'target': {'node': 4, 'path': 'rotation'}}]}

OPEN = -math.radians(100)
def ease(u): return u * u * (3 - 2 * u)

def open_keys():
    keys, n, dur = [], 24, 0.9
    for i in range(n + 1):
        u = i / n
        a = OPEN * ease(min(1, u / 0.85)) if u < 0.85 else OPEN * (1 + 0.03 * math.sin((u - 0.85) / 0.15 * math.pi))  # small overshoot at the end
        lever = -math.radians(28) * math.sin(min(1, u / 0.3) * math.pi) if u < 0.3 else 0.0
        keys.append((dur * u, a, lever))
    keys[-1] = (dur, OPEN, 0.0)
    return keys

def close_keys():
    keys, n, dur = [], 24, 0.8
    for i in range(n + 1):
        u = i / n
        a = OPEN * (1 - ease(min(1, u / 0.9)))
        if u >= 0.9: a = math.radians(-2.5) * math.sin((u - 0.9) / 0.1 * math.pi)  # the leaf bounces a hair against the frame
        lever = -math.radians(28) * math.sin(min(1, max(0, (u - 0.82) / 0.18)) * math.pi)  # the latch lever dips as it clicks shut
        keys.append((dur * u, a, lever))
    keys[-1] = (dur, 0.0, 0.0)
    return keys

animations = [clip('Open', open_keys()), clip('Close', close_keys())]

nodes = [
    {'name': 'Door', 'children': [1, 2]},
    {'name': 'Frame', 'mesh': 0},
    {'name': 'Hinge', 'children': [3, 4, 5]},
    {'name': 'Leaf', 'mesh': 1},
    {'name': 'Handle', 'mesh': 2, 'translation': [0.86, 1.0, 0.0]},
    {'name': 'LetterBox', 'mesh': 3},
]
gltf = {
    'asset': {'version': '2.0', 'generator': 'tools/make-door-model.py'},
    'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes, 'animations': animations,
    'materials': [{'name': n, 'pbrMetallicRoughness': {'baseColorFactor': list(m['color']), 'metallicFactor': m['metal'], 'roughnessFactor': m['rough']},
                   **({'alphaMode': 'BLEND'} if m['color'][3] < 1 else {})} for n, m in materials.items()],
    'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
}
js = json.dumps(gltf, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
while len(blob) % 4: blob.append(0)
glb = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(blob)) + b'BIN\x00' + bytes(blob)
out = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'city', 'door', 'door.glb')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'wb').write(glb)
print('wrote', os.path.normpath(out), len(glb), 'bytes')
