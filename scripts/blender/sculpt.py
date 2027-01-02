"""Clay for the cast: signed distance fields meshed with surface nets, plus swept
locks, lathes and decals. Blender space: Z up, characters face +Y, right is +X.
"""
import bpy, math, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

pi, tau = math.pi, math.tau
def A(*v): return np.array(v, float)
def unit(v):
    v = np.asarray(v, float)
    return v / max(1e-9, np.linalg.norm(v))
def rgb(c): return np.asarray(c, float) if not isinstance(c, int) else A(c >> 16, (c >> 8) & 255, c & 255) / 255
def mix(a, b, t): return a + (b - a) * t
def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)
def euler(pitch=0, yaw=0, roll=0):
    """Degrees. Pitch leans forward, yaw turns left, roll leans right."""
    a, b, c = np.radians([-pitch, yaw, roll])
    X = np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]])
    Z = np.array([[math.cos(b),-math.sin(b),0],[math.sin(b),math.cos(b),0],[0,0,1]])
    Y = np.array([[math.cos(c),0,math.sin(c)],[0,1,0],[-math.sin(c),0,math.cos(c)]])
    return Z @ X @ Y

# ---------------------------------------------------------------- fields
def ball(c, r, rot=None):
    c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), 3)
    def f(p):
        q = p - c
        if rot is not None: q = q @ rot
        a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / r**2, axis=1)
        return a * (a - 1) / np.maximum(b, 1e-6)
    f.box = (c - r.max(), c + r.max())
    return f
def cone(a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a; l = d @ d
    def f(p):
        t = np.clip((p - a) @ d / l, 0, 1)
        return np.linalg.norm(p - a - t[:, None] * d, axis=1) - mix(ra, rb, t)
    m = max(ra, rb); f.box = (np.minimum(a, b) - m, np.maximum(a, b) + m)
    return f
def limb(*pts):
    """A chain of round cones given as (x,y,z,r) points."""
    fs = [cone(p[:3], q[:3], p[3], q[3]) for p, q in zip(pts, pts[1:])]
    def f(p): return np.min([g(p) for g in fs], axis=0)
    f.box = (np.min([g.box[0] for g in fs], 0), np.max([g.box[1] for g in fs], 0))
    return f
def block(c, half, r=.02, rot=None):
    c, half = np.asarray(c, float), np.asarray(half, float)
    def f(p):
        q = p - c
        if rot is not None: q = q @ rot
        q = np.abs(q) - half + r
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    m = np.linalg.norm(half); f.box = (c - m, c + m)
    return f

def muscle(a, b, r, off=0, flat=1, over=.5):
    """A spindle laid along a limb from a to b, pushed out by `off`. `over` rounds its ends past the points."""
    a, b = np.asarray(a, float) + off, np.asarray(b, float) + off; d = unit(b-a); e = unit(np.cross(d, A(0,1,0) if abs(d[1]) < .9 else A(1,0,0)))
    return ball((a+b)/2, (r, r*flat, np.linalg.norm(b-a)/2 + r*over), np.stack([e, np.cross(d, e), d], 1))
def mottle(V, scale, seed=0):
    """Cheap smooth blotches between 0 and 1."""
    p = np.asarray(V)*scale + seed
    w = p + 1.3*np.sin(p[:, [1,2,0]]*1.7 + seed)
    return np.clip(.5 + .5*(np.sin(w[:,0]+w[:,1]*.6)*np.sin(w[:,1]*1.3-w[:,2]*.7) + .5*np.sin(w[:,2]*2.1+w[:,0]*1.9)*np.sin(w[:,1]*2.3)), 0, 1)

class Clay:
    def __init__(self): self.ops = []
    def add(self, f, k=.05): self.ops.append((1, f, k)); return self
    def cut(self, f, k=.02): self.ops.append((-1, f, k)); return self
    def keep(self, f, k=.02): self.ops.append((0, f, k)); return self
    def relief(self, f):
        """Displace the surface built so far. Positive values press inwards, so folds and seams are creases."""
        self.ops.append((2, f, 0)); return self
    def both(self, make, k=.05, cut=False):
        for s in (-1, 1): (self.cut if cut else self.add)(make(s), k)
        return self
    def __call__(self, p):
        d = None
        for op, f, k in self.ops:
            v = f(p)
            if d is None: d = v; continue
            if op == 2: d = d + v; continue
            if op == 1:
                h = np.maximum(k - np.abs(d - v), 0) / k; d = np.minimum(d, v) - h*h*k/4
            else:
                if op == -1: v = -v
                h = np.maximum(k - np.abs(d - v), 0) / k; d = np.maximum(d, v) + h*h*k/4
        return d
    def normal(self, p, e=.002):
        g = np.stack([self(p + A(*np.eye(3)[i]) * e) - self(p - A(*np.eye(3)[i]) * e) for i in range(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def hit(self, o, d, far=2.0):
        """March rays (n,3) to the surface."""
        o = np.asarray(o, float).copy(); d = np.asarray(d, float); t = np.zeros(len(o))
        for _ in range(70): t = np.minimum(t + self(o + t[:, None]*d)*.8, far)
        return o + t[:, None]*d
    def mesh(self, h=.016):
        boxes = [f.box for op, f, k in self.ops if op == 1]
        lo = np.min([b[0] for b in boxes], 0) - 3*h; hi = np.max([b[1] for b in boxes], 0) + 3*h
        n = np.ceil((hi - lo) / h).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
        F = np.concatenate([self(g) for g in np.array_split(G, max(1, len(G)//200000))]).reshape(n)
        return surface_nets(F, lo, h, self)

def surface_nets(F, lo, h, field):
    inside = F < 0
    shape = tuple(s - 1 for s in F.shape)
    acc = np.zeros(shape + (3,)); cnt = np.zeros(shape)
    corner = lambda a, o: a[o[0]:o[0]+shape[0], o[1]:o[1]+shape[1], o[2]:o[2]+shape[2]]
    for axis in range(3):
        u, v = [i for i in range(3) if i != axis]
        for i in (0, 1):
            for j in (0, 1):
                a = [0,0,0]; a[u] = i; a[v] = j; b = a.copy(); b[axis] = 1
                fa, fb = corner(F, a), corner(F, b)
                cross = corner(inside, a) != corner(inside, b)
                with np.errstate(divide='ignore', invalid='ignore'): t = np.where(cross, fa / (fa - fb), 0)
                for k in range(3): acc[..., k] += cross * (a[k] + (t if k == axis else 0))
                cnt += cross
    idx = -np.ones(shape, int); live = cnt > 0
    idx[live] = np.arange(live.sum())
    V = (np.argwhere(live) + acc[live] / cnt[live][:, None]) * h + lo
    quads = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        sl0 = [slice(None)]*3; sl1 = [slice(None)]*3
        sl0[axis] = slice(0, -1); sl1[axis] = slice(1, None)
        cross = np.argwhere(inside[tuple(sl0)] != inside[tuple(sl1)])
        cross = cross[(cross[:, u] > 0) & (cross[:, v] > 0) & (cross[:, u] < F.shape[u]-1) & (cross[:, v] < F.shape[v]-1)]
        du = np.zeros(3, int); du[u] = 1; dv = np.zeros(3, int); dv[v] = 1
        q = np.stack([idx[tuple((cross - o).T)] for o in (du + dv, dv, 0*du, du)], 1)
        flip = ~inside[tuple(cross.T)]
        q[flip] = q[flip][:, ::-1]
        quads.append(q)
    for _ in range(2): V = V - field.normal(V) * field(V)[:, None] * .9
    return V, [tuple(q) for q in np.concatenate(quads)]

# ---------------------------------------------------------------- the figure under construction
MATTE, SATIN, METAL, GLOW = (0, 0), (.35, 0), (1, 0), (0, 1)
# What a surface is made of. The game's shader gives each one its own grain and sheen.
KINDS = dict(plain=0, cloth=.2, fur=.3, leather=.4, bone=.5, skin=.6, hide=.7, hair=.8, crest=.9, eye=1)
STRANDS = ('fur', 'hair', 'crest')
class Figure:
    def __init__(self, name): self.name = name; self.parts = []; self.kind = 'plain'
    def put(self, V, F, color, bones, mat=MATTE, power=5, open_=False, along=0):
        V = np.asarray(V, float)
        C = color(V) if callable(color) else np.broadcast_to(rgb(color) if isinstance(color, int) else color, (len(V), 3))
        F = [tuple(int(i) for i in f) for f in F]
        # Point closed shapes outwards so the occlusion rays leave the surface.
        if not open_ and sum(V[f[0]] @ np.cross(V[f[i]], V[f[i+1]]) for f in F for i in range(1, len(f)-1)) < 0: F = [f[::-1] for f in F]
        self.parts.append(dict(V=V, F=F, C=np.array(C, float), mat=mat, bones=bones, power=power, open=open_, kind=KINDS[self.kind], along=along))
    def clay(self, clay, color, bones, mat=MATTE, h=.016, ratio=.6, power=5):
        V, F = clay.mesh(h)
        if ratio < 1: V, F = decimate(V, F, ratio)
        self.put(V, F, color, bones, mat, power)

    def lock(self, pts, width, color, bones, mat=SATIN, flat=.36, face=None, n=7, seg=9, taper=None, tip=None):
        """A swept, tapered blade. `face` is the direction its broad side looks."""
        P = spline(pts, seg); T = np.gradient(P, axis=0); u = np.linspace(0, 1, len(P))
        shape = taper(u) if taper else np.interp(u, [0,.12,.4,.75,1], [.62,.86,1,.62,.02])
        V, C = [], []; c0 = rgb(color) if isinstance(color, int) else color
        c1 = rgb(tip) if tip is not None else c0
        for i, p in enumerate(P):
            t = unit(T[i]); f = np.asarray(face(p) if callable(face) else face if face is not None else p - A(0,0,p[2]), float)
            f = unit(f - t*(f @ t)); s = np.cross(t, f)
            for j in range(n):
                a = tau*j/n
                V.append(p + width*shape[i]*(math.cos(a)*s + math.sin(a)*f*flat))
                C.append(mix(c0, c1, u[i]))
        F = [tuple((i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j)) for i in range(len(P)-1) for j in range(n)]
        F += [tuple(range(n))[::-1], tuple(range((len(P)-1)*n, len(P)*n))]
        if self.kind in STRANDS:
            # Hair keeps a round-the-lock coordinate in place of a metal value.
            around = np.tile(np.abs(np.arange(n)/n*2 - 1), len(P))
            mat = np.c_[around, np.zeros(len(around))]
            flow = np.repeat([unit(t) for t in T], n, 0)
        self.put(V, F, np.array(C), bones, mat, along=np.repeat(u, n)); self.parts[-1]['ring'] = n
        if self.kind in STRANDS: self.parts[-1]['flow'] = flow
    def tube(self, pts, r, color, bones, mat=METAL, n=6, closed=False, seg=1):
        P = np.asarray(pts, float) if seg == 1 else spline(pts, seg)
        R = np.broadcast_to(r, len(P)) if np.isscalar(r) else np.interp(np.linspace(0,1,len(P)), np.linspace(0,1,len(r)), r)
        V = []; side = None
        for i, p in enumerate(P):
            a, b = (P[i-1], P[(i+1) % len(P)]) if closed else (P[max(i-1,0)], P[min(i+1,len(P)-1)])
            t = unit(b - a)
            if side is None: side = unit(np.cross(t, A(.31,.62,.72)))
            side = unit(side - t*(side @ t)); up = np.cross(t, side)
            V += [p + R[i]*(math.cos(tau*j/n)*side + math.sin(tau*j/n)*up) for j in range(n)]
        m = len(P); F = [(i*n+j, i*n+(j+1)%n, ((i+1)%m)*n+(j+1)%n, ((i+1)%m)*n+j) for i in range(m if closed else m-1) for j in range(n)]
        if not closed: F += [tuple(range(n))[::-1], tuple(range((m-1)*n, m*n))]
        self.put(V, F, color, bones, mat)
    def sheet(self, grid, color, bones, mat=MATTE, wrap=False, power=5):
        """rows x cols of points."""
        G = np.asarray(grid, float); r, c = G.shape[:2]
        F = [(i*c+j, i*c+(j+1)%c, (i+1)*c+(j+1)%c, (i+1)*c+j) for i in range(r-1) for j in range(c if wrap else c-1)]
        self.put(G.reshape(-1, 3), F, color, bones, mat, power, open_=True)
    def gem(self, c, size, color, bones, facing=(0,1,0), mat=SATIN, n=6, spin=0):
        """Faceted cabochon. size = half width, half height, depth."""
        f = unit(facing); up = unit(A(0,0,1) - f*f[2]) if abs(f[2]) < .95 else A(0,1,0); s = np.cross(f, up)
        w, h, d = size; c = np.asarray(c, float); V = []
        for k, z in ((1, 0), (.62, 1)):
            V += [c + k*(w*math.sin(tau*j/n+spin)*s + h*math.cos(tau*j/n+spin)*up) + f*d*z for j in range(n)]
        V.append(c + f*d*1.12)
        F = [(j, (j+1)%n, n+(j+1)%n, n+j) for j in range(n)] + [(n+j, n+(j+1)%n, 2*n) for j in range(n)]
        # Facets need split corners to stay crisp.
        W, H = [], []
        for q in F: H.append(tuple(range(len(W), len(W)+len(q)))); W += [V[i] for i in q]
        base = rgb(color) if isinstance(color, int) else color
        shade = np.concatenate([np.repeat((base*(.72+.42*((k*7)%5)/4))[None], len(q), 0) for k, q in enumerate(H)])
        self.put(W, H, np.clip(shade, 0, 1), bones, mat)
    def decal(self, surface, outline, color, bones, lift=.003, frm=(0,1,0), mat=MATTE, step=.012, back=.6):
        """Stamp a 2D polygon (x,z) onto a clay surface, looking along -frm."""
        out = np.asarray(outline, float); lo, hi = out.min(0), out.max(0)
        pts = [Vector(p) for p in out]; m = len(pts)
        inner = [Vector((x, z)) for x in np.arange(lo[0]+step/2, hi[0], step) for z in np.arange(lo[1]+step/2, hi[1], step)]
        v, _, f, *_ = delaunay_2d_cdt(pts + inner, [], [list(range(m))], 1, 1e-6)
        d = unit(frm); P = np.array([[q[0], 0, q[1]] for q in v]) + d*back
        S = surface.hit(P, np.broadcast_to(-d, P.shape)); N = surface.normal(S)
        self.put(S + N*lift, [tuple(q) for q in f], color, bones, mat, open_=True)

def spline(pts, seg=8):
    P = np.asarray(pts, float)
    if len(P) == 2: P = np.array([P[0], (P[0]+P[1])/2, P[1]])
    E = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for i in range(1, len(E)-2):
        a, b, c, d = E[i-1:i+3]; last = i == len(E)-3
        for t in np.linspace(0, 1, seg + last, endpoint=last):
            out.append(.5*((2*b) + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-3*c+d-a)*t**3))
    return np.array(out)
def decimate(V, F, ratio):
    me = bpy.data.meshes.new('tmp'); me.from_pydata([tuple(v) for v in V], [], F); ob = bpy.data.objects.new('tmp', me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = ratio
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    W = np.empty(len(ev.vertices)*3); ev.vertices.foreach_get('co', W)
    G = [tuple(p.vertices) for p in ev.polygons]
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return W.reshape(-1, 3), G
def circle(c, rx, ry=None, n=28, rot=0, normal=None):
    ry = ry or rx; a = np.arange(n)*tau/n
    return np.stack([c[0] + rx*np.cos(a), c[1] + ry*np.sin(a), np.full(n, c[2])], 1)

# ---------------------------------------------------------------- bake down to one skinned mesh
def assemble(fig, rig=None, scale=1.0):
    V = np.concatenate([p['V'] for p in fig.parts]); F = []; o = 0
    for p in fig.parts: F += [tuple(int(i)+o for i in f) for f in p['F']]; o += len(p['V'])
    C = np.concatenate([p['C'] for p in fig.parts])
    M = np.concatenate([np.broadcast_to(p['mat'], (len(p['V']), 2)) for p in fig.parts])
    me = bpy.data.meshes.new(fig.name); me.from_pydata([tuple(v) for v in V], [], F); me.validate(); me.update()
    N = np.empty(len(V)*3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    # Painted occlusion gives folds and overlaps depth without a texture.
    tree = BVHTree.FromPolygons([tuple(v) for v in V], F); rnd = np.random.default_rng(4)
    D = rnd.normal(size=(26, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); D[:, 2] = np.abs(D[:, 2])*.8 + D[:, 2]*.2
    size = rig.scale if rig else scale; ao = np.zeros(len(V))
    sides = np.concatenate([np.full(len(p['V']), p['open']) for p in fig.parts])
    def exposure(p, n):
        q = Vector(p + n*.006*size); lit = tot = 0
        for d in D:
            w = d @ n
            if w < .08: d = d - 2*w*n; w = -w
            hit = tree.ray_cast(q, Vector(d), .42*size)[3]; tot += w
            lit += w if hit is None else w*min(1, (hit/(.42*size))**.8)*.8
        return lit/max(tot, 1e-6)
    for i, (p, n) in enumerate(zip(V, N)): ao[i] = max(exposure(p, n), exposure(p, -n)) if sides[i] else exposure(p, n)
    # A few rays per point leave speckles. Relax the shade across neighbouring points.
    E = np.empty(len(me.edges)*2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    for _ in range(4):
        total = np.bincount(E[:,0], ao[E[:,1]], len(V)) + np.bincount(E[:,1], ao[E[:,0]], len(V)); near = np.bincount(E.ravel(), minlength=len(V))
        ao = np.where(near > 0, ao*.35 + .65*total/np.maximum(near, 1), ao)
    # Locks of hair pass through each other. Share their shade around and along the strand.
    o = 0
    for p in fig.parts:
        m = len(p['V'])
        if p.get('ring') and 'flow' in p:
            q = ao[o:o+m].reshape(-1, p['ring']); mean = np.pad(q.mean(1), 1, mode='edge'); mean = (mean[:-2] + 2*mean[1:-1] + mean[2:])/4
            ao[o:o+m] = (q*.25 + mean[:, None]*.75).ravel()
        o += m
    k = np.where(M[:, 1] > .5, 1, .5 + .5*smooth(.12, .85, ao))[:, None]
    C = np.clip(C * k**A(.8, 1, .92), 0, 1)
    # Strand direction rides in the colour of the hair, and its pigment in the unused glow value.
    o = 0
    for p in fig.parts:
        m = len(p['V'])
        if 'flow' in p:
            M[o:o+m, 1] = np.clip(C[o:o+m].max(1)/.30, 0, 1); v = np.clip(p['flow']*.5 + .5, 0, 1)
            C[o:o+m] = np.where(v <= .0031308, v*12.92, 1.055*np.maximum(v, 1e-6)**(1/2.4) - .055)
        o += m
    col = me.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
    col.data.foreach_set('color_srgb', np.c_[C, np.ones(len(C))].ravel())
    uv = me.uv_layers.new(name='Finish'); li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
    uv.data.foreach_set('uv', np.c_[M[li, 0], 1 - M[li, 1]].ravel())
    detail = np.concatenate([np.c_[np.full(len(p['V']), p['kind']), np.broadcast_to(p['along'], len(p['V']))] for p in fig.parts])
    uv = me.uv_layers.new(name='Detail')
    uv.data.foreach_set('uv', np.c_[detail[li, 0], 1 - detail[li, 1]].ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    ob = bpy.data.objects.new(fig.name + 'Mesh', me); bpy.context.collection.objects.link(ob)
    groups = {b: ob.vertex_groups.new(name=b) for b in rig.order} if rig else {}
    o = 0
    for p in fig.parts if rig else []:
        n = len(p['V']); names = [p['bones']] if isinstance(p['bones'], str) else list(p['bones'])
        if len(names) == 1: groups[names[0]].add(list(range(o, o+n)), 1, 'REPLACE')
        else:
            W = []
            for b in names:
                a, t = rig.segment(b); d = t - a; u = np.clip((p['V']-a) @ d / (d @ d), 0, 1)
                W.append(1/np.maximum(np.linalg.norm(p['V'] - a - u[:, None]*d, axis=1), .012*size)**p['power'])
            W = np.array(W); W[W < np.sort(W, 0)[-min(4, len(W))]] = 0; W /= W.sum(0); W[W < .02] = 0
            for b, w in zip(names, W):
                for i in np.nonzero(w)[0]: groups[b].add([int(i)+o], float(w[i]), 'REPLACE')
        o += n
    mat = bpy.data.materials.get('Painted') or bpy.data.materials.new('Painted')
    if not mat.node_tree or 'Paint' not in mat.node_tree.nodes:
        mat.use_nodes = True; vc = mat.node_tree.nodes.new('ShaderNodeVertexColor'); vc.name = 'Paint'; vc.layer_name = 'Paint'
        mat.node_tree.links.new(vc.outputs[0], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    me.materials.append(mat)
    if rig: ob.parent = rig.object; ob.modifiers.new('Rig', 'ARMATURE').object = rig.object
    else: ob.name = fig.name
    if '--parts' in sys.argv:
        for p in sorted(fig.parts, key=lambda p: -len(p['F']))[:14]: print('   ', len(p['F']), p['bones'], p['kind'])
    print(f'{fig.name}: {len(V)} vertices, {sum(len(f)-2 for f in F)} triangles')
    return ob
