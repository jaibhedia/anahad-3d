"""One humanoid skeleton for the whole cast. Poses describe hands, feet and blade
directions. An analytic IK solver turns them into bone rotations at 60 fps.
"""
import bpy, math, json
import numpy as np
from mathutils import Matrix
from sculpt import A, unit, euler, mix, smooth, pi, tau

FPS = 60
M = lambda v: A(-v[0], v[1], v[2])
def frame(u, b):
    u = unit(u); b = unit(b - u*(b @ u)); return np.stack([u, b, np.cross(u, b)], 1)
def hinge(u, n):
    """Orient a bone in the plane its limb bends in. Unlike aiming at the pole, this never flips."""
    u = unit(u); return np.stack([u, np.cross(n, u), n], 1)
def arc(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); c = float(a @ b)
    if c < -.999: c = -.999
    K = np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def quat(R): return np.array(Matrix([list(map(float, r)) for r in R]).to_quaternion())
def half(R0, R1, t):
    a = Matrix([list(map(float, r)) for r in R0]).to_quaternion(); b = Matrix([list(map(float, r)) for r in R1]).to_quaternion()
    return np.array(a.slerp(b, t).to_matrix())

BASE = dict(hip=(0,0,0), hipr=(0,0,0), spine=(0,0,0), head=(0,0,0), rot=(0,0,0),
    rh=(.40,.10,-.46), rd=(.35,.75,-.5), rg=(0,1,0), rw=(0,), re=(.55,-.6,-.55),
    lh=(-.40,.08,-.48), lf=(0,0,0), ln=(0,0,0), lw=(0,), le=(-.55,-.6,-.55),
    rt=(.03,-.04,0), lt=(-.03,.06,0), ra=(0,-14), la=(0,14),
    r2=(.52,.22,-.42), l2=(-.52,.22,-.42), q2=(.7,-.6,-.4), p2=(-.7,-.6,-.4))

class Rig:
    def __init__(self, name, J, extras=(), scale=1.0, base=None, armed=True):
        self.armed = armed
        self.name, self.J, self.scale = name, {k: np.asarray(v, float) for k, v in J.items()}, scale
        J = self.J; self.base = {**BASE, **(base or {})}
        R = lambda k: J[k]; L = lambda k: M(J[k])
        self.bones = [('hips',None,J['hips'],J['spine']),('spine','hips',J['spine'],J['chest']),('chest','spine',J['chest'],J['neck']),
            ('neck','chest',J['neck'],J['head']),('head','neck',J['head'],J['top'])]
        for s, g in (('L', L), ('R', R)):
            self.bones += [('arm'+s,'chest',g('shoulder'),g('elbow')),('fore'+s,'arm'+s,g('elbow'),g('wrist')),('hand'+s,'fore'+s,g('wrist'),g('knuckle')),
                ('thigh'+s,'hips',g('hip'),g('knee')),('shin'+s,'thigh'+s,g('knee'),g('ankle')),('foot'+s,'shin'+s,g('ankle'),g('toe'))]
        self.pairs = [('R', lambda v: v, 'rh', 're', ''), ('L', M, 'lh', 'le', '')]
        if 'shoulder2' in J:
            for s, g in (('L', L), ('R', R)):
                self.bones += [('arm2'+s,'chest',g('shoulder2'),g('elbow2')),('fore2'+s,'arm2'+s,g('elbow2'),g('wrist2')),('hand2'+s,'fore2'+s,g('wrist2'),g('knuckle2'))]
            self.pairs += [('R', lambda v: v, 'r2', 'q2', '2'), ('L', M, 'l2', 'p2', '2')]
        self.posed = [b[0] for b in self.bones]
        self.bones += [(n, p, np.asarray(h, float), np.asarray(t, float)) for n, p, h, t in extras]
        self.order = [b[0] for b in self.bones]; self.info = {b[0]: b for b in self.bones}
        arm = bpy.data.armatures.new(name); ob = self.object = bpy.data.objects.new(name, arm)
        bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode='EDIT')
        for n, p, h, t in self.bones:
            # Every bone rests on the world axes, so a pose is simply a global rotation.
            e = arm.edit_bones.new(n); e.head = tuple(h); e.tail = tuple(h + A(0, .1, 0)); e.roll = 0
            if p: e.parent = arm.edit_bones[p]
        bpy.ops.object.mode_set(mode='OBJECT')
        for b in ob.pose.bones: b.rotation_mode = 'QUATERNION'
        self.arms = np.linalg.norm(J['elbow']-J['shoulder']) + np.linalg.norm(J['wrist']-J['elbow'])
        self.ks = self.arms/.66; self.kl = J['hips'][2]/1.0
        self.clips = []
    def segment(self, b): return self.info[b][2], self.info[b][3]

    def solve(self, P, air=False):
        J, R, X = self.J, {}, {}
        rest = lambda n: self.info[n][2]
        root = euler(*P['rot']); turn = euler(0, P['rot'][1], 0)
        X['hips'] = J['hips'] + A(*P['hip'])*self.kl; R['hips'] = root @ euler(*P['hipr'])
        s = np.asarray(P['spine'], float)
        for n, p, k in (('spine','hips',.4), ('chest','spine',.6)):
            R[n] = R[p] @ euler(*(s*k)); X[n] = X[p] + R[p] @ (rest(n)-rest(p))
        R['head'] = root @ euler(*P['head']); R['neck'] = half(R['chest'], R['head'], .5)
        for n, p in (('neck','chest'), ('head','neck')): X[n] = X[p] + R[p] @ (rest(n)-rest(p))
        mid = A(0, J['shoulder'][1], J['shoulder'][2])
        centre = X['chest'] + R['chest'] @ (mid - J['chest'])
        for side_, m, hand, pole, extra in self.pairs:
            S = extra + side_; a, e, w, k = [m(J[q+extra]) for q in ('shoulder','elbow','wrist','knuckle')]
            X['arm'+S] = X['chest'] + R['chest'] @ (a - J['chest'])
            goal = centre + R['chest'] @ (A(*P[hand])*self.ks); bend = R['chest'] @ A(*P[pole])
            E, W, N = self.reach(X['arm'+S], goal, np.linalg.norm(e-a), np.linalg.norm(w-e), bend)
            back = A(0, -1, 0)
            R['arm'+S] = hinge(E - X['arm'+S], N) @ frame(e-a, back).T
            R['fore'+S] = hinge(W - E, N) @ frame(w-e, back).T
            X['fore'+S], X['hand'+S] = E, W; f0, f1 = unit(k-w), unit(W-E)
            if S == 'R' and self.armed:
                d = unit(R['chest'] @ unit(P['rd']))
                rw = float(np.atleast_1d(P['rw'])[0])  # weapons can aim in the world instead of with the torso
                if rw > .001: d = unit(d*(1-rw) + (root @ unit(P['rg']))*rw)
                # Turn the wrist by the shortest arc that aims the weapon. It has no axis to flip about.
                R['handR'] = arc(R['foreR'] @ A(0,1,0), d) @ R['foreR']
            elif extra or S == 'R': R['hand'+S] = R['fore'+S]
            else:
                R['handL'] = R['foreL']; lw = float(np.atleast_1d(P['lw'])[0])
                if lw > .01:
                    n0 = A(.66, 0, -.75); want = frame(R['chest'] @ A(*P['lf']), R['chest'] @ A(*P['ln'])) @ frame(f0, n0).T
                    R['handL'] = half(R['foreL'], want, min(1, lw))
        for S, m, foot, ang in (('R', lambda v: v, 'rt', 'ra'), ('L', M, 'lt', 'la')):
            h, k, a = [m(J[q]) for q in ('hip','knee','ankle')]
            X['thigh'+S] = X['hips'] + R['hips'] @ (h - J['hips'])
            t = a + A(*P[foot])*self.kl
            spin = root if air else turn
            goal = (X['hips'] if air else J['hips']) + spin @ (t - J['hips'])
            F = spin @ euler(P[ang][0], P[ang][1], 0); knee = F @ A(0, 1, 0) + spin @ A(.18 if S == 'R' else -.18, .5, .25)
            K, W, N = self.reach(X['thigh'+S], goal, np.linalg.norm(k-h), np.linalg.norm(a-k), knee)
            fwd = A(0, 1, 0)
            R['thigh'+S] = hinge(K - X['thigh'+S], N) @ frame(k-h, fwd).T
            R['shin'+S] = hinge(W - K, N) @ frame(a-k, fwd).T; R['foot'+S] = F
            X['shin'+S], X['foot'+S] = K, W
        return R, X
    @staticmethod
    def reach(S, T, a, b, pole):
        u = T - S; l = np.linalg.norm(u); u = u/max(l, 1e-6); l = float(np.clip(l, abs(a-b)+.02, (a+b)*.995))
        x = (a*a - b*b + l*l)/(2*l); y = math.sqrt(max(0, a*a - x*x))
        v = pole - u*(pole @ u); v = unit(v)
        return S + u*x + v*y, S + u*l, np.cross(u, v)

    def clip(self, name, time, keys, loop=False, air=False):
        """keys is a list of (seconds, overrides) or a function of phase 0..1."""
        n = max(2, round(time*FPS)+1); ts = np.arange(n)/FPS; ts[-1] = min(ts[-1], time) if n > 2 else time
        if callable(keys): poses = [{**self.base, **keys(t/time)} for t in ts]
        else:
            K, last = [], dict(self.base)
            for t, over in keys:
                last = {**(self.base if over.get('reset') else last), **over}; K.append((t, last))
            kt = np.array([k[0] for k in K]); poses = [{} for _ in ts]
            for f in self.base:
                Y = np.array([np.atleast_1d(np.asarray(k[1][f], float)) for k in K]); Z = pchip(kt, Y, ts, loop)
                for i, z in enumerate(Z): poses[i][f] = z
        rots, locs, prev = {b: [] for b in self.posed}, [], {}
        for P in poses:
            R, X = self.solve(P, air)
            locs.append(X['hips'] - self.J['hips'])
            for b in self.posed:
                p = self.info[b][1]; q = quat(R[p].T @ R[b] if p else R[b])
                if b in prev and prev[b] @ q < 0: q = -q
                prev[b] = q; rots[b].append(q)
        # Short recoveries can flip the wrist pole in a single frame. Spread the
        # rotation across adjacent keys, preserving the clip endpoints and timing.
        if self.name == 'Veer' and name in ('dash','cast','blast','slash1','slash4','cut','slam','defy','answer'):
            for b, track in rots.items():
                if not b.startswith(('arm','fore','hand')): continue
                for _ in range(9):
                    q = np.asarray(track)
                    fast = np.abs((q[1:]*q[:-1]).sum(axis=1)) < math.cos(math.radians(22))
                    if not fast.any(): break
                    for i in np.flatnonzero(fast[1:] | fast[:-1])+1:
                        track[i] = unit(q[i-1] + 2*q[i] + q[i+1])
        for b, q in rots.items():
            step = 2*np.degrees(np.arccos(np.clip(np.abs(np.sum(np.array(q)[1:]*np.array(q)[:-1], 1)), 0, 1))); i = int(step.argmax())
            if step[i] > 48: print(f'  CHECK {self.name} {name} {b}: {step[i]:.0f} degrees at {ts[i]:.2f}s')
        self.bake(name, ts*FPS, np.array(locs), rots); self.clips.append(name)
    def bake(self, name, frames, locs, rots):
        act = bpy.data.actions.new(name); act.use_fake_user = True
        slot = act.slots.new('OBJECT', self.name); bag = act.layers.new('Pose').strips.new(type='KEYFRAME').channelbag(slot, ensure=True)
        def curve(path, i, vals):
            c = bag.fcurves.new(path, index=i); c.keyframe_points.add(len(frames))
            c.keyframe_points.foreach_set('co', np.c_[frames, vals].ravel())
            c.keyframe_points.foreach_set('interpolation', [1]*len(frames)); c.update()
        for i in range(3): curve('pose.bones["hips"].location', i, locs[:, i])
        for b, q in rots.items():
            q = np.array(q)
            for i in range(4): curve(f'pose.bones["{b}"].rotation_quaternion', i, q[:, i])
        ad = self.object.animation_data or self.object.animation_data_create()
        track = ad.nla_tracks.new(); track.name = name; strip = track.strips.new(name, 0, act)
        if hasattr(strip, 'action_slot') and strip.action_slot is None: strip.action_slot = slot
        track.mute = True

def pchip(x, Y, t, loop):
    """Monotone cubic. Holds stay still and swings never overshoot their key poses."""
    if len(x) == 1: return np.repeat(Y, len(t), 0)
    h = np.diff(x)[:, None]; d = np.diff(Y, axis=0)/h; m = np.zeros_like(Y)
    a, b = d[:-1], d[1:]; w1, w2 = 2*h[1:]+h[:-1], h[1:]+2*h[:-1]
    with np.errstate(divide='ignore', invalid='ignore'): m[1:-1] = np.where(a*b > 0, (w1+w2)/(w1/a + w2/b), 0)
    if not loop: m[0], m[-1] = d[0]*.6, 0
    i = np.clip(np.searchsorted(x, t, 'right')-1, 0, len(x)-2); H = h[i]; u = ((t - x[i])/H[:, 0])[:, None]
    return (Y[i]*(1+2*u)*(1-u)**2 + H*m[i]*u*(1-u)**2 + Y[i+1]*u*u*(3-2*u) + H*m[i+1]*u*u*(u-1))

def export_props(path):
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_vertex_color='ACTIVE', export_materials='EXPORT')

def export(rig, path):
    bpy.ops.object.select_all(action='DESELECT'); rig.object.select_set(True)
    for c in rig.object.children: c.select_set(True)
    for t in rig.object.animation_data.nla_tracks: t.mute = False
    bpy.context.scene.render.fps = FPS
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True,
        export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=False,
        export_vertex_color='ACTIVE', export_materials='EXPORT', export_skins=True, export_def_bones=False, export_morph=True, export_morph_normal=False)
    for t in rig.object.animation_data.nla_tracks: t.mute = True
