# Paliacates: un triángulo de tela que se ata a la nuca de cada cuerpo y cae sobre el pecho, simulado en Blender (pip install bpy numpy).
# python tools/efectos/pano.py public/z salida.bin        Por cuerpo, 1089 vértices: posición (3 int16 / 8192), 4 huesos y 4 pesos (uint8).
import sys, json, struct, subprocess, tempfile, os, numpy as np
LADO = 64                                                  # divisiones del lado mayor; src/ropa.js arma la misma malla
# escala, altura de arranque, fuerza del nudo, holgura del lazo
CUERPOS = {'zPxl': (1, .055, 40, .035), 'zSir': (1, .03, 60, .06), 'zWoman': (.95, .03, 25, .09)}
def lee(f):                                                # malla y pesos de un .glb sin comprimir
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); d = b[28 + n:]; p = j['meshes'][0]['primitives'][0]; T = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; C = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def ac(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); c = C[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or t.itemsize * c
        return np.stack([np.frombuffer(d, t, a['count'], o + k * t.itemsize) if s == t.itemsize else np.ndarray((a['count'],), t, d, o + k * t.itemsize, (s,)) for k in range(c)], 1)
    A = p['attributes']; W = ac(A['WEIGHTS_0']).astype(float); return ac(A['POSITION']).astype(float), ac(p['indices']).reshape(-1, 3).astype(int), ac(A['JOINTS_0']).astype(int), W / W.sum(1, keepdims=True), np.linalg.inv(ac(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1))[:, :3, 3]
def uno(f, id_, out, *aj):
    import bpy, math; from mathutils import Vector; from mathutils.bvhtree import BVHTree
    P, tri, J, S, hueso = lee(f); esc, alto, nudo, hol = map(float, aj) if aj else CUERPOS[id_]; cuello = hueso[4]
    B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1); A = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
    # sólo de la cintura para arriba, con las costuras fundidas
    key, inv = np.unique(np.round(P * 2000).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); W = np.zeros((len(key), 3)); np.add.at(W, inv, P); W /= np.bincount(inv)[:, None]; H = np.zeros((len(P), 22)); np.add.at(H, (np.arange(len(P))[:, None], J), S); G = np.zeros((len(key), 22)); np.add.at(G, inv, H); G /= np.bincount(inv)[:, None]
    t = inv[tri[(P[tri][:, :, 1] >= 1).all(1)]]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; bvh = BVHTree.FromPolygons([Vector(q) for q in W], [tuple(q) for q in t.tolist()])
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; me = bpy.data.meshes.new('cuerpo'); me.from_pydata(B(W).tolist(), [], t.tolist()); me.update(); cu = bpy.data.objects.new('cuerpo', me); sc.collection.objects.link(cu); cu.modifiers.new('c', 'COLLISION'); k = cu.collision; k.thickness_outer = .005; k.thickness_inner = .05; k.cloth_friction = 14; k.damping = .4
    def radio(y, a):
        d = Vector((math.sin(a), 0, math.cos(a))); h = bvh.ray_cast(Vector((cuello[0], y, cz)) + d * .4, -d, .4); return .4 - h[3] if h[0] else .05
    yc = cuello[1] + .035; cz = cuello[2] + .01; an = np.linspace(0, 2 * np.pi, 48, endpoint=False); R = np.array([radio(yc, a) for a in an]); C = np.stack([R * np.sin(an), R * np.cos(an)]); per = np.hypot(*(np.roll(C, -1, 1) - C)).sum()
    n = LADO; La = .37 * esc; Q, F, ide = malla(n); lazo = per * 1.12 + hol; frente = max(radio(y, a) for y in np.arange(yc + alto - .05, yc + alto + .012, .01) for a in np.linspace(-1.2, 1.2, 13)); r0 = max(R.max() + .03, frente + .012, lazo / 2 / np.pi * 1.32)
    ang = Q[:, 0] * La / r0; cae = Q[:, 1] * La; ab = np.clip(ang, -np.pi * .985, np.pi * .985); so = np.abs(ang - ab) * r0; rr = r0 + cae * .3 + .16 * so; X = np.stack([cuello[0] + np.sin(ab) * rr, yc + alto - cae * .93 - so * .55, cz + np.cos(ab) * rr - so * .75], -1) + np.random.default_rng(3).normal(0, .0012, (len(Q), 3)); patron = X.copy()
    for i, q in enumerate(X):                              # lo que arrancaría dentro de un hombro empieza apoyado encima
        h = bvh.ray_cast(Vector((q[0], yc + .06, q[2])), Vector((0, -1, 0)), .5)
        if h[0] and np.hypot(q[0] - cuello[0], q[2] - cz) > r0 * .9 and h[0][1] + .014 > q[1]: X[i, 1] = h[0][1] + .014
    ip = min(max(int(round((1 - lazo / 2 / La) / 2 * n)), 2), n // 2 - 6); cose = [(ide[ip + a, m], ide[n - ip - a, m]) for a in (0, 1) for m in (0, 1, 2) if (ip + a, m) in ide and (n - ip - a, m) in ide]
    mt = bpy.data.meshes.new('tela'); mt.from_pydata(B(X).tolist(), [list(c) for c in cose], F); mt.update(); te = bpy.data.objects.new('tela', mt); sc.collection.objects.link(te); bpy.context.view_layer.objects.active = te; te.shape_key_add(name='Basis'); kp = te.shape_key_add(name='patron'); kp.data.foreach_set('co', B(patron).ravel()); kp.value = 0
    c = te.modifiers.new('tela', 'CLOTH'); s = c.settings; s.rest_shape_key = kp; s.quality = 9; s.mass = .22; s.air_damping = 1.2; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = .06; s.tension_damping = s.compression_damping = 6; s.shear_damping = 5; s.bending_damping = .4; s.use_sewing_springs = True; s.sewing_force_max = nudo
    k = c.collision_settings; k.collision_quality = 4; k.distance_min = .004; k.use_self_collision = True; k.self_distance_min = .0035; k.friction = 12; k.self_friction = 6
    # primero se ata, después cae
    for q, p in ((1, .04), (18, .04), (34, 1.)): s.effector_weights.gravity = p; s.effector_weights.keyframe_insert('gravity', frame=q)
    fin = 120; sc.frame_start = 1; sc.frame_end = c.point_cache.frame_end = fin
    for f in range(1, fin + 1): sc.frame_set(f)
    X = A(np.array([q.co[:] for q in te.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().vertices])); assert X[:, 1].min() > cuello[1] - .4, id_ + ': la tela se cayó'
    # cada punto sigue a la piel que tiene debajo; los brazos jalan poco para que no se estire
    Z = np.zeros((len(X), 22))
    for i, q in enumerate(X):
        o, _, f, _ = bvh.find_nearest(Vector(q)); a, b, c = W[t[f]]; v0, v1, v2 = b - a, c - a, np.array(o) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; de = d00 * d11 - d01 * d01 or 1e-12; v = np.clip((d11 * d20 - d01 * d21) / de, 0, 1); w = np.clip((d00 * d21 - d01 * d20) / de, 0, 1); Z[i] = (1 - v - w) * G[t[f, 0]] + v * G[t[f, 1]] + w * G[t[f, 2]]
    Z[:, 7:10] *= .3; Z[:, 11:14] *= .3; Z[:, 5] *= .15; Z = np.clip(Z, 0, None); Z /= Z.sum(1, keepdims=True); ve = [set() for _ in Q]
    for f in F:
        for a in f: ve[a].update(f)
    for _ in range(10): Z = np.array([Z[list(q)].mean(0) for q in ve])
    top = np.argsort(-Z, 1)[:, :4]; w = np.take_along_axis(Z, top, 1); w /= w.sum(1, keepdims=True); w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1)
    r = np.zeros(len(X), [('p', '<i2', 3), ('j', 'u1', 4), ('w', 'u1', 4)]); r['p'] = np.round(X * 8192); r['j'] = top; r['w'] = w; open(out, 'wb').write(r.tobytes()); print(id_, 'lazo', round(lazo, 3), 'arranque', round(r0, 3), X.min(0).round(3), X.max(0).round(3))
def malla(n):                                              # p a lo largo del lado mayor (-1 a 1), q hacia la punta (0 a 1)
    ide = {}; Q = []; F = []
    for j in range(n // 2 + 1):
        for i in range(j, n - j + 1): ide[i, j] = len(Q); Q.append((i / n * 2 - 1, j / (n / 2)))
    for j in range(n // 2):
        for i in range(j, n - j):
            a, b, c, d = ide[i, j], ide[i + 1, j], ide.get((i + 1, j + 1)), ide.get((i, j + 1))
            if c is not None and d is not None: F.append((a, b, c, d))
            elif c is not None or d is not None: F.append((a, b, c if c is not None else d))
    return np.array(Q), F, ide
if len(sys.argv) > 4: uno(*sys.argv[2:])
else:                                                      # cada cuerpo en su propio proceso, a la vez
    D, out = sys.argv[1:3]; tmp = tempfile.mkdtemp(); L = [(subprocess.Popen([sys.executable, '-I', os.path.abspath(__file__), '-', f'{D}/{k}.glb', k, f'{tmp}/{k}']), k) for k in CUERPOS]; assert all(p.wait() == 0 for p, _ in L); open(out, 'wb').write(b''.join(open(f'{tmp}/{k}', 'rb').read() for k in CUERPOS)); print(os.path.getsize(out), 'bytes')
