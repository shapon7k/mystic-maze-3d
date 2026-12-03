#!/usr/bin/env python3
"""Reads a Prisma3D walking / running .gltf (one clip, three identical gait cycles) and writes src/story/walkRunClips.ts:
one IN-PLACE cycle per clip, quaternions as int16 and the hip position as int16 (1/10000 m), both base64 (little endian)."""
import json, base64, struct, sys

BONES = ['hip','waist','chest','shoulder','neck','head','leftShoulder','leftUpperArm','leftForearm','leftHand',
         'rightShoulder','rightUpperArm','rightForearm','rightHand','leftThigh','leftCalf','leftFoot','rightThigh','rightCalf','rightFoot']

def load(fn):
    j = json.load(open(fn))
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        raw = base64.b64decode(j['buffers'][bv['buffer']]['uri'].split(',', 1)[1])
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return struct.unpack('<%df' % (a['count'] * n), raw[off:off + a['count'] * n * 4])
    anim = j['animations'][0]
    tr = {}
    for c in anim['channels']:
        s = anim['samplers'][c['sampler']]
        tr[(j['nodes'][c['target']['node']]['name'], c['target']['path'])] = (acc(s['input']), acc(s['output']))
    return tr

def cycle(fn, frames, fps=30):
    tr = load(fn)
    rot = {}
    for b in BONES:
        t, v = tr[(b, 'rotation')]
        qs = [list(v[i*4:i*4+4]) for i in range(frames + 1)]
        for i in range(1, len(qs)):  # same hemisphere as the previous key
            if sum(a*b2 for a, b2 in zip(qs[i-1], qs[i])) < 0: qs[i] = [-x for x in qs[i]]
        # the closing key (frame `frames`) is replaced by frame 0 in the runtime, so keep frame 0 as the reference
        rot[b] = qs[:frames]
    t, v = tr[('hip', 'translation')]
    hp = [list(v[i*3:i*3+3]) for i in range(frames + 1)]
    travel = hp[frames][2] - hp[0][2]
    hip = []
    for i in range(frames):
        x, y, z = hp[i]
        hip.append([x, y, (z - hp[0][2]) - travel * i / frames])  # in place: remove the forward travel
    return rot, hip, travel / (frames / fps)

def enc(rot, hip, frames):
    qb = bytearray()
    for b in BONES:
        for q in rot[b]:
            for c in q: qb += struct.pack('<h', max(-32767, min(32767, round(c * 32767))))
    hb = bytearray()
    for h in hip:
        for c in h: hb += struct.pack('<h', max(-32767, min(32767, round(c * 10000))))
    return base64.b64encode(bytes(qb)).decode(), base64.b64encode(bytes(hb)).decode(), (sum(qb) + sum(hb)) % 65521

def chunks(s, n=118):
    return ',\n'.join("  '%s'" % s[i:i+n] for i in range(0, len(s), n))

def clip_ts(const, name, fn, frames):
    rot, hip, speed = cycle(fn, frames)
    q, h, chk = enc(rot, hip, frames)
    return f"""/** {name}: {frames} frames at 30 fps = one gait cycle of {frames/30:.2f} s, feet match {speed:.2f} m/s. */
export const {const}: ClipData = {{
  name: '{name}',
  frames: {frames},
  fps: 30,
  speed: {speed:.3f},
  checksum: {chk},
  rotations: [
{chunks(q)},
  ].join(''),
  hip: [
{chunks(h)},
  ].join(''),
}};
""", speed, chk

if __name__ == '__main__':
    walk_fn, run_fn, out = sys.argv[1], sys.argv[2], sys.argv[3]
    w, ws, wc = clip_ts('WALK_CLIP', 'Walk', walk_fn, 33)
    r, rs, rc = clip_ts('RUN_CLIP', 'Run', run_fn, 18)
    open(out, 'w').write('@@HEADER@@\n' + w + '\n' + r)
    print('walk speed', ws, 'checksum', wc, '| run speed', rs, 'checksum', rc)
