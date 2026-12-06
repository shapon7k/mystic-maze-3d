#!/usr/bin/env python3
"""
Packs the 8 NPC animation glTF files (each one is the full Jack model + ONE animation of 20 bones) into one small
animation-only GLB: skeleton bone nodes + 8 named clips, no meshes, no textures (about 1 MB instead of 40 MB).

    python3 tools/pack_npc_animations.py <folder with the 8 .gltf files> [out.glb]

The clips are made IN PLACE: the hip's forward travel (z) is removed (the game moves the actor, the clip only moves the body), and
the hip's x / z are re-centred on the first frame. The authored ground speed of each clip is printed (the game uses it to match the
feet to the real speed, see src/story/npcAnimations.ts). The two long idle clips are resampled to 15 fps.
Needs numpy only.
"""
import base64, json, struct, sys, os
import numpy as np

# clip name in the game -> (source file, resample fps or None)
CLIPS = {
    'NPC_HappyWalk':   ('hapy_walkimg_for_npc.gltf', None),
    'NPC_PanicRun':    ('panic_run_for_npc.gltf', None),
    'NPC_LookBackRun': ('look_back_run_for_NPC.gltf', None),
    'NPC_Waiting':     ('waiting.gltf', 15),
    'NPC_Defensive':   ('defensive_position_for_NPC.gltf', 15),
    'NPC_Wave':        ('waving.gltf', None),
    'NPC_JumpUp':      ('jump_up.gltf', None),
    'NPC_SideKicks':   ('action_side_kicks.gltf', None),
}


def accessor(j, i):
    a = j['accessors'][i]
    bv = j['bufferViews'][a['bufferView']]
    raw = base64.b64decode(j['buffers'][bv['buffer']]['uri'].split(',', 1)[1])
    n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(raw, dtype=np.float32, count=a['count'] * n, offset=off).reshape(a['count'], n).copy()


def slerp(q0, q1, t):
    d = np.sum(q0 * q1, axis=-1, keepdims=True)
    q1 = np.where(d < 0, -q1, q1)
    d = np.abs(d)
    out = np.empty_like(q0)
    close = (d > 0.9995)[..., 0]
    th = np.arccos(np.clip(d, -1, 1))
    s = np.sin(th)
    s = np.where(s < 1e-6, 1, s)
    a = np.sin((1 - t) * th) / s
    b = np.sin(t * th) / s
    out = a * q0 + b * q1
    out[close] = (q0 + t * (q1 - q0))[close]
    return out / np.linalg.norm(out, axis=-1, keepdims=True)


def load(path, fps):
    j = json.load(open(path))
    an = j['animations'][0]
    tracks = {}
    for c in an['channels']:
        name = j['nodes'][c['target']['node']]['name']
        s = an['samplers'][c['sampler']]
        tracks[(name, c['target']['path'])] = (accessor(j, s['input'])[:, 0], accessor(j, s['output']))
    t = next(iter(tracks.values()))[0]
    dur = float(t[-1])
    if fps:  # resample (rotations by slerp, translation linear)
        n = int(round(dur * fps)) + 1
        nt = np.linspace(0, dur, n).astype(np.float32)
        res = {}
        for k, (ot, v) in tracks.items():
            idx = np.clip(np.searchsorted(ot, nt, side='right') - 1, 0, len(ot) - 2)
            f = ((nt - ot[idx]) / np.maximum(ot[idx + 1] - ot[idx], 1e-9))[:, None].astype(np.float32)
            res[k] = (nt, slerp(v[idx], v[idx + 1], f) if k[1] == 'rotation' else v[idx] + (v[idx + 1] - v[idx]) * f)
        tracks, t = res, nt
    return j, tracks, t, dur


def main():
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else 'npc_animations.glb'
    ref = None
    bones = None
    anims, blob, views, accs = [], bytearray(), [], []

    def add(arr, typ):
        while len(blob) % 4:
            blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes})
        blob.extend(arr.tobytes())
        accs.append({'bufferView': len(views) - 1, 'componentType': 5126, 'count': int(arr.shape[0]), 'type': typ})
        if typ == 'SCALAR':
            accs[-1]['min'] = [float(arr.min())]
            accs[-1]['max'] = [float(arr.max())]
        return len(accs) - 1

    info = {}
    for name, (fn, fps) in CLIPS.items():
        j, tracks, t, dur = load(os.path.join(src, fn), fps)
        if ref is None:
            ref = j
            bones = sorted({k[0] for k in tracks})
            nodes = [n for n in j['nodes'] if n.get('name') in bones]
        hip = tracks[('hip', 'translation')][1].copy()
        travel = float(hip[-1, 2] - hip[0, 2])
        hip[:, 0] -= hip[0, 0]  # the hip starts over the actor's origin (x)
        if abs(travel) > 0.5:
            # a travelling clip (walk, run, a slow back-away ...): remove the straight-line travel, keep the up / down and sway of the body
            hip[:, 2] = hip[:, 2] - (hip[0, 2] + (hip[-1, 2] - hip[0, 2]) * (t / t[-1]))
        else:
            hip[:, 2] -= hip[0, 2]
        tracks[('hip', 'translation')] = (t, hip)
        time_acc = add(t.astype(np.float32).reshape(-1, 1), 'SCALAR')
        samplers, channels = [], []
        for (bn, path), (_, v) in sorted(tracks.items()):
            if bn not in bones:
                continue
            si = len(samplers)
            samplers.append({'input': time_acc, 'output': add(v.astype(np.float32), 'VEC4' if path == 'rotation' else 'VEC3'), 'interpolation': 'LINEAR'})
            channels.append({'sampler': si, 'target': {'node': bones.index(bn), 'path': path}})
        anims.append({'name': name, 'samplers': samplers, 'channels': channels})
        info[name] = (dur, travel, travel / dur)
    gnodes = []
    for b in bones:
        src_node = next(n for n in nodes if n['name'] == b)
        n = {'name': b}
        for k in ('translation', 'rotation', 'scale'):
            if k in src_node:
                n[k] = src_node[k]
        gnodes.append(n)
    gltf = {
        'asset': {'version': '2.0', 'generator': 'tools/pack_npc_animations.py'},
        'scene': 0, 'scenes': [{'nodes': list(range(len(gnodes)))}], 'nodes': gnodes,
        'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
    }
    js = json.dumps(gltf, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    while len(blob) % 4:
        blob.append(0)
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    open(out, 'wb').write(glb)
    print('wrote', out, len(glb) // 1024, 'KB;', len(anims), 'clips,', len(bones), 'bones')
    for k, (d, tr, sp) in info.items():
        print('  %-16s %6.2f s   root travel %7.3f m   authored ground speed %5.2f m/s' % (k, d, tr, max(0.0, sp) if abs(tr) > 0.5 else 0.0))


main()
