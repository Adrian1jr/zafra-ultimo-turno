# 2) Hornea la luz con Cycles (pip install bpy numpy). Rojo = luna y cielo, verde = lámparas eléctricas, azul = fuego. python hornea.py <carpeta/mapa> [muestras] [partes]
import bpy, sys, json, time, numpy as np
from mathutils import Vector
d = sys.argv[1]; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 256; PARTES = (sys.argv[3] if len(sys.argv) > 3 else 'lm,pts,vol').split(','); J = json.load(open(d + '/geo.json')); f = lambda n, t: np.fromfile(f'{d}/{n}', dtype=t)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; gpu = None
for t in ('METAL', 'OPTIX', 'CUDA', 'HIP'): # usa la tarjeta gráfica que haya; si no hay, el procesador
    try: pr.compute_device_type = t; pr.get_devices()
    except TypeError: continue
    if any(q.type == t for q in pr.devices): gpu = t; break
for q in pr.devices: q.use = q.type == gpu
sc.cycles.device = 'GPU' if gpu else 'CPU'; sc.cycles.samples = SPP; sc.cycles.use_adaptive_sampling = False; sc.cycles.diffuse_bounces = 5; sc.cycles.max_bounces = 5; sc.cycles.sample_clamp_indirect = 8; sc.cycles.caustics_reflective = False
# eje: y arriba -> z arriba
def cv(p): q = np.empty_like(p); q[:, 0] = p[:, 0]; q[:, 1] = -p[:, 2]; q[:, 2] = p[:, 1]; return q
def malla(n, p, i, r, uv=None):
    m = bpy.data.meshes.new(n); nt = len(i) // 3; m.vertices.add(len(p)); m.vertices.foreach_set('co', cv(p).ravel()); m.loops.add(len(i)); m.loops.foreach_set('vertex_index', i.astype(np.int32)); m.polygons.add(nt); m.polygons.foreach_set('loop_start', np.arange(nt, dtype=np.int32) * 3)
    if uv is not None: l = m.uv_layers.new(name='luz'); l.data.foreach_set('uv', uv[i].ravel() if len(uv) == len(p) else uv.ravel())
    if r is not None: a = m.attributes.new('refl', 'FLOAT', 'POINT'); a.data.foreach_set('value', r)
    m.update(calc_edges=True); m.validate(); o = bpy.data.objects.new(n, m); sc.collection.objects.link(o); return o
def mate(n, img=None, k=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeBsdfDiffuse'); t.links.new(b.outputs[0], out.inputs[0])
    if k is None: a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'refl'; t.links.new(a.outputs['Fac'], b.inputs['Color'])
    else: b.inputs['Color'].default_value = (k, k, k, 1)
    if img: x = t.nodes.new('ShaderNodeTexImage'); x.image = img; t.nodes.active = x; x.select = True
    return m
W = J['lado']; img = bpy.data.images.new('LM', W, W, float_buffer=True, alpha=True); lm = malla('LM', f('lm_p.f32', np.float32).reshape(-1, 3), f('lm_i.u32', np.uint32), f('lm_r.f32', np.float32), f('lm_u.f32', np.float32).reshape(-1, 2)); lm.data.materials.append(mate('lm', img)); oc = malla('OC', f('oc_p.f32', np.float32).reshape(-1, 3), f('oc_i.u32', np.uint32), f('oc_r.f32', np.float32)); oc.data.materials.append(mate('oc'))
def puntos(n, a):
    N = len(a); S = int(np.ceil(np.sqrt(N))); P = a[:, :3]; Q = a[:, 3:]; h = np.where(np.abs(Q[:, 1:2]) > .9, np.array([[1., 0, 0]], np.float32), np.array([[0, 1., 0]], np.float32)); U = np.cross(h, Q); U /= np.linalg.norm(U, axis=1, keepdims=True); V = np.cross(Q, U); e = .003; v = np.stack([P - U * e - V * e * .58, P + U * e - V * e * .58, P + V * e * 1.15], 1).reshape(-1, 3).astype(np.float32); x = (np.arange(N) % S).astype(np.float32); y = (np.arange(N) // S).astype(np.float32); uv = np.stack([np.stack([x - .1, y + .1], 1), np.stack([x + 1.1, y + .1], 1), np.stack([x + .5, y + 1.25], 1)], 1).reshape(-1, 2) / S
    im = bpy.data.images.new(n, S, S, float_buffer=True, alpha=True); o = malla(n, v, np.arange(N * 3, dtype=np.uint32), None, uv.astype(np.float32)); o.data.materials.append(mate(n, im, .5)); 
    for k in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'): setattr(o, k, False)
    return o, im, N, S
C = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]; Lu = J['luna']; s = bpy.data.lights.new('luna', 'SUN'); s.energy = Lu['w']; s.angle = .022; s.color = C[0]; so = bpy.data.objects.new('luna', s); dv = Vector((Lu['d'][0], -Lu['d'][2], Lu['d'][1])); so.rotation_euler = dv.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 0, 0, 1); bg.inputs[1].default_value = Lu['cielo']
for l in J['luces']:
    t = {'punto': 'POINT', 'spot': 'SPOT', 'area': 'AREA'}[l['t']]; q = bpy.data.lights.new('l', t); q.energy = l['w']; q.color = C[l['g']]
    if t != 'AREA': q.shadow_soft_size = l['r']
    if t == 'SPOT': q.spot_size = l['a']; q.spot_blend = .5
    if t == 'AREA': q.shape = 'RECTANGLE'; q.size, q.size_y = l['s']
    o = bpy.data.objects.new('l', q); x, y, z = l['p']; o.location = (x, -z, y)
    if l.get('d'): v = l['d']; o.rotation_euler = (-Vector((v[0], -v[2], v[1]))).to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(o)
def bake(o, im, spp, margen=0):
    t = time.time(); sc.cycles.samples = spp
    for x in bpy.data.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=margen, use_clear=True); a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); print(o.name, im.size[0], spp, 'muestras', round(time.time() - t, 1), 's', flush=True); return a.reshape(im.size[1], im.size[0], 4)
if 'lm' in PARTES: np.save(d + '/lm.npy', bake(lm, img, SPP)[..., :4].astype(np.float32))
for n, k in (('pts', 1), ('vol', .25)):
    if n in PARTES:
        o, im, N, S = puntos(n, f(n + '.f32', np.float32).reshape(-1, 6)); a = bake(o, im, max(16, int(SPP * k))).reshape(-1, 4)[:N, :3]; np.save(f'{d}/{n}.npy', a.astype(np.float32)); o.hide_render = True; print(n, N, 'media', a.mean(0).round(4), 'max', a.max(0).round(2))
