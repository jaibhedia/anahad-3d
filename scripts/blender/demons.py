"""Rakshasas from the shadow gates: a starved imp, a mace bearing brute, a floating masked
sorcerer, the plumed Senapati and the Eclipse himself. They share one anatomy, one armoury of
blackened bronze and bone, and their own silhouettes. Joints never move: the rules depend on them."""
import numpy as np, math
from sculpt import *
from rig import Rig
from veer import hand, circle_v, grip, marker, shell, ribbon
GOLD, SUN, BRONZE, IVORY, HORN = 0xb98536, 0xe9bd6a, 0x70461f, 0xe4d3ae, 0xa98f68
IRON, EMBER, FIRE = 0x3b3438, 0xffab24, 0xff5a1e
HIDE = (.35, 0)

# ---------------------------------------------------------------- shared shapes
def ring_on(c, d, r, k=16, flat=1):
    a = unit(np.cross(d, A(0,1,0))); b = np.cross(d, a)
    return [np.asarray(c, float) + r*(math.cos(tau*j/k)*a + flat*math.sin(tau*j/k)*b) for j in range(k)]
def horn(F, pts, w, bone, n=10, rings=6, col=HORN, tip=IVORY):
    """A curved horn that swells and pinches along its length, darkest at the root."""
    F.kind = 'bone'
    F.lock(pts, w, col, bone, SATIN, flat=1, n=n, seg=6, tip=tip, face=A(0,1,.2), taper=lambda u: ((1-u)**.72*.98+.02)*(1+.055*np.cos(u*tau*rings)*(1-u)))
    P = spline(pts, 6); F.kind = 'plain'
    for u in (.02, .075):
        k = max(1, int(u*len(P))); d = unit(P[k+1]-P[k-1]); F.tube(ring_on(P[k], d, w*1.03, 14), w*.10, BRONZE, bone, METAL, closed=True, n=5)
def spike(F, p, d, l, w, bone, col=HORN, tip=IVORY, lean=(0,0,0), n=6, power=5):
    F.kind = 'bone'; p, d = np.asarray(p, float), unit(d)
    F.lock([p - d*l*.08, p + d*l*.5 + A(*lean)*l*.3, p + d*l + A(*lean)*l], w, col, bone, SATIN, flat=1, n=n, seg=3, tip=tip, face=A(.3,1,.2), taper=lambda u: 1-u**.9*.97); F.parts[-1]['power'] = power; F.kind = 'plain'
def fang(F, p, q, w, bone):
    F.kind = 'plain'; F.lock([p, mix(np.asarray(p,float), np.asarray(q,float), .5)+A(0,w*.5,0), q], w, 0xc9b184, bone, SATIN, flat=1, n=5, seg=2, tip=0xf3e8cc, face=A(0,1,0), taper=lambda u: 1-u**1.3*.97); F.kind = 'plain'
def gums(F, H, curve, n, size, bone, up=1, far=1.2, skip=(), big=()):
    """A row of uneven teeth set along a lip line given as x -> z."""
    for i in range(n):
        u = (i+.5)/n*2-1; x, z = curve(u)
        if i in skip: continue
        q = H.hit([A(x, far, z + up*size*.55)], [A(0,-1,0)])[0]; l = size*(1.9 if i in big else 1+.35*math.sin(i*2.3))
        fang(F, q + A(0,-size*.35,up*size*.1), q + A(0,size*.05,-up*l*.95), size*(.42 if i in big else .34), bone); F.parts[-1]['jaw'] = 0 if up > 0 else 1
def jaw(ob, F):
    """One shape key that swings the lower jaw from its hinge, carrying teeth, tusks and beard along."""
    line, (hy, hz), reach, degrees = F.mouth; ob.shape_key_add(name='Basis'); key = ob.shape_key_add(name='Speak', from_mix=False); key.value = 0; offset = 0
    for p in F.parts:
        V = p['V']; start, offset = offset, offset + len(V)
        if p['bones'] != 'head': continue
        x, y, z = V.T; part = p.get('jaw', 'auto')
        if part == 'skin': w = smooth(line(x)+.004*reach, line(x)-.035*reach, z)*smooth(hy-.1*reach, hy+.45*reach, y)
        elif part == 'auto': w = np.full(len(V), float(z.mean() < line(x.mean())-.02*reach and y.mean() > hy))
        else: w = np.full(len(V), float(part))
        if w.max() <= 0: continue
        a = np.radians(degrees)*w; dy, dz = y-hy, z-hz
        for i in np.flatnonzero(w > 0): key.data[start+int(i)].co = (x[i], hy + dy[i]*math.cos(a[i]) + dz[i]*math.sin(a[i]), hz + dz[i]*math.cos(a[i]) - dy[i]*math.sin(a[i]))
def eyes(F, H, x, z, w, h, bone, tilt=.35, lift=.003, col=EMBER, core=0xffe070):
    """Slit eyes lit from behind, tucked under the brow rather than painted on the cheek."""
    for s in (-1, 1):
        def almond(k, flat=1):
            P = [(-1,-.10),(-.62,.34),(-.1,.50),(.5,.46),(1,.26),(.55,-.34),(0,-.52),(-.6,-.42)]
            return [(s*(x + a*w*k), z + (b*h*flat + a*tilt*w)*k) for a, b in P]
        ring = lambda r, q=1, k=14: [(s*(x + r*w*math.cos(tau*i/k)*.9), z + r*h*q*math.sin(tau*i/k)) for i in range(k)]
        F.decal(H, almond(1.20), 0x0b0508, bone, lift, step=w*.3); F.decal(H, almond(.96), mix(rgb(col), rgb(0x3a0a08), .45), bone, lift*1.6, mat=(0,.55), step=w*.3)
        F.decal(H, ring(.46,.92), col, bone, lift*2.2, mat=GLOW, step=w*.3); F.decal(H, ring(.20,.50), core, bone, lift*2.8, mat=GLOW, step=w*.3)
        F.decal(H, [(s*(x+a*w*.085), z+b*h*.46) for a, b in ((-1,0),(0,1),(1,0),(0,-1))], 0x120306, bone, lift*3.6, step=w)
def paint(lo, mid, hi, z0, z1, scale, seed=0, belly=None, at=None, size=None):
    """Hide with depth: dark above and behind, lighter in front, broken by blotches."""
    def f(V):
        c = mix(rgb(lo), rgb(mid), smooth(z0, z1, V[:,2])[:,None]); m = mottle(V, scale, seed); n = mottle(V, scale*2.7, seed+4)
        c = mix(c, rgb(lo), (smooth(.58,.86,m)*.55)[:,None]); c = mix(c, rgb(hi), (smooth(.62,.95,n)*.28)[:,None])
        if belly is not None: c = mix(c, rgb(belly), (np.exp(-np.sum(((V-np.asarray(at))/np.asarray(size))**2, 1))*.72*(.75+.25*n))[:,None])
        return c
    return f
def cloth(z0, z1, r0, r1, points, rows=8, cols=72, squash=.86, cut=.5, y=0, fold=.05):
    g = []
    for i in range(rows):
        u = i/(rows-1); row = []
        for j in range(cols):
            a = tau*j/cols; zig = abs(((a/tau*points) % 1)*2-1); r = mix(r0, r1, u**.85)*(1 + fold*u**.7*(math.cos(a*points+.8*math.sin(a*3)) + .35*math.cos(a*points*2.3)))
            row.append(A(math.sin(a)*r, y+math.cos(a)*r*squash, z0-(z0-z1)*u*(1-cut*u*zig-.06*u*math.sin(a*5))))
        g.append(row)
    return np.array(g)
def skirt(F, G, lo, hi, bones, hem, width, trim=GOLD):
    """Pleated cloth with a stitched border along its torn edge."""
    G = np.array(G); z = G[...,2]; F.kind = 'cloth'
    F.sheet(G, lambda V: mix(rgb(lo), rgb(hi), smooth(z.min(), z.max(), V[:,2])[:,None]), bones, wrap=True, power=3)
    F.kind = 'plain'; F.tube(G[-1]*A(1.006,1.006,1), width, trim, bones, METAL, closed=True, n=5); F.parts[-1]['power'] = 3
    F.tube((G[-1]*.72+G[-2]*.28)*A(1.014,1.014,1), width*.5, trim, bones, METAL, closed=True, n=4); F.parts[-1]['power'] = 3
def hoop(F, z, rx, ry, w, col, bones, mat=SATIN, y=0, n=40, sides=8, sag=0, kind='plain'):
    F.kind = kind; F.tube([A(math.sin(tau*j/n)*rx, y+math.cos(tau*j/n)*ry, z - sag*max(0, math.cos(tau*j/n))) for j in range(n)], w, col, bones, mat, closed=True, n=sides); F.kind = 'plain'

# ---------------------------------------------------------------- shared anatomy
def torso(hz, nz, W, D, waist, y=0, belly=0, lean=1.0):
    """Ribs, breast, stomach, flanks and back for shoulders W wide and a chest D deep."""
    H = nz-hz; Z = lambda u: hz + u*H; C = Clay()
    C.add(ball((0,y,Z(.66)), (W*.80,D*.92,.34*H))).add(ball((0,y,Z(.30)), (waist,D*.74,.30*H)), .12*H).add(ball((0,y,Z(.03)), (waist*1.06,D*.80,.17*H)), .08*H)
    if belly: C.add(ball((0,y+D*.30,Z(.30)), (waist*1.02,D*.98*belly,.27*H)), .12*H)
    k = .05*W*lean
    C.both(lambda s: limb((s*W*.10,y-D*.18,Z(1.0),W*.20),(s*W*.50,y-D*.14,Z(.93),W*.17),(s*W*.86,y-D*.06,Z(.90),W*.15)), .14*W)
    C.both(lambda s: ball((s*W*.37,y+D*.56,Z(.715)), (W*.39,D*.40,.145*H), euler(0,0,s*10)), k)
    C.both(lambda s: ball((s*W*.64,y-D*.22,Z(.60)), (W*.25,D*.60,.25*H), euler(0,0,s*-8)), k*1.6)
    C.both(lambda s: ball((s*waist*.86,y+D*.10,Z(.26)), (waist*.30,D*.56,.16*H), euler(0,0,s*-10)), k)
    if not belly:
        for r, q in ((.18,.92),(.31,1),(.435,1)): C.both(lambda s, r=r, q=q: ball((s*waist*.27*q,y+D*.60,Z(r)), (waist*.25,D*.24,.062*H)), k*.5)
        for i in range(4): C.both(lambda s, i=i: muscle(A(s*W*.50,y+D*.60,Z(.47+.045*i)), A(s*W*.76,y+D*.16,Z(.53+.045*i)), .034*H, flat=.7), k*.5)
    C.cut(limb((0,y+D*1.05,Z(.84),W*.03),(0,y+D*.99,Z(.56),W*.03),(0,y+D*(.90+.5*belly),Z(.14),W*.022)), k*1.5)
    C.cut(limb((0,y-D*1.0,Z(.92),W*.05),(0,y-D*.90,Z(.55),W*.055),(0,y-D*.80,Z(.15),W*.05)), k*2)
    C.both(lambda s: ball((s*W*.33,y-D*.70,Z(.72)), (W*.24,D*.20,.15*H), euler(0,0,s*14)), k)
    C.both(lambda s: limb((s*W*.07,y+D*.62,Z(.865),W*.050),(s*W*.44,y+D*.46,Z(.905),W*.045),(s*W*.84,y+D*.06,Z(.93),W*.050)), k*1.2)
    return C
def arm(sh, el, wr, R):
    """Shoulder cap, biceps, triceps and the two heads of the forearm."""
    ud, fd = unit(el-sh), unit(wr-el); U, L = np.linalg.norm(el-sh), np.linalg.norm(wr-el); s = np.sign(sh[0])
    out = unit(A(s*.7,0,.7) - ud*(A(s*.7,0,.7) @ ud)); fwd = A(0,1,0); k = .16*R
    C = Clay().add(limb((*sh,R*.80),(*mix(sh,el,.45),R*.66),(*el,R*.50),(*mix(el,wr,.30),R*.60),(*mix(el,wr,.75),R*.44),(*wr,R*.38)))
    C.add(muscle(sh-ud*U*.06, sh+ud*U*.40, R*.62, off=out*R*.30), k).add(muscle(sh, sh+ud*U*.36, R*.46, off=fwd*R*.46+out*R*.06), k).add(muscle(sh, sh+ud*U*.36, R*.46, off=-fwd*R*.46+out*R*.06), k)
    C.add(muscle(sh+ud*U*.34, el-ud*U*.12, R*.44, off=fwd*R*.36-out*R*.05), k).add(muscle(sh+ud*U*.30, el-ud*U*.16, R*.44, off=-fwd*R*.34+out*R*.02), k)
    C.add(muscle(el-ud*U*.14, el+fd*L*.46, R*.38, off=out*R*.26+fwd*R*.12), k).add(muscle(el, el+fd*L*.50, R*.36, off=-out*R*.22+fwd*R*.16), k).add(muscle(el, el+fd*L*.55, R*.28, off=-fwd*R*.30), k)
    return C.add(ball(el-fwd*R*.34, (R*.24,R*.24,R*.26)), k)
def leg(hp, kn, an, R, toes=.06, heel=True):
    """Two heads of the thigh, a hard knee, a high calf and a splayed foot."""
    td, sd = unit(kn-hp), unit(an-kn); U, L = np.linalg.norm(kn-hp), np.linalg.norm(an-kn); s = np.sign(hp[0]); fwd = A(0,1,0); side = A(s,0,0); k = .15*R
    C = Clay().add(limb((*hp,R*.88),(*mix(hp,kn,.5),R*.76),(*kn,R*.52),(*mix(kn,an,.35),R*.54),(*mix(kn,an,.8),R*.34),(*an,R*.34)))
    C.add(muscle(hp+td*U*.18, kn-td*U*.14, R*.46, off=fwd*R*.42+side*R*.22), k).add(muscle(hp+td*U*.25, kn-td*U*.06, R*.40, off=fwd*R*.34-side*R*.30), k).add(muscle(hp+td*U*.20, kn-td*U*.16, R*.48, off=-fwd*R*.38), k)
    C.add(ball(kn+fwd*R*.34, (R*.30,R*.22,R*.34)), k).add(muscle(kn+sd*L*.06, kn+sd*L*.46, R*.40, off=-fwd*R*.34+side*R*.10), k).add(muscle(kn+sd*L*.08, kn+sd*L*.62, R*.24, off=fwd*R*.26), k)
    f = toes; C.add(limb((*(an+A(0,-f*.55,-.5*an[2])),R*.34),(*(an+A(0,f*.6,-.45*an[2])),R*.36),(*(an+A(s*f*.05,f*1.35,-.62*an[2])),R*.40)), k*1.5)
    for q in (-1, 0, 1): C.add(limb((*(an+A(q*f*.36,f*1.2,-.66*an[2])),R*.22),(*(an+A(q*f*.52,f*2.05,-.70*an[2])),R*.19),(*(an+A(q*f*.56,f*2.45,-.78*an[2])),R*.14)), k*.6)
    return C.keep(lambda p: .008 - p[:,2], .01)
def talons(F, an, f, w, bone):
    for q in (-1, 0, 1): spike(F, an+A(q*f*.56,f*2.42,-.70*an[2]), A(q*.16,1,-.42), f*1.0, w, bone, col=0x3a2a2a, tip=0xbfa77c)
def limbs_of(J, s, pair=''):
    m = lambda k: A(J[k][0]*s, J[k][1], J[k][2])
    return [m(k+pair) for k in ('shoulder','elbow','wrist')], ([m(k) for k in ('hip','knee','ankle','toe')] if not pair else None)

# ---------------------------------------------------------------- shared armoury
def pauldron(F, sh, ud, s, lames, span, bones, cols=(BRONZE, GOLD), trim=SUN, thick=.05, stud=None, spikes=()):
    """Overlapping plates around the shoulder. Each lame is (start, end, inner radius, outer radius)."""
    out = unit(A(s*.72,0,.69) - ud*(A(s*.72,0,.69) @ ud)); fwd = np.cross(ud, out); fwd = fwd if fwd[1] > 0 else -fwd; R = lames[0][3]
    for k, (a0, a1, r0, r1) in reversed(list(enumerate(lames))):
        rows, n = 7, 17; G = []
        for i in range(rows):
            u = i/(rows-1); r = mix(r0, r1, math.sin(u*pi/2)**(.62 if k == 0 else .8)); row = []
            for j in range(n):
                f = (j/(n-1)-.5)*2; th = f*(span-.16*k); tip = R*.20*(1-abs(f))**2*(i == rows-1)
                row.append(sh + ud*(mix(a0, a1, u) + tip - R*.22*abs(f)**3*u) + (math.cos(th)*out + math.sin(th)*fwd)*r)
            G.append(row)
        G = np.array(G); F.kind = 'plain'
        F.sheet(G, lambda V: mix(rgb(cols[0]), rgb(cols[1]), np.clip(.1+((V-sh)@out)/R*.95, 0, 1)[:,None]), bones, METAL, power=3)
        for line, w in ((G[-1], thick), (G[:,0], thick*.7), (G[:,-1], thick*.7)): F.tube(line, w*R, trim, bones, METAL, n=6); F.parts[-1]['power'] = 3
        for j in (3, 8, 13): F.tube([G[i][j]+unit(G[i][j]-sh)*R*.012 for i in range(2, rows-1)], [R*.010,R*.030,R*.012], trim, bones, METAL, n=5); F.parts[-1]['power'] = 3
        for j in (1, 5, 11, 15): F.gem(G[5][j], (R*.045,R*.045,R*.035), trim, bones, facing=unit(G[6][j]-sh), mat=METAL, n=6); F.parts[-1]['power'] = 3
        top = G
    for a, l in spikes:
        d = unit(out + fwd*a); spike(F, sh + ud*R*.10 + d*R*.90, d, R*l, R*.19, bones, col=0x4a3836, tip=0xd9bf8c, lean=(0,-.1,.35), n=8, power=3)
    if stud:
        q = top[4][8]; n = unit(out*.9-ud*.25); F.gem(q, (R*.27,R*.27,R*.08), trim, bones, facing=n, mat=METAL, n=14); F.parts[-1]['power'] = 3; F.gem(q+n*R*.08, (R*.165,R*.165,R*.11), stud, bones, facing=n, mat=GLOW, n=8); F.parts[-1]['power'] = 3
def bracer(F, el, wr, s, r0, r1, bone, cols=(BRONZE, GOLD), u0=.22, u1=.92, gem=None, straps=3):
    """Hide wrapping under a shaped guard, held by buckled straps."""
    fd = unit(wr-el); out = unit(A(s*.7,0,.7) - fd*(A(s*.7,0,.7) @ fd)); f2 = np.cross(fd, out); at = lambda u: mix(el, wr, u); rr = lambda u: mix(r0, r1, (u-u0)/(u1-u0))
    F.kind = 'leather'; F.sheet([ring_on(at(u), fd, r, 22) for u, r in ((u0,r0*.7),(u0+.01,r0),(mix(u0,u1,.5),rr(mix(u0,u1,.5))),(u1-.01,r1),(u1,r1*.7))], 0x33201c, bone, SATIN, wrap=True); F.kind = 'plain'; G = []
    for i in range(8):
        u = i/7; h = np.interp(u, [0,.2,.8,1], [.7,1.15,1.05,.6]); q = mix(u0+.03, u1-.04, u)
        G.append([at(q) + (math.cos(a*h)*out + math.sin(a*h)*f2)*(rr(q)*1.10 + r0*.06*(1-abs(a))**2) - fd*r0*.5*(1-abs(a))**2*(i == 0) for a in np.linspace(-1,1,11)])
    G = np.array(G); F.sheet(G, lambda V: mix(rgb(cols[0]), rgb(cols[1]), np.clip(.1+((V-el)@out)/r0*.75, 0, 1)[:,None]), bone, METAL)
    F.tube(np.concatenate([G[0], G[1:-1,-1], G[-1][::-1], G[1:-1,0][::-1]]), r0*.07, SUN, bone, METAL, closed=True, n=5); F.tube([G[i][5]+out*r0*.02 for i in range(1,7)], [r0*.03,r0*.10,r0*.05], SUN, bone, METAL, n=5)
    if gem: F.gem(G[2][5], (r0*.22,r0*.32,r0*.18), gem, bone, facing=out, mat=GLOW, n=6)
    for k in range(straps):
        u = mix(u0+.08, u1-.06, (k+.5)/straps); hoop_ = ring_on(at(u), fd, rr(u)*1.05, 20); F.kind = 'leather'; F.tube(hoop_, r0*.085, 0x4a2c22, bone, SATIN, closed=True, n=5); F.kind = 'plain'; F.gem(at(u)-out*rr(u)*1.06, (r0*.14,r0*.14,r0*.08), GOLD, bone, facing=-out, mat=METAL, n=4)
def wraps(F, a, b, r0, r1, bone, col, turns=6):
    """Bandage wound round a limb, each turn lapping the last."""
    d = unit(b-a); F.kind = 'cloth'
    for i in range(turns):
        u = (i+.5)/turns; c = mix(a, b, u); t = unit(d + .22*A(0,math.sin(i*1.9),math.cos(i*2.7))); F.tube(ring_on(c, t, mix(r0, r1, u), 14), np.linalg.norm(b-a)/turns*.60, mix(rgb(col), rgb(0x2a1a16), .12+.32*((i*5)%3)/2), bone, MATTE, closed=True, n=5)
    F.kind = 'plain'
def lamellar(F, field, rows, m, zf, top, size, cols, bones, reach=.9, y=0, width=.3, trim=SUN):
    """Rows of laced plates over a backing. `zf` bends each row, `top` is the height it must stay under."""
    for k, z0 in enumerate(rows):
        for j in range(m):
            a = (j + .5*(k%2))*tau/m; d = A(math.sin(a), math.cos(a), 0); x = math.sin(a)*width; z = z0 + zf(x)
            if z > top(x): continue
            q = field.hit([A(0,y,z)+d*reach], [-d])[0]
            if abs(float(field(q[None])[0])) > size*.3: continue
            n = field.normal(q[None])[0]; F.gem(q + n*size*.04, (size*.62,size,size*.26), cols[(j+k)%len(cols)], bones, facing=n+A(0,0,.22), mat=(.85,0), n=6); F.gem(q + n*size*.32 + A(0,0,size*.42), (size*.11,size*.11,size*.09), trim, bones, facing=n, mat=METAL, n=5)
def belt_face(F, c, k, bone, glow=FIRE):
    """The army's badge: a snarling bronze face that grips the belt."""
    c = np.asarray(c, float); q = lambda x, y, z: c + A(x,y,z)*k
    h_ = k*.115; m = Clay().add(ball(q(0,0,0), (k*.95,k*.34,k*.92))).add(ball(q(0,.28,-.22), (k*.34,k*.26,k*.26)), k*.2).both(lambda s: ball(q(s*.52,.20,-.08), (k*.30,k*.24,k*.22)), k*.15).both(lambda s: cone(q(s*.10,.40,.20), q(s*.66,.22,.48), k*.13, k*.10), k*.1)
    m.both(lambda s: ball(q(s*.36,.42,.10), (k*.20,k*.20,k*.11)), k*.06, cut=True).cut(ball(q(0,.44,-.56), (k*.46,k*.26,k*.13)), k*.06)
    F.clay(m, lambda V: mix(rgb(BRONZE), rgb(GOLD), smooth(-.1*k, .45*k, V[:,1]-c[1])[:,None]), bone, METAL, h=h_, ratio=.55)
    for s in (-1, 1):
        F.gem(q(s*.36,.26,.10), (k*.13,k*.085,k*.07), glow, bone, mat=GLOW, n=6); spike(F, q(s*.62,.10,.52), A(s*.7,0,.8), k*.75, k*.17, bone, col=BRONZE, tip=SUN)
        for x in (.14,.34): fang(F, q(s*x,.36-.2*x,-.44), q(s*x,.42-.2*x,-.78), k*.075, bone)
def skull(F, c, k, bone, facing=(0,1,0), col=0xcdb98f):
    c = np.asarray(c, float); f = unit(facing); r = unit(np.cross(f, A(0,0,1))); u = np.cross(r, f); q = lambda x, y, z: c + (r*x + f*y + u*z)*k; B = np.stack([r, f, u], 1); F.kind = 'bone'
    S = Clay().add(ball(q(0,0,.12), (k*.48,k*.52,k*.46), B)).add(ball(q(0,.26,-.28), (k*.30,k*.26,k*.26), B), k*.15).both(lambda s: ball(q(s*.19,.48,.02), (k*.135,k*.16,k*.125), B), k*.04, cut=True).cut(ball(q(0,.56,-.16), (k*.06,k*.12,k*.09), B), k*.03)
    F.clay(S, lambda V: mix(rgb(0x5a4632), rgb(col), np.clip(((V-c)@f)/k*1.6+.45, 0, 1)[:,None]), bone, SATIN, h=k*.13, ratio=.6); F.kind = 'plain'
def mane(F, roots, drop, w, cols, bones, seed=1, n=5, seg=2, power=5, kind='fur'):
    """Coarse fur laid in overlapping tufts. Each root is (point, outward direction)."""
    rnd = np.random.default_rng(seed); F.kind = kind
    for i, (p, d) in enumerate(roots):
        p, d = np.asarray(p, float), unit(d); l = drop*rnd.uniform(.7,1.25); j = A(*rnd.normal(0,.16,3)); m = p + (d*.55+j*.5)*l*.5 + A(0,0,l*.06)
        F.lock([p-d*l*.05, m, p + (d*.62+j)*l*.9 - A(0,0,l*.55)], w*rnd.uniform(.8,1.25), cols[i%len(cols)], bones, face=d, flat=.45, n=n, seg=seg, tip=mix(rgb(cols[i%len(cols)]), rgb(0xffffff), .12), taper=lambda u: np.interp(u,[0,.2,.55,1],[.6,1,.8,.03])); F.parts[-1]['power'] = power
    F.kind = 'plain'
def settle(field, roots, top):
    """Drop fur roots straight down onto the shoulders they grow from, leaning with the surface."""
    P = np.array([p*A(1,1,0)+A(0,0,top) for p, _ in roots]); Q = field.hit(P, np.broadcast_to(A(0,0,-1), P.shape), top); N = field.normal(Q)
    return [(q, unit(n*.8+np.asarray(d)*.7)) for q, n, (_, d) in zip(Q, N, roots) if n[2] > .15]
def gada(F, J, L, r, size, spikes, gem_col=FIRE):
    """The mace: a bound shaft, a lobed iron head and a crown of bone."""
    wr, fd = A(*J['wrist']), unit(A(*J['wrist'])-A(*J['elbow'])); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn
    o = wr + fd*.075*size + inn*.026*size; at = lambda y: o + A(0,y,0); b = 'handR'; Y = A(0,1,0)
    F.kind = 'leather'; F.tube([at(-.34*size), at(0), at(L)], [.022*size,.030*size,.032*size], 0x33201c, b, SATIN, n=10, seg=4)
    for i in range(9): F.tube(ring_on(at(mix(-.10,.11,i/8)*size), unit(Y+A(0,0,.25)), .0315*size, 12), .0055*size, 0x5a3526, b, SATIN, closed=True, n=4)
    F.kind = 'plain'
    for y, w in ((-.33*size,1),(-.13*size,1),(.14*size,1.2),(L*.45,.9),(L*.62,.9),(L*.97,1.5)): F.sheet([ring_on(at(y+q*size), Y, v*w*size, 16) for q, v in ((-.016,.026),(-.012,.041),(0,.046),(.012,.041),(.016,.026))], GOLD, b, METAL, wrap=True)
    F.clay(Clay().add(ball(at(-.38*size), .046*size)).add(ball(at(-.42*size), .024*size), .02*size), BRONZE, b, METAL, h=.013*size, ratio=.6)
    n = 48; P = []; e1, e2 = A(1,0,0), A(0,0,1); c = at(L + r*.8)
    prof = [(-.98,.16),(-.92,.34),(-.78,.62),(-.60,.84),(-.34,.99),(0,1.05),(.34,.99),(.60,.84),(.78,.62),(.92,.36),(1.02,.20),(1.14,.15),(1.36,.02)]
    for y, w in prof: P.append([c + Y*y*r + r*w*(1+(.10*abs(math.cos(4*tau*j/n))**.6-.05)*(abs(y) < .9))*(math.cos(tau*j/n)*e1 + math.sin(tau*j/n)*e2) for j in range(n)])
    F.sheet(P, lambda V: mix(rgb(0x3a2a24), rgb(BRONZE), smooth(-r, r, V[:,2]-c[2])[:,None]), b, METAL, wrap=True)
    for y, v in ((-.66,.82),(0,1.10),(.66,.82)): F.tube([c + Y*y*r + r*v*(math.cos(tau*j/32)*e1 + math.sin(tau*j/32)*e2) for j in range(32)], .050*r, GOLD, b, METAL, closed=True, n=6)
    for i in range(8):
        d = math.cos(tau*(i+.5)/8)*e1 + math.sin(tau*(i+.5)/8)*e2
        for y in (-.34, .34): F.gem(c + d*r*1.0 + Y*y*r, (.085*r,.085*r,.06*r), SUN, b, facing=d, mat=METAL, n=6)
        if spikes: spike(F, c + d*r*1.02, d, r*.52, .15*r, b, col=0x4a3836, tip=0xd9bf8c, n=7)
        else: F.gem(c + d*r*1.04, (.13*r,.19*r,.08*r), gem_col, b, facing=d, mat=GLOW, n=6)
        d = math.cos(tau*i/8)*e1 + math.sin(tau*i/8)*e2; F.tube([c + Y*y*r + d*r*v for y, v in ((-.62,.90),(-.3,1.035),(0,1.09),(.3,1.035),(.62,.90))], [.012*r,.032*r,.012*r], gem_col, b, GLOW, n=4)
    return at(L + r*1.8)

# ---------------------------------------------------------------- the imp
def imp():
    J = dict(hips=(0,0,.72), spine=(0,.01,.82), chest=(0,.02,.97), neck=(0,.03,1.16), head=(0,.05,1.24), top=(0,.05,1.72),
        shoulder=(.20,.01,1.12), elbow=(.45,-.03,.92), wrist=(.70,.01,.72), knuckle=(.80,.02,.63), hip=(.11,0,.69), knee=(.16,.05,.40), ankle=(.17,-.04,.12), toe=(.18,.16,.05))
    tail = []; p = 'hips'; pts = [A(0,-.12,.72),A(0,-.28,.62),A(0,-.44,.58),A(0,-.60,.64),A(0,-.70,.78)]
    for i in range(4): tail.append((f'tail{i}', p, pts[i], pts[i+1])); p = f'tail{i}'
    tail += [marker('tip','handR',(.86,.06,.58)), marker('palm','handL',(-.86,.06,.58))]
    R = Rig('Imp', J, tail, .75, armed=False); F = Figure('Imp'); hd = 'head'
    LO, SK, HI, BE = 0x2c1552, 0x6a35ad, 0x9a62d2, 0xb58ac4
    H = Clay().add(ball((0,-.01,1.505), (.200,.205,.175))).add(ball((0,.165,1.375), (.118,.115,.078)), .07)
    H.both(lambda s: limb((s*.150,.02,1.390,.048),(s*.088,.190,1.318,.038),(0,.232,1.306,.036)), .045).both(lambda s: ball((s*.138,.135,1.438), (.052,.060,.030)), .035)
    H.both(lambda s: limb((s*.022,.222,1.500,.026),(s*.095,.212,1.545,.034),(s*.178,.110,1.582,.024)), .028)
    H.add(limb((0,.195,1.505,.024),(0,.262,1.452,.022),(0,.292,1.430,.027)), .028).both(lambda s: ball((s*.026,.276,1.424), (.018,.024,.016)), .014).both(lambda s: ball((s*.018,.308,1.416), (.008,.014,.009)), .006, cut=True)
    H.both(lambda s: ball((s*.088,.250,1.486), (.056,.050,.030)), .030, cut=True).both(lambda s: ball((s*.088,.172,1.484), (.046,.046,.032)), .010)
    grin = lambda u: (u*.128, 1.352 + .030*u*u)
    H.cut(limb(*[(u*.132, .298-.115*u*u, 1.352+.030*u*u, .019-.008*abs(u)) for u in (-1,-.6,-.2,.2,.6,1)]), .010)
    H.relief(lambda p: .0045*np.sin(p[:,2]*150+18*np.abs(p[:,0]))*np.exp(-(p[:,0]/.075)**2-((p[:,2]-1.515)/.045)**2)*smooth(.1,.2,p[:,1]))
    skin = paint(LO, SK, HI, 1.22, 1.50, 11, 2, BE, (0,.28,1.33), (.13,.16,.075))
    def face(V):
        c = skin(V)
        for s in (-1, 1): c = mix(c, rgb(0x1a0b30), (np.exp(-np.sum(((V-A(s*.09,.2,1.488))/A(.066,.09,.036))**2, 1))*.72)[:,None])
        return c
    F.kind = 'hide'; F.clay(H, face, hd, HIDE, h=.0135, ratio=.52); F.parts[-1]['jaw'] = 'skin'; F.kind = 'plain'; F.mouth = (lambda x: 1.352+1.72*x*x, (.03,1.40), .20, 15)
    F.decal(H, [(x, z+.013) for x, z in map(grin, np.linspace(-.9,.9,9))]+[(x, z-.014) for x, z in map(grin, np.linspace(.9,-.9,9))], 0x1c060f, hd, .002, step=.02); F.parts[-1]['jaw'] = 'skin'
    gums(F, H, lambda u: (u*.108, 1.363+.026*u*u), 8, .024, hd, 1, big=(1,6)); gums(F, H, lambda u: (u*.098, 1.340+.026*u*u), 7, .021, hd, -1, big=(0,6))
    eyes(F, H, .088, 1.484, .045, .040, hd, tilt=.30, lift=.0025)
    for s in (-1, 1):
        horn(F, [(s*.125,.03,1.625),(s*.215,.01,1.735),(s*.245,.045,1.865),(s*.190,.125,1.975)], .050, hd)
        F.kind = 'hide'
        F.lock([(s*.17,.02,1.455),(s*.33,-.01,1.53),(s*.52,-.08,1.60)], .088, SK, hd, HIDE, face=A(s*.2,1,0), flat=.22, tip=LO, n=10, seg=7, taper=lambda u: np.interp(u,[0,.3,.55,.8,1],[.45,1,.80,.42,.02]))
        F.lock([(s*.21,.035,1.455),(s*.34,.012,1.515),(s*.45,-.028,1.560)], .050, 0x8a4a86, hd, HIDE, face=A(s*.2,1,0), flat=.22, n=8, taper=lambda u: np.interp(u,[0,.35,1],[.5,1,.02])); F.kind = 'plain'
        for t, z in ((.30,.072),(.42,.066)): F.tube(circle_v((s*(.17+t*.35),-.02,1.53-z-.02), .026, (.2,1,0), 14), .0055, GOLD, hd, closed=True, n=5)
    for i in range(7): spike(F, (0,.10-.055*i,1.672-.010*i*i*.55), A(0,-.35-.16*i,1), .15-.008*i, .026, hd, col=0x7a2a1a, tip=0xff9a3a)
    B = torso(.70, 1.17, .205, .125, .112, y=.015)
    B.relief(lambda p: -.0065*np.maximum(0, np.sin(p[:,2]*105 + 9*np.abs(p[:,0])))*smooth(.90,.95,p[:,2])*smooth(1.08,1.02,p[:,2])*smooth(.06,.12,np.abs(p[:,0])))
    B.add(cone((0,.02,1.08), (0,.045,1.30), .070, .066), .05)
    F.kind = 'hide'; F.clay(B, paint(LO, SK, HI, .72, 1.16, 11, 5, BE, (0,.15,.90), (.085,.10,.15)), ('hips','spine','chest','neck'), HIDE, h=.0165, ratio=.5); F.kind = 'plain'
    for i in range(5): z = 1.15-.085*i; spike(F, B.hit([A(0,-.6,z)], [A(0,1,0)])[0], A(0,-1,.5), .070-.006*i, .018, ('spine','chest'), col=0x7a2a1a, tip=0xff9a3a)
    for s, S in ((-1,'L'), (1,'R')):
        (sh, el, wr), (hp, kn, an, to) = limbs_of(J, s); fd = unit(wr-el); F.kind = 'hide'
        F.clay(arm(sh, el, wr, .074), paint(0x241046, SK, HI, .68, 1.05, 12, 7+s), ('chest','arm'+S,'fore'+S,'hand'+S), HIDE, h=.0140, ratio=.42)
        hand(F, S, s, wr, fd, False, 1.18, 0x3c1c70, 0xcdb98f, h=.0105)
        for p in F.parts[-5:]: p['kind'] = KINDS['plain']
        F.clay(leg(hp, kn, an, .098, .062), paint(0x1e0d3c, SK, HI, .08, .72, 12, 9+s), ('hips','thigh'+S,'shin'+S,'foot'+S), HIDE, h=.0150, ratio=.42); F.kind = 'plain'; talons(F, an, .062, .017, 'foot'+S)
        spike(F, el+A(0,-.025,.01), A(s*.15,-1,.55), .105, .022, 'fore'+S, col=0x4a3836)
        wraps(F, mix(el,wr,.42), mix(el,wr,.86), .046, .036, 'fore'+S, 0x8a5a3c, 5); wraps(F, mix(kn,an,.50), mix(kn,an,.90), .044, .040, 'shin'+S, 0x8a5a3c, 4)
        F.tube(ring_on(mix(el,wr,.90), fd, .039, 16), .0085, GOLD, 'fore'+S, closed=True, n=6)
    strap = [(.150,0,1.15),(.085,0,1.03),(-.02,0,.92),(-.105,0,.815)]; F.kind = 'leather'; ribbon(F, B, strap, .044, 0x4a2c22, ('hips','spine','chest'), lift=.010, mat=SATIN); ribbon(F, B, strap, .040, 0x4a2c22, ('hips','spine','chest'), frm=(0,-1,0), lift=.010, mat=SATIN); F.kind = 'plain'
    q = B.hit([A(.035,.6,.975)], [A(0,-1,0)])[0]; F.gem(q+A(0,.008,0), (.030,.030,.012), GOLD, ('spine','chest'), mat=METAL, n=10); F.gem(q+A(0,.018,0), (.015,.017,.011), FIRE, ('spine','chest'), mat=GLOW, n=6)
    for i in range(7): a = (i-3)*.30; c = A(math.sin(a)*.135, .03+math.cos(a)*.105, 1.155-.035*math.cos(a)); q = B.hit([c+unit(A(c[0],c[1]-.03,0))*.3], [-unit(A(c[0],c[1]-.03,0))])[0]; (skull(F, q+A(0,.012,-.010), .030, 'chest') if i == 3 else fang(F, q+A(0,.004,.012), q+A(0,.012,-.034), .0095, 'chest'))
    legs = ('hips','thighL','thighR'); skirt(F, cloth(.80, .47, .135, .205, 9, rows=5, cols=45, cut=.52), 0x3a0e10, 0xa8321e, legs, .48, .0048, BRONZE)
    G = cloth(.805, .62, .142, .185, 7, rows=5, cols=49, cut=.5); F.kind = 'leather'; F.sheet(G, 0x3a231d, legs, SATIN, wrap=True, power=3)
    hoop(F, .80, .146, .128, .020, 0x4a2c22, 'hips', kind='leather', y=.005); hoop(F, .823, .144, .126, .0055, GOLD, 'hips', METAL, y=.005, sides=5); belt_face(F, (0,.142,.795), .046, 'hips')
    F.kind = 'hide'; F.tube(pts, [.042,.034,.025,.017,.010], SK, ('hips','tail0','tail1','tail2','tail3'), HIDE, n=10, seg=6); F.kind = 'plain'
    for i in range(1,8): P = spline(pts, 6); q = P[i*3]; spike(F, q+A(0,0,.02), A(0,-.4,1), .045, .011, ('tail0','tail1','tail2','tail3'), col=0x7a2a1a, tip=0xff9a3a)
    for k in (-1, 0, 1): spike(F, pts[-1]-A(0,0,.02), A(k*.45,-.1,1), .17-.05*abs(k), .024, 'tail3', col=0x7a2a1a, tip=0xffb04a)
    return R, F

# ---------------------------------------------------------------- the brute
def brute():
    J = dict(hips=(0,0,1.02), spine=(0,.02,1.18), chest=(0,.03,1.48), neck=(0,.10,1.90), head=(0,.17,1.96), top=(0,.20,2.5),
        shoulder=(.50,.0,1.78), elbow=(.90,-.06,1.42), wrist=(1.26,.0,1.06), knuckle=(1.42,.02,.90), hip=(.24,0,.98), knee=(.30,.06,.56), ankle=(.31,-.05,.16), toe=(.33,.26,.06))
    R = Rig('Brute', J, [marker('tip','handR',grip(J,1.5)(.62+.16))], 1.35); F = Figure('Brute'); hd = 'head'
    LO, SK, HI, BE = 0x3a1020, 0x8e2c34, 0xc05a48, 0xc8785a
    H = Clay().add(ball((0,.13,2.165), (.205,.215,.190))).add(ball((0,.345,2.030), (.160,.130,.098)), .085)
    H.both(lambda s: limb((s*.190,.10,2.040,.072),(s*.140,.345,1.940,.066),(0,.415,1.922,.062)), .060).both(lambda s: ball((s*.168,.275,2.100), (.066,.080,.044)), .045)
    H.both(lambda s: limb((s*.028,.392,2.185,.040),(s*.118,.365,2.228,.048),(s*.210,.215,2.245,.036)), .036)
    H.add(ball((0,.470,2.078), (.056,.046,.038)), .035).both(lambda s: ball((s*.044,.455,2.066), (.032,.034,.026)), .018).both(lambda s: ball((s*.030,.512,2.060), (.013,.022,.012)), .008, cut=True)
    H.both(lambda s: ball((s*.100,.425,2.152), (.064,.055,.032)), .034, cut=True).both(lambda s: ball((s*.100,.322,2.150), (.052,.055,.034)), .012)
    H.cut(limb(*[(u*.165, .498-.135*u*u, 1.968-.030*u*u, .023-.008*abs(u)) for u in (-1,-.6,-.2,.2,.6,1)]), .014)
    H.relief(lambda p: .0075*np.sin(p[:,2]*105+10*np.abs(p[:,0]))*np.exp(-(p[:,0]/.13)**2)*smooth(2.22,2.25,p[:,2])*smooth(2.36,2.32,p[:,2])*smooth(.12,.24,p[:,1]) + .006*np.sin(np.abs(p[:,0])*90+p[:,2]*55)*np.exp(-((np.abs(p[:,0])-.07)/.05)**2-((p[:,2]-2.095)/.03)**2)*smooth(.3,.4,p[:,1]))
    skin = paint(LO, SK, HI, 1.88, 2.20, 7, 3, BE, (0,.46,1.99), (.17,.18,.09))
    def face(V):
        c = skin(V)
        for s in (-1, 1): c = mix(c, rgb(0x1e070e), (np.exp(-np.sum(((V-A(s*.10,.36,2.155))/A(.075,.10,.038))**2, 1))*.72)[:,None])
        stripe = np.exp(-((V[:,2]-2.285+.25*np.abs(V[:,0]))/.018)**2)*smooth(.16,.24,V[:,1]); return mix(c, rgb(0xd8c49a), (stripe*.55)[:,None])   # ash paint across the brow
    F.kind = 'hide'; F.clay(H, face, hd, HIDE, h=.0165, ratio=.60); F.parts[-1]['jaw'] = 'skin'; F.kind = 'plain'; F.mouth = (lambda x: 1.968-1.1*x*x, (.13,2.05), .30, 12)
    F.decal(H, [(u*.140, 1.968-.022*u*u+.016) for u in np.linspace(-1,1,9)]+[(u*.140, 1.968-.022*u*u-.017) for u in np.linspace(1,-1,9)], 0x1c060f, hd, .003, back=.9, step=.03); F.parts[-1]['jaw'] = 'skin'
    gums(F, H, lambda u: (u*.100, 1.982-.015*u*u), 7, .027, hd, 1); gums(F, H, lambda u: (u*.120, 1.955-.018*u*u), 6, .028, hd, -1, skip=(0,5))
    eyes(F, H, .100, 2.150, .047, .036, hd, tilt=.34, lift=.0035, col=0xffb52e)
    for s in (-1, 1):
        horn(F, [(s*.155,.13,2.280),(s*.330,.10,2.315),(s*.480,.16,2.430),(s*.470,.29,2.620)], .078, hd, n=12, rings=8)
        F.kind = 'hide'; F.lock([(s*.19,.14,2.130),(s*.34,.08,2.145),(s*.47,-.01,2.105)], .078, SK, hd, HIDE, face=A(0,1,0), flat=.26, tip=LO, n=9, taper=lambda u: np.interp(u,[0,.3,.6,1],[.55,1,.8,.03])); F.kind = 'plain'
        for k in range(2): F.tube(circle_v((s*(.34+.06*k),.07,2.070-.01*k), .030, (.3,1,0), 14), .007, GOLD, hd, closed=True, n=5)
        fang(F, (s*.112,.430,1.945), (s*.158,.520,2.125), .038, hd); F.parts[-1]['jaw'] = 1; F.tube(ring_on((s*.122,.452,1.985), (s*.2,.35,1), .037, 14), .0085, GOLD, hd, METAL, closed=True, n=5); F.parts[-1]['jaw'] = 1
    F.tube(circle_v((0,.520,2.030), .034, (0,1,.3), 18), .0080, SUN, hd, closed=True, n=6)
    mane(F, [((math.sin(a)*(.10+.02*r), .24-.085*r, 2.345-.008*r*r), (math.sin(a)*.9,-.45,1)) for r in range(7) for a in (-.9,-.3,.3,.9)], .17, .034, (0x1a1016,0x2e1a20,0x472428), hd, 4, seg=4, kind='hair')
    B = torso(1.00, 1.92, .50, .30, .33, y=.025, belly=1.12); B.add(limb((0,.04,1.74,.235),(0,.12,1.90,.205),(0,.17,2.03,.180)), .12)
    B.relief(lambda p: .010*np.sin(p[:,2]*62+5*p[:,0])*np.exp(-((p[:,2]-1.12)/.07)**2)*smooth(.1,.25,p[:,1]))
    B.cut(ball((0,.425,1.255), (.020,.04,.026)), .03)
    F.kind = 'hide'; F.clay(B, paint(LO, SK, HI, 1.0, 1.75, 5, 6, BE, (0,.38,1.28), (.24,.20,.24)), ('hips','spine','chest','neck'), HIDE, h=.0260, ratio=.48); F.kind = 'plain'
    for x, z, t, l in ((-.20,1.62,.5,.15),(-.155,1.60,.5,.12),(.10,1.18,-.9,.13)):   # old wounds
        q = B.hit([A(x+math.cos(t)*l*(k-.5), 1.2, z+math.sin(t)*l*(k-.5)) for k in np.linspace(0,1,5)], np.broadcast_to(A(0,-1,0),(5,3))); F.tube(q+A(0,-.002,0), [.002,.0085,.002], 0xd89a84, ('spine','chest'), HIDE, n=5)
    for s, S in ((-1,'L'), (1,'R')):
        (sh, el, wr), (hp, kn, an, to) = limbs_of(J, s); fd, ud = unit(wr-el), unit(el-sh); F.kind = 'hide'
        F.clay(arm(sh, el, wr, .205), paint(LO, SK, HI, 1.0, 1.75, 5.5, 8+s), ('chest','arm'+S,'fore'+S,'hand'+S), HIDE, h=.0240, ratio=.42)
        n0 = len(F.parts); hand(F, S, s, wr, fd, S == 'R', 1.75, 0x6a2028, 0xcdb98f)
        for p in F.parts[n0+1:]: p['kind'] = KINDS['plain']
        F.clay(leg(hp, kn, an, .215, .118), paint(0x2a0c18, SK, HI, .08, 1.0, 5.5, 11+s), ('hips','thigh'+S,'shin'+S,'foot'+S), HIDE, h=.0255, ratio=.42); F.kind = 'plain'; talons(F, an, .118, .038, 'foot'+S)
        bracer(F, el, wr, s, .146, .104, 'fore'+S, (0x2e2422, BRONZE), .36, .95)
        for k in range(3): u = .46+.16*k; o2 = unit(A(s*.7,0,.7)-fd*(A(s*.7,0,.7)@fd)); spike(F, mix(el,wr,u)+o2*(.150-.030*k), o2, .125, .032, 'fore'+S, col=0x4a3836, tip=0xd9bf8c, n=7)
        wraps(F, mix(kn,an,.42), mix(kn,an,.86), .118, .094, 'shin'+S, 0x6a4430, 5); hoop_ = ring_on(mix(kn,an,.92), unit(an-kn), .098, 20); F.tube(hoop_, .018, GOLD, 'shin'+S, METAL, closed=True, n=7)
        if s == 1:
            pauldron(F, sh, ud, s, ((-.20,.10,.060,.238),(.06,.22,.212,.226)), 1.75, ('chest','arm'+S), (0x33282a, BRONZE), GOLD, spikes=((-.65,.62),(0,.95),(.65,.62)))
            out = unit(A(.72,0,.69)-ud*(A(.72,0,.69)@ud)); skull(F, sh + out*.235 + ud*.10 + A(0,.155,0), .088, ('chest','arm'+S), facing=(.35,1,.15))
        else: F.kind = 'plain'; F.tube(ring_on(mix(sh,el,.52), ud, .168, 24), .020, GOLD, 'arm'+S, METAL, closed=True, n=7)
    roots = []   # a beast's pelt across the shoulders
    for r in range(3):
        for i in range(27):
            a = mix(-1.5, 1.5, (i+.5*(r%2))/26); p = A(math.sin(a)*(.37+.05*r), .03-math.cos(a)*(.16+.045*r), 1.94-.065*r-.055*abs(math.sin(a))); roots.append((p, A(math.sin(a), -math.cos(a)*.9, .35)))
    mane(F, settle(B, roots, 2.5), .20, .030, (0x2a2020,0x463630,0x5e4a3c), 'chest', 9)
    strap = [(.36,0,1.80),(.24,0,1.66),(.08,0,1.52),(-.10,0,1.38),(-.25,0,1.22),(-.31,0,1.10)]; T = ('hips','spine','chest')
    for f in ((0,1,0),(0,-1,0)):
        F.kind = 'leather'; ribbon(F, B, strap, .105, 0x3a231d, T, frm=f, lift=.020, mat=SATIN, reach=1.1); F.kind = 'plain'
        for o in (-.043,.043): ribbon(F, B, [(x+o*.7,0,z+o*.7) for x, _, z in strap], .014, GOLD, T, frm=f, lift=.026, mat=METAL, reach=1.1)
    for x, _, z in strap[1:-1]:
        q = B.hit([A(x,1.2,z)], [A(0,-1,0)])[0]; F.gem(q+A(0,.020,0), (.022,.022,.016), SUN, T, mat=METAL, n=8)
    legs = ('hips','thighL','thighR'); skirt(F, cloth(1.10, .50, .325, .435, 11, rows=6, cols=66, cut=.42, y=.03), 0x1e0e1c, 0x4a2442, legs, .5, .0095, BRONZE)
    for i in range(11):   # studded hide strips
        a = tau*(i+.5)/11; d = A(math.sin(a),math.cos(a)*.90,0); side = A(math.cos(a),-math.sin(a)*.90,0); G = [[A(0,.03,1.10-.055*q)+d*(.345+.0125*q)+side*w*.072*(1 if q < 6 else .55) for w in (-1,0,1)] for q in range(8)]
        F.kind = 'leather'; F.sheet(G, 0x42281f, legs, SATIN, power=3); F.kind = 'plain'; F.tube([g[0] for g in G]+[G[-1][1]+A(0,0,-.035)]+[g[2] for g in G[::-1]], .0070, BRONZE, legs, METAL, n=4); F.parts[-1]['power'] = 3
        for q in (2, 4, 6): F.gem(G[q][1]+unit(d)*.003, (.020,.020,.014), SUN, legs, facing=unit(d), mat=METAL, n=6); F.parts[-1]['power'] = 3
    for z, w, c in ((1.155,.032,0x33201c),(1.095,.040,0x4a2c22)): hoop(F, z, .350, .318, w, c, 'hips', y=.035, sag=.02, kind='leather')
    hoop(F, 1.135, .382, .350, .010, GOLD, 'hips', METAL, y=.035, sag=.02, sides=6)
    belt_face(F, (0,.405,1.095), .120, 'hips'); print('brute mace tip', gada(F, J, .62, .20, 1.5, True) - A(*J['wrist']))
    return R, F

# ---------------------------------------------------------------- the sorcerer
def caster():
    J = dict(hips=(0,0,.98), spine=(0,0,1.12), chest=(0,.01,1.32), neck=(0,.02,1.58), head=(0,.03,1.66), top=(0,.04,2.2),
        shoulder=(.20,0,1.50), elbow=(.42,-.03,1.28), wrist=(.62,.0,1.07), knuckle=(.70,0,.98), hip=(.10,0,.94), knee=(.11,.03,.60), ankle=(.11,-.02,.28), toe=(.12,.12,.2))
    ex = []
    for n, x, y in (('capeA',-.20,-.13),('capeB',0,-.20),('capeC',.20,-.13)):
        p = 'hips'
        for i in range(3): ex.append((f'{n}{i}', p, (x*(1+.18*i),y*(1+.22*i),.90-.27*i), (x*(1.18+.18*i),y*(1.22+.22*i),.63-.27*i))); p = f'{n}{i}'
    ex.append(marker('tip','handR',grip(J)(.80)))
    R = Rig('Caster', J, ex, .9); F = Figure('Caster'); hd = 'head'
    LO, MD, HI, MAG = 0x0d1030, 0x202c70, 0x46589e, 0xc85aff
    hood = Clay().add(ball((0,-.03,1.895), (.222,.235,.255))).add(limb((0,-.12,2.02,.140),(0,-.27,2.12,.070),(0,-.38,2.06,.022)), .12).add(cone((0,-.01,1.60), (0,-.02,1.82), .205, .185), .09)
    hood.relief(lambda p: .0085*np.sin(26*np.arctan2(p[:,0], -(p[:,1]-.10))*.55+p[:,2]*16)*smooth(.10,-.04,p[:,1]) + .0075*np.sin(p[:,2]*74+7*p[:,1]+4*np.abs(p[:,0]))*smooth(1.80,1.66,p[:,2]))
    hood.cut(ball((0,.165,1.875), (.158,.25,.212)), .035)
    F.kind = 'cloth'; F.clay(hood, lambda V: mix(rgb(LO), rgb(MD), smooth(1.55, 2.08, V[:,2])[:,None]), (hd,'neck'), h=.0150, ratio=.55); F.kind = 'plain'
    edge = lambda r, dy, n=44: [A(math.sin(tau*j/n)*.172*r, .135+dy+.035*abs(math.cos(tau*j/n))-.030*abs(math.sin(tau*j/n)), 1.880+math.cos(tau*j/n)*.226*r) for j in range(n)]
    F.sheet([edge(1.05,-.02), edge(1.06,.012), edge(.99,.020), edge(.93,-.004)], lambda V: mix(rgb(BRONZE), rgb(GOLD), smooth(1.66,2.05,V[:,2])[:,None]), hd, METAL, wrap=True); F.tube(edge(1.025,.018), .0060, SUN, hd, METAL, closed=True, n=5)
    for j in range(2, 44, 4): F.gem(edge(1.02,.022)[j], (.0085,.0085,.006), MAG if j % 8 == 2 else SUN, hd, mat=GLOW if j % 8 == 2 else METAL, n=6)
    F.clay(Clay().add(ball((0,.045,1.87), (.160,.115,.20))), 0x05030c, hd, h=.026, ratio=.5)
    M = Clay().add(ball((0,.080,1.900), (.128,.118,.150))).add(ball((0,.115,1.800), (.082,.086,.090)), .07).add(ball((0,.155,1.722), (.036,.038,.026)), .05)
    M.both(lambda s: ball((s*.082,.150,1.862), (.036,.040,.026)), .030).both(lambda s: limb((s*.016,.196,1.935,.014),(s*.066,.186,1.965,.016),(s*.118,.118,1.978,.011)), .018).add(limb((0,.190,1.940,.0125),(0,.228,1.850,.0165)), .018)
    M.both(lambda s: ball((s*.058,.212,1.905), (.040,.040,.021)), .016, cut=True).both(lambda s: ball((s*.058,.150,1.903), (.034,.040,.021)), .005).cut(limb((-.045,.190,1.784,.0055),(0,.212,1.775,.0070),(.045,.190,1.784,.0055)), .006)
    M.both(lambda s: limb((s*.028,.225,1.835,.004),(s*.062,.180,1.795,.005),(s*.070,.150,1.760,.003)), .008, cut=True)
    def mask(V):
        c = mix(rgb(0x8a7046), rgb(0xe2d6bb), smooth(1.70,1.92,V[:,2])[:,None]); c = mix(c, rgb(0x6a5436), (smooth(.55,.9,mottle(V,16,3))*.45)[:,None])
        for s in (-1, 1): c = mix(c, rgb(0x1a0c26), (np.exp(-np.sum(((V-A(s*.058,.18,1.905))/A(.046,.07,.027))**2, 1))*.85)[:,None])
        return c
    F.kind = 'bone'; F.clay(M, mask, hd, SATIN, h=.0088, ratio=.6); F.parts[-1]['jaw'] = 'skin'; F.kind = 'plain'; F.mouth = (lambda x: 1.776+3.6*x*x, (.03,1.83), .14, 13)
    F.decal(M, [(x, 1.7775+3.6*x*x) for x in np.linspace(-.042,.042,9)]+[(x, 1.7735+3.6*x*x) for x in np.linspace(.040,-.040,9)], 0x140814, hd, .0016, step=.02); F.parts[-1]['jaw'] = 'skin'
    eyes(F, M, .058, 1.903, .032, .027, hd, tilt=.28, lift=.0022, col=MAG, core=0xffe0ff)
    line = lambda P, w, c=MAG, mt=GLOW: F.tube(M.hit([A(x,.7,z) for x, z in P], np.broadcast_to(A(0,-1,0),(len(P),3)))+A(0,.0012,0), w, c, hd, mt, n=4)
    for s in (-1, 1):
        line([(s*.050,1.872),(s*.056,1.840),(s*.050,1.800),(s*.056,1.768)], [.0042,.0030,.0010]); line([(s*.022,1.995),(s*.060,2.012),(s*.098,1.990),(s*.112,1.950)], [.0015,.0036,.0015], GOLD, METAL)
        horn(F, [(s*.125,.04,2.055),(s*.235,.0,2.17),(s*.250,-.05,2.34),(s*.150,-.02,2.49)], .042, hd, col=0x1e1830, tip=0x9a62d2, rings=7)
    line([(0,2.035),(0,1.965)], [.0015,.0062,.0015]); F.gem(M.hit([A(0,.7,2.000)], [A(0,-1,0)])[0], (.0155,.026,.012), MAG, hd, mat=GLOW, n=4)
    F.tube(M.hit([A(x,.7,z) for x, z in ((.035,2.02),(.052,1.985),(.044,1.955))], np.broadcast_to(A(0,-1,0),(3,3))), .0016, 0x2a1c18, hd, n=4)
    body = Clay().add(ball((0,0,1.38), (.185,.130,.20))).add(ball((0,0,1.1), (.140,.110,.17)), .1).both(lambda s: ball((s*.175,-.005,1.495), (.085,.080,.072)), .08); wrap = lambda p: .0060*np.sin(p[:,2]*82+22*p[:,0]+3*np.sin(p[:,0]*18))
    F.kind = 'cloth'; F.clay(body.relief(wrap), lambda V: mix(rgb(LO), rgb(MD), smooth(1.0,1.55,V[:,2])[:,None]), ('hips','spine','chest'), h=.0165, ratio=.5)
    cape = tuple(e[0] for e in ex if e[0] != 'tip'); L = ('hips','thighL','thighR')+cape; cols = 77
    def robe(r0, r1, z0, z1, pts, rows, fold, torn):
        g = []
        for i in range(rows):
            u = i/(rows-1); row = []
            for j in range(cols):
                a = tau*j/cols; zig = abs(((a/tau*pts) % 1)*2-1); r = mix(r0,r1,u**.85)*(1+fold*u**.6*(math.cos(a*pts+1.2*math.sin(a*2))+.35*math.cos(a*pts*2.4+1)))
                row.append(A(math.sin(a)*r, math.cos(a)*r*.86, mix(z0,z1,u) + torn*u**3*zig*(1+.35*math.sin(a*5))))
            g.append(row)
        return np.array(g)
    G = robe(.140,.345,1.12,.06,11,10,.085,.27); F.sheet(G, lambda V: mix(mix(rgb(0x8a3ac0), rgb(LO), smooth(.10,.44,V[:,2])[:,None]), rgb(MD), smooth(.5,1.1,V[:,2])[:,None]), L, wrap=True, power=3)
    G = robe(.152,.262,1.11,.50,9,6,.070,.16); F.sheet(G, lambda V: mix(rgb(0x171c4c), rgb(0x33459a), smooth(.5,1.08,V[:,2])[:,None]), L, wrap=True, power=3); F.kind = 'plain'; F.tube(G[-1]*A(1.01,1.01,1), .0062, GOLD, L, METAL, closed=True, n=5); F.parts[-1]['power'] = 3
    P = lambda k, x: A(x*(1+.45*k), .150+.135*k+.008*math.cos(x*60), 1.10-.70*k-(.07*k if abs(x) < .01 else 0)); g = [[P(k,x) for x in np.linspace(-.072,.072,7)] for k in np.linspace(0,1,9)]
    F.kind = 'cloth'; F.sheet(g, lambda V: mix(rgb(0x3a1a4c), rgb(0x6a2f86), smooth(.45,1.05,V[:,2])[:,None]), L, power=3); F.kind = 'plain'; F.tube([q[0] for q in g]+list(g[-1][1:-1])+[q[-1] for q in g[::-1]], .0068, GOLD, L, METAL, n=5); F.parts[-1]['power'] = 3
    for k in (.16,.38,.60,.82):
        q = P(k,0)+A(0,.006,0); F.gem(q, (.028,.036,.008), GOLD, L, mat=METAL, n=4); F.parts[-1]['power'] = 3; F.gem(q+A(0,.006,0), (.014,.020,.009), MAG, L, mat=GLOW, n=4); F.parts[-1]['power'] = 3
    hoop(F, 1.115, .156, .128, .020, 0x3a1a4c, 'hips', MATTE, kind='cloth'); hoop(F, 1.090, .164, .136, .0095, GOLD, 'hips', METAL, sides=6); belt_face(F, (0,.140,1.095), .044, 'hips', MAG)
    for k, (z, r, c0, c1) in enumerate(((1.545,.245,0x171c4c,0x3a4ea6),(1.590,.190,0x3a1a4c,0x7a3a9a))):   # a tiered mantle
        n = 72; G = []
        for q, zz in ((r*.62,z+.055),(r*.85,z+.035),(r,z),(r*1.10,z-.055),(r*1.15,z-.105)): G.append([A(math.sin(tau*j/n)*q*1.14*(1+.03*math.cos(tau*j/n*18)*(q>r*.9)), math.cos(tau*j/n)*q*.84*(1+.03*math.cos(tau*j/n*18)*(q>r*.9)), zz - .030*abs(((j/n*12)%1)*2-1)*(q > r*1.12)) for j in range(n)])
        F.kind = 'cloth'; F.sheet(G, lambda V, z=z, c0=c0, c1=c1: mix(rgb(c0), rgb(c1), smooth(z-.10,z+.05,V[:,2])[:,None]), 'chest', wrap=True); F.kind = 'plain'; F.tube(G[-1], .0068, GOLD, 'chest', METAL, closed=True, n=5)
    for i in range(9): a = (i-4)*.34; c = A(math.sin(a)*.268, math.cos(a)*.212, 1.505-.030*math.cos(a)); d = A(math.sin(a),math.cos(a),0); (skull(F, c+d*.010, .040 if i == 4 else .030, 'chest', facing=d) if i % 2 == 0 else F.gem(c, (.016,.024,.012), MAG, 'chest', facing=d, mat=GLOW, n=6))
    for s, S in ((-1,'L'), (1,'R')):
        (sh, el, wr), _ = limbs_of(J, s); fd = unit(wr-el); n = 44; dn = unit(np.cross(fd, A(0,1,0))); dn = dn if dn[2] < 0 else -dn; F.kind = 'cloth'
        F.clay(Clay().add(limb((*sh,.072),(*el,.060),(*mix(el,wr,.5),.060))).relief(lambda p: .005*np.sin((p@unit(el-sh))*95)), lambda V: mix(rgb(LO), rgb(MD), smooth(1.1,1.5,V[:,2])[:,None]), ('chest','arm'+S,'fore'+S), h=.0150, ratio=.5)
        def sleeve(rs, k=1): return np.array([[mix(el,wr,u) + r*(1+.045*math.cos(tau*j/n*9)*min(1,u*1.5))*(math.cos(tau*j/n)*A(0,1,0)*.78 + math.sin(tau*j/n)*dn*(1+(1.55*u*u*k if math.sin(tau*j/n) > 0 else 0))) for j in range(n)] for u, r in rs])
        G = sleeve(((.05,.062),(.30,.078),(.55,.098),(.80,.122),(.98,.142))); F.sheet(G, lambda V: mix(rgb(MD), rgb(LO), smooth(.95,1.25,V[:,2])[:,None]*.6), 'fore'+S, wrap=True); F.kind = 'plain'
        F.tube(G[-1], .0078, GOLD, 'fore'+S, METAL, closed=True, n=5); F.tube((G[-1]*.7+G[-2]*.3)*1.0, .0042, GOLD, 'fore'+S, METAL, closed=True, n=4); F.kind = 'cloth'
        F.sheet(sleeve(((.50,.060),(.80,.082),(1.02,.096)), .55), 0x5a2a78, 'fore'+S, wrap=True); F.kind = 'plain'
        n0 = len(F.parts); F.kind = 'hide'; hand(F, S, s, wr, fd, S == 'R', 1.0, 0x4a3a86, 0x1c1434, h=.0075); F.kind = 'plain'
        for p in F.parts[n0+1:]: p['kind'] = KINDS['plain']
    # ---- the staff: a twisted stem, a caged star and hanging charms
    wr, fd = A(*J['wrist']), unit(A(*J['wrist'])-A(*J['elbow'])); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn; o = wr + fd*.075 + inn*.026; at = lambda y: o + A(0,y,0); b = 'handR'
    F.kind = 'bone'
    for q in (0, pi): F.tube([at(y)+.0095*A(math.cos(y*16+q),0,math.sin(y*16+q)) for y in np.linspace(-.95,.62,34)], [.006,.0135,.0135,.0155], 0x3a2a30, b, SATIN, n=6)
    F.kind = 'plain'
    for y in (-.93,-.5,-.12,.14,.56): F.sheet([ring_on(at(y+q), A(0,1,0), v, 14) for q, v in ((-.014,.014),(-.010,.027),(0,.031),(.010,.027),(.014,.014))], GOLD, b, METAL, wrap=True)
    F.clay(Clay().add(ball(at(.80), .062)), MAG, b, GLOW, h=.014, ratio=.7)
    for i in range(5):
        d = A(math.cos(i*tau/5+.4),0,math.sin(i*tau/5+.4)); F.lock([at(.58)+d*.014, at(.68)+d*.105, at(.82)+d*.118, at(.95)+d*.060, at(1.06)+d*.085], .0150, GOLD, b, METAL, face=d, flat=.7, n=6, seg=6, taper=lambda u: np.interp(u,[0,.4,.8,1],[1,.85,.6,.05])); F.gem(at(.82)+d*.128, (.012,.018,.009), SUN, b, facing=d, mat=METAL, n=4)
    for y, v in ((.70,.108),(.90,.092)): F.tube(ring_on(at(y), A(0,1,0), v, 22), .0060, SUN, b, METAL, closed=True, n=5)
    return R, F

# ---------------------------------------------------------------- the two lords share a face of war
def war_face(o, k, gaunt=0):
    """A heavy, human skull with a hooked nose and a scowl. o and k place it."""
    P = lambda x, y, z: A(x*k, y*k, (z-3.80)*k) + A(*o); L = lambda *pts: limb(*[(*P(x,y,z), r*k) for x, y, z, r in pts]); E = lambda c, r, rot=None: ball(P(*c), A(*r)*k, rot)
    C = Clay().add(E((0,.07,3.86), (.258,.270,.275))).add(E((0,.205,3.68), (.200,.195,.210)), .09*k)
    C.both(lambda s: L((s*.190,.10,3.620,.066),(s*.118,.300,3.495,.060),(0,.355,3.470,.060)), .055*k).add(E((0,.375,3.462), (.060,.050,.044)), .04*k).both(lambda s: E((s*.172,.285,3.722), (.066,.074,.036)), .040*k)
    C.both(lambda s: L((s*.032,.402,3.868,.036),(s*.125,.385,3.912,.045),(s*.236,.245,3.938,.032)), .030*k)
    C.add(L((0,.385,3.872,.032),(0,.452,3.775,.034),(0,.482,3.712,.038)), .036*k).add(E((0,.476,3.690), (.038,.036,.030)), .02*k).both(lambda s: E((s*.046,.436,3.690), (.028,.036,.024)), .018*k).both(lambda s: E((s*.028,.474,3.668), (.011,.020,.009)), .008*k, cut=True)
    C.both(lambda s: E((s*.122,.445,3.806), (.074,.062,.034)), .036*k, cut=True).both(lambda s: E((s*.122,.338,3.803), (.060,.062,.039)), .012*k)
    C.both(lambda s: L((s*.062,.458,3.690,.008),(s*.112,.405,3.618,.011),(s*.122,.370,3.560,.007)), .026*k, cut=True)
    if gaunt: C.both(lambda s: E((s*.200,.270,3.620), (.060,.110,.070)), .06*k, cut=True)
    C.add(L((-.095,.345,3.588,.018),(0,.420,3.598,.024),(.095,.345,3.588,.018)), .03*k).add(L((-.075,.350,3.530,.018),(0,.405,3.522,.025),(.075,.350,3.530,.018)), .03*k)
    C.cut(L(*[(u*.118, .438-.105*u*u, 3.560-.018*u*u, .018-.006*abs(u)) for u in (-1,-.6,-.2,.2,.6,1)]), .011*k)
    return C, P
def war_paint(P, k, lo, mid, hi, belly, seed, pit):
    z = lambda v: P(0,0,v)[2]; skin = paint(lo, mid, hi, z(3.42), z(3.92), 4.2/k, seed, belly, P(0,.43,3.56), A(.20,.20,.10)*k)
    def f(V):
        c = skin(V)
        for s in (-1, 1): c = mix(c, rgb(pit), (np.exp(-np.sum(((V-P(s*.122,.38,3.808))/(A(.088,.12,.044)*k))**2, 1))*.78)[:,None])
        return c
    return f

def king():
    J = dict(hips=(0,0,1.95), spine=(0,0,2.22), chest=(0,.02,2.66), neck=(0,.06,3.30), head=(0,.12,3.42), top=(0,.12,4.3),
        shoulder=(.66,-.02,3.12), elbow=(1.18,-.10,2.64), wrist=(1.66,-.02,2.18), knuckle=(1.86,0,1.98), hip=(.30,0,1.86), knee=(.40,.08,1.06), ankle=(.43,-.06,.26), toe=(.45,.40,.10))
    ex = []
    for n, x in (('capeA',-.42),('capeB',0),('capeC',.42)):
        p = 'chest'
        for i in range(4): ex.append((f'{n}{i}', p, (x*(1+.16*i),-.34-.12*i,3.10-.66*i), (x*(1.16+.16*i),-.46-.12*i,2.44-.66*i))); p = f'{n}{i}'
    ex += [marker('tip','handR',grip(J,2.3)(1.05+.24)), marker('palm','handL',(-1.92,.05,1.92))]
    R = Rig('King', J, ex, 2.0); F = Figure('King'); hd = 'head'
    LO, SK, HI, BE = 0x191238, 0x43388a, 0x6f64b4, 0x7a6cae; DK, ARM = 0x12141c, 0x2b3a46; WINE, RED = 0x3c0a14, 0xa8231c; HAIR = 0x0e0a14; T = ('hips','spine','chest')
    H, P = war_face((0,0,3.80), 1.0); F.kind = 'hide'; F.clay(H, war_paint(P, 1, LO, SK, HI, BE, 3, 0x0d0620), hd, HIDE, h=.0190, ratio=.62); F.parts[-1]['jaw'] = 'skin'; F.kind = 'plain'; F.mouth = (lambda x: 3.560-1.25*x*x, (.08,3.66), .28, 14)
    F.decal(H, [(u*.100, 3.560-.016*u*u+.014) for u in np.linspace(-1,1,9)]+[(u*.100, 3.560-.016*u*u-.014) for u in np.linspace(1,-1,9)], 0x1c060f, hd, .004, back=1.2, step=.03); F.parts[-1]['jaw'] = 'skin'
    gums(F, H, lambda u: (u*.080, 3.572-.008*u*u), 6, .024, hd, 1, big=(0,5)); gums(F, H, lambda u: (u*.088, 3.545-.008*u*u), 6, .022, hd, -1, big=(0,5)); eyes(F, H, .122, 3.803, .055, .042, hd, tilt=.30, lift=.0045, col=FIRE, core=0xffe27a)
    for s in (-1, 1):
        horn(F, [(s*.23,.05,4.00),(s*.48,-.03,4.10),(s*.64,-.16,4.25),(s*.60,-.30,4.48)], .108, hd, n=14, rings=9, col=0x4a3836, tip=0xe0b878)
        F.kind = 'hide'; F.lock([(s*.24,.06,3.74),(s*.42,.0,3.80),(s*.60,-.10,3.89)], .098, SK, hd, HIDE, face=A(0,1,0), flat=.24, tip=LO, n=10, taper=lambda u: np.interp(u,[0,.3,.6,1],[.55,1,.72,.03])); F.kind = 'plain'
        for k in range(3): F.tube(circle_v((s*(.33+.055*k),.02-.02*k,3.655+.025*k), .034-.005*k, (.2,1,0), 16), .008, SUN, hd, METAL, closed=True, n=6)
        F.kind = 'hair'
        for k in range(5): F.lock([P(s*(.012+.008*k),.462-.006*k,3.632-.008*k),P(s*.085,.445-.006*k,3.606-.014*k),P(s*(.160+.008*k),.395-.005*k,3.580-.016*k),P(s*(.215+.012*k),.345,3.600-.010*k),P(s*(.240+.016*k),.325,3.655+.010*k)], .0135, HAIR, hd, face=A(0,1,0), flat=.7, n=6, seg=3, tip=0x2c1c22, taper=lambda u: np.interp(u,[0,.3,1],[.7,1,.03]))
        for k in range(4): F.lock([P(s*(.045+.045*k),.440-.035*k,3.895+.012*k),P(s*(.095+.045*k),.425-.045*k,3.942+.014*k),P(s*(.160+.05*k),.345-.05*k,3.972+.012*k)], .0190, HAIR, hd, face=A(0,1,0), flat=.5, n=6, seg=3)
        F.kind = 'plain'
    rnd = np.random.default_rng(8); F.kind = 'hair'
    for i in range(30):   # a braided, oiled beard over loose strands
        a = mix(-1.25, 1.25, (i%15)/14) + rnd.uniform(-.05,.05); r = i//15; x = math.sin(a)*.165; y = .18+math.cos(a)*.200; z = 3.500+.10*abs(math.sin(a))**2-.030*r; l = (.40-.20*abs(a)/1.25)*rnd.uniform(.85,1.12)
        F.lock([(x,y-.02,z+.02),(x*1.10,y+.045,z-l*.35),(x*.92,y+.050,z-l*.72),(x*.62+rnd.uniform(-.02,.02),y+.035,z-l)], .0290, HAIR, hd, face=A(math.sin(a),math.cos(a),0), flat=.55, n=5, seg=3, tip=0x3a262c, taper=lambda u: np.interp(u,[0,.2,.6,1],[.6,1,.8,.04]))
    for i in range(26):
        a = (i-12.5)*.155; r = i%2; F.lock([(math.sin(a)*.245,.08-math.cos(a)*.235,3.94),(math.sin(a)*(.36+.03*r),.03-math.cos(a)*.33,3.62),(math.sin(a)*.42,-.01-math.cos(a)*.38,3.34),(math.sin(a)*(.47+.03*r),-.05-math.cos(a)*.42,3.04-.08*rnd.uniform(0,1))], .055, HAIR, hd, face=lambda p: p-A(0,.1,p[2]), flat=.42, n=5, seg=3, tip=0x3a262c, taper=lambda u: np.interp(u,[0,.2,.6,1],[.6,1,.85,.04]))
    F.kind = 'plain'
    for z, w in ((3.335,.052),(3.225,.040)): F.sheet([ring_on(A(0,.405+.4*(3.335-z),z+q), A(0,0,1), v*w, 16) for q, v in ((-.030,.8),(-.024,1),(.024,1),(.030,.8))], GOLD, hd, METAL, wrap=True)
    # ---- helm: a ridged dome, a jewelled brow and a horsehair crest
    n = 60; ring = lambda z, r, dz=0, rib=0: [A(math.sin(tau*j/n)*r*(1+rib*abs(math.cos(tau*j/n*6))**.5), .085+math.cos(tau*j/n)*r*.99*(1+rib*abs(math.cos(tau*j/n*6))**.5), z + dz*max(0, math.cos(tau*j/n))**6) for j in range(n)]
    F.sheet([ring(3.965,.275),ring(3.960,.318),ring(3.985,.330),ring(4.075,.330,.075),ring(4.090,.318,.085),ring(4.098,.302,.05,.02),ring(4.190,.285,0,.045),ring(4.285,.225,0,.05),ring(4.355,.130,0,.04),ring(4.385,.050)], lambda V: mix(rgb(0x3a2c22), rgb(GOLD), smooth(3.98,4.34,V[:,2])[:,None]), hd, METAL, wrap=True)
    for z, r, dz in ((3.972,.326,0),(4.082,.328,.08)): F.tube(ring(z, r, dz), .0125, SUN, hd, METAL, closed=True, n=6)
    for j in range(12):
        a = tau*j/12; d = A(math.sin(a),math.cos(a),0); F.gem(A(0,.085,4.028)+d*.328, (.026,.030,.018), [0xd01a34,0x1f9ab8][j%2], hd, facing=d, mat=(.35,.20), n=6) if j else None
    c = A(0,.418,4.085); F.gem(c, (.070,.095,.020), GOLD, hd, mat=METAL, n=6); F.gem(c+A(0,.020,0), (.040,.060,.028), 0xd01a34, hd, mat=(.35,.25), n=6)
    for s in (-1, 1):   # cheek plates
        G = [[A(s*(.292-.040*u+.012*q), .215+.055*u+.085*q*(1-.35*u), 3.965-.39*u+.045*u*q) for q in np.linspace(-1,1,5)] for u in np.linspace(0,1,7)]; F.sheet(G, lambda V: mix(rgb(0x3a2c22), rgb(GOLD), smooth(3.58,3.95,V[:,2])[:,None]), hd, METAL); F.tube([g[0] for g in G]+list(G[-1][1:-1])+[g[-1] for g in G[::-1]], .0095, SUN, hd, METAL, n=5)
    F.sheet([ring_on(A(0,.085,4.37+q), A(0,0,1), v, 18) for q, v in ((0,.060),(.02,.085),(.04,.060),(.075,.048),(.10,.075),(.12,.060))], GOLD, hd, METAL, wrap=True); F.kind = 'crest'
    for i in range(38):
        v = ((i%19)/18-.5)*2; r = i//19; j = rnd.uniform(-.02,.02); F.lock([(v*.030,.085,4.46),(v*.085+j,.10-.05*r,4.66-.03*r),(v*.135+j,-.12-.05*r,4.84-abs(v)*.12-.05*r),(v*.185+j,-.48,4.70-abs(v)*.16-.08*r),(v*.205+j,-.76,4.32-.12*r+j*3),(v*.170,-.84,4.02-.16*r+j*5)], .034, [0x3a3a3a,0x4c4c4c,0x2c2c2c][i%3], hd, face=A(1,0,0), flat=.6, n=6, seg=3, tip=0x565656, taper=lambda u: np.interp(u,[0,.15,.6,1],[.5,.9,1,.04]))
    F.kind = 'plain'
    # ---- body, then a cuirass laid over the same muscle
    B = torso(1.93, 3.32, .66, .40, .375, y=.01); B.add(limb((0,.03,3.12,.245),(0,.07,3.32,.205),(0,.10,3.50,.180)), .14)
    F.kind = 'hide'; F.clay(B, paint(LO, SK, HI, 1.9, 3.1, 3, 5, BE, (0,.35,2.40), (.2,.25,.32)), T+('neck',), HIDE, h=.0330, ratio=.5); F.kind = 'plain'
    box = ((-1,-.9,1.7),(1,.9,3.7)); top = lambda x: 3.13 - .42*np.maximum(0,.17-np.abs(x)) - .10*np.abs(x); vest = shell(B.__call__, .030, lambda p: p[:,2]-top(p[:,0]), lambda p: (2.13+.18*np.abs(p[:,0]))-p[:,2], k=.02, box=box)
    F.kind = 'leather'; F.clay(vest, lambda V: mix(rgb(0x140e12), rgb(0x3a2620), smooth(2.1,3.0,V[:,2])[:,None]), T, SATIN, h=.0300, ratio=.42); F.kind = 'plain'
    lamellar(F, vest, [2.20+.105*i for i in range(6)], 28, lambda x: .17*abs(x), lambda x: 2.80-.10*abs(x), .068, (0x4a5560,0x394350,0x5a6672), T, 1.2, .01, .40)
    plate = shell(B.__call__, .062, lambda p: p[:,2]-(3.085-.42*np.maximum(0,.17-np.abs(p[:,0]))-.05*np.abs(p[:,0])), lambda p: (2.735+.55*np.maximum(0,np.abs(p[:,0])-.06)**1.5)-p[:,2], lambda p: np.abs(p[:,0])-.47, lambda p: .04-p[:,1], k=.014, box=box)
    F.clay(plate, lambda V: mix(rgb(DK), rgb(ARM), smooth(2.72,3.05,V[:,2])[:,None]), 'chest', METAL, h=.0220, ratio=.45)
    lowz = lambda x: 2.735+.55*max(0,abs(x)-.06)**1.5; highz = lambda x: 3.085-.42*max(0,.17-abs(x))-.05*abs(x); xs = np.linspace(-.455,.455,17)
    for f, o in ((lowz,.020),(highz,-.020)): ribbon(F, plate, [(x,0,f(x)+o) for x in xs], .034, GOLD, 'chest', lift=.016, mat=METAL, seg=3, reach=1.2)
    for s in (-1, 1):
        for q in (0, 1): ribbon(F, plate, [(s*(.12+.05*q),0,2.845+.01*q),(s*(.24+.02*q),0,2.825+.02*q),(s*(.34-.02*q),0,2.895),(s*(.33-.05*q),0,2.985-.01*q),(s*(.23-.03*q),0,2.985-.03*q),(s*(.215-.01*q),0,2.925)], .013, SUN, 'chest', lift=.010, mat=METAL, seg=5, reach=1.2)
    c = plate.hit([A(0,1.2,2.885)], [A(0,-1,0)])[0]; F.gem(c, (.100,.100,.030), GOLD, 'chest', mat=METAL, n=18); F.gem(c+A(0,.030,0), (.058,.058,.040), FIRE, 'chest', mat=GLOW, n=10)
    for i in range(16): a = tau*i/16; d = A(math.sin(a),0,math.cos(a)); q = plate.hit([c*A(1,0,1)+d*.128+A(0,1.2,0)], [A(0,-1,0)])[0]; F.gem(q, (.011,.030 if i%2 == 0 else .018,.010), SUN, 'chest', facing=(0,1,0), mat=METAL, n=4) if abs(q[0]) < .3 and i not in (4,12) else None
    legs = ('hips','thighL','thighR')
    for s, S in ((-1,'L'), (1,'R')):
        (sh, el, wr), (hp, kn, an, to) = limbs_of(J, s); fd, ud, sd = unit(wr-el), unit(el-sh), unit(an-kn); F.kind = 'hide'
        F.clay(arm(sh, el, wr, .262), paint(LO, SK, HI, 2.1, 3.1, 3.2, 8+s), ('chest','arm'+S,'fore'+S,'hand'+S), HIDE, h=.0300, ratio=.48)
        n0 = len(F.parts); hand(F, S, s, wr, fd, S == 'R', 2.3, 0x332a6c, 0xcdb98f)
        for p in F.parts[n0+1:]: p['kind'] = KINDS['plain']
        F.kind = 'plain'; F.sheet([ring_on(mix(sh,el,u), ud, r, 26) for u, r in ((.60,.17),(.605,.212),(.64,.222),(.70,.214),(.705,.17))], GOLD, 'arm'+S, METAL, wrap=True)
        bracer(F, el, wr, s, .200, .138, 'fore'+S, (DK, ARM), .26, .95, FIRE)
        out = unit(A(s*.7,0,.7)-fd*(A(s*.7,0,.7)@fd)); spike(F, mix(el,wr,.34)+out*.20, unit(out-fd*.8), .36, .060, 'fore'+S, col=0x4a3836, tip=0xe0b878, n=9)
        pauldron(F, sh+A(s*.01,0,.02), ud, s, ((-.30,.13,.070,.330),(.08,.28,.298,.315),(.24,.40,.275,.292)), 1.75, ('chest','arm'+S), (DK, ARM), GOLD, thick=.046, stud=FIRE, spikes=((-.75,.75),(-.05,1.20),(.65,.75)))
        F.kind = 'cloth'; L = Clay().add(limb((*hp,.235),(*mix(hp,kn,.5),.245),(*mix(hp,kn,.9),.185),(*kn,.165),(*mix(kn,an,.15),.15)))
        F.clay(L.relief(lambda p, hp=hp: .016*np.sin(6*np.arctan2(p[:,0]-hp[0], p[:,1])+p[:,2]*5)*smooth(1.8,1.4,p[:,2])+.008*np.sin(p[:,2]*34)*smooth(1.5,1.2,p[:,2])), lambda V: mix(rgb(WINE), rgb(RED), smooth(.9,1.7,V[:,2])[:,None]), ('hips','thigh'+S,'shin'+S), h=.0320, ratio=.45); F.kind = 'leather'
        bt = Clay().add(limb((*mix(kn,an,.12),.165),(*mix(kn,an,.35),.168),(*mix(kn,an,.75),.118),(*an,.112))).add(limb((*(an+A(0,-.07,-.13)),.118),(*(an+A(0,.16,-.13)),.126),(*(an+A(0,.38,-.155)),.100),(*(an+A(0,.54,-.10)),.050),(*(an+A(0,.62,.0)),.020)), .08).keep(lambda p: .015-p[:,2], .02)
        F.clay(bt, lambda V: mix(rgb(0x120c0e), rgb(0x3a2620), smooth(.1,.9,V[:,2])[:,None]), ('shin'+S,'foot'+S), SATIN, h=.0290, ratio=.45); F.kind = 'plain'; G = []
        for i in range(11):
            u = i/10; t = mix(.06,.86,u); r = np.interp(u,[0,.2,.6,1],[.190,.198,.155,.138]); hh = np.interp(u,[0,.12,.85,1],[.9,1.35,1.2,.8]); G.append([mix(kn,an,t)+A(math.sin(q*hh)*r, math.cos(q*hh)*r+.02*(1-abs(q))**2, (.14*(1-abs(q))**1.6 if i == 0 else 0)-(.06*(1-abs(q))**1.5 if i == 10 else 0)) for q in np.linspace(-1,1,15)])
        G = np.array(G); F.sheet(G, lambda V, y=kn[1]: mix(rgb(DK), rgb(ARM), np.clip(.1+5*(V[:,1]-y), 0, 1)[:,None]), 'shin'+S, METAL); F.tube(np.concatenate([G[0], G[1:-1,-1], G[-1][::-1], G[1:-1,0][::-1]]), .0130, GOLD, 'shin'+S, METAL, closed=True, n=6); F.tube([G[i][7] for i in range(1,10)], [.006,.018,.008], GOLD, 'shin'+S, METAL, n=6)
        belt_face(F, kn+A(0,.175,.02), .115, 'shin'+S)
    skirt(F, cloth(2.12, .98, .400, .585, 13, rows=12, cols=104, cut=.30), WINE, RED, legs, .5, .0150, GOLD)
    for i in range(9):   # tassets of laced iron
        a = tau*i/9; d = A(math.sin(a),math.cos(a)*.88,0); side = A(math.cos(a),-math.sin(a)*.88,0)
        for q in range(5):
            o = d*(.435+.022*q); w = .125; z = 2.06-.115*q; G = [[A(0,0,z-.135*v-.028*(1-abs(x))*(v == 1))+o+d*.020*v+unit(d)*.018*(1-x*x)+side*x*w for x in np.linspace(-1,1,5)] for v in (0,.5,1)]
            F.sheet(G, lambda V, z=z: mix(rgb(DK), rgb(ARM), smooth(z-.14,z,V[:,2])[:,None]), legs, METAL, power=3); F.tube(G[-1], .0085, GOLD if q == 4 else BRONZE, legs, METAL, n=5); F.parts[-1]['power'] = 3; F.gem(G[1][2], (.016,.016,.012), SUN, legs, facing=unit(d), mat=METAL, n=6); F.parts[-1]['power'] = 3
    for z, w, c, kd in ((2.165,.050,WINE,'cloth'),(2.090,.056,0x33201c,'leather')): hoop(F, z, .412, .365, w, c, 'hips', MATTE if kd == 'cloth' else SATIN, kind=kd)
    for z in (2.125,2.050): hoop(F, z, .462, .412, .011, GOLD, 'hips', METAL, sides=6)
    belt_face(F, (0,.425,2.085), .165, 'hips')
    g = []; rows, cols = 20, 41; capes = tuple(e[0] for e in ex if e[0][:4] == 'cape')
    for i in range(rows):
        u = i/(rows-1); w = mix(.54,.98,u**.8); g.append([A(q*w, -.43-.30*u+.20*q*q*(1-u*.4)+(.050*math.cos(q*15)+.022*math.cos(q*33+1))*(.25+.75*u), mix(3.22,.50,u)+.17*(abs(((q+1)*3.5) % 1 - .5)*2)*u**5) for q in np.linspace(-1,1,cols)])
    G = np.array(g); F.kind = 'cloth'; F.sheet(G, lambda V: mix(rgb(0x1c0610), rgb(0x86162a), np.clip(.15+smooth(3.2,.7,V[:,2])*.85,0,1)[:,None]), ('chest',)+capes, power=3); F.kind = 'plain'
    for line, w in ((G[-1],.018),(G[-3]+A(0,-.012,0),.009),(G[:,0],.013),(G[:,-1],.013)): F.tube(line, w, GOLD, ('chest',)+capes, METAL, n=5); F.parts[-1]['power'] = 3
    for j in range(3, 40, 6): F.gem(G[-2][j]+A(0,-.018,0), (.024,.038,.012), SUN, capes, facing=(0,-1,0), mat=METAL, n=4); F.parts[-1]['power'] = 3
    roots = [(A(math.sin(a)*(.43+.035*r), .0-math.cos(a)*(.27+.03*r)*(1 if math.cos(a) > 0 else .8), 3.25-.055*r-.03*abs(math.sin(a))), A(math.sin(a), -math.cos(a), .4)) for r in range(3) for a in np.linspace(-1.5, 1.5, 36)]
    mane(F, settle(B, roots, 4.1), .23, .034, (0x3a302c,0x564840,0x2a2220), 'chest', 12); print('king mace tip', gada(F, J, 1.05, .30, 2.3, True) - A(*J['wrist']))
    return R, F

# ---------------------------------------------------------------- the Eclipse
def grahan():
    """An obsidian titan with four arms, cracked by the sunlight it swallowed."""
    J = dict(hips=(0,0,2.60), spine=(0,0,2.90), chest=(0,.02,3.42), neck=(0,.06,4.20), head=(0,.12,4.34), top=(0,.12,5.4),
        shoulder=(.80,-.02,4.02), elbow=(1.40,-.12,3.52), wrist=(1.96,-.02,3.04), knuckle=(2.18,0,2.84),
        shoulder2=(.66,-.02,3.46), elbow2=(1.16,-.12,2.98), wrist2=(1.62,-.02,2.54), knuckle2=(1.82,0,2.36),
        hip=(.30,0,2.50), knee=(.33,.06,1.70), ankle=(.34,-.05,.95), toe=(.35,.3,.8))
    ex = []
    for n, x, y in (('capeA',-.55,-.34),('capeB',0,-.46),('capeC',.55,-.34)):
        p = 'chest'
        for i in range(4): ex.append((f'{n}{i}', p, (x*(1+.2*i),y-.14*i,3.95-.80*i), (x*(1.2+.2*i),y-.14*(i+1),3.15-.80*i))); p = f'{n}{i}'
    ex += [marker('tip','handR',grip(J,2.6)(1.9)), marker('palm','handL',(-2.26,.05,2.76)), marker('eye','head',(0,.62,4.80))]
    R = Rig('Grahan', J, ex, 2.4); F = Figure('Grahan'); hd = 'head'; T = ('hips','spine','chest')
    DK, OB, VI, CR, HOT = 0x0c0814, 0x271a38, 0x5a3c80, 0xff9a24, 0xfff0b8
    H, P = war_face((0,.0,4.74), 1.22, gaunt=1); pt = war_paint(P, 1.22, DK, OB, VI, 0x3a2450, 4, 0x05030a)
    F.kind = 'hide'; F.clay(H, pt, hd, HIDE, h=.0225, ratio=.62); F.parts[-1]['jaw'] = 'skin'; F.kind = 'plain'
    zz = lambda v: P(0,0,v)[2]; F.mouth = (lambda x: zz(3.560)-1.02*x*x, (.10,zz(3.66)), .34, 15); F.decal(H, [(u*.122, zz(3.560-.016*u*u+.009)) for u in np.linspace(-1,1,9)]+[(u*.122, zz(3.560-.016*u*u-.009)) for u in np.linspace(1,-1,9)], 0xff7a1a, hd, .005, back=1.3, mat=GLOW, step=.03); F.parts[-1]['jaw'] = 'skin'
    gums(F, H, lambda u: (u*.104, zz(3.574-.010*u*u)), 8, .030, hd, 1, big=(1,6)); gums(F, H, lambda u: (u*.104, zz(3.542-.010*u*u)), 7, .028, hd, -1, big=(0,6)); eyes(F, H, .122*1.22, zz(3.803), .070, .052, hd, tilt=.34, lift=.0055, col=0xffb52e, core=0xffffff)
    def vein(field, pts, w, bones, frm=(0,1,0), reach=1.4):
        d = unit(frm); Q = spline([A(x,0,z) for x, z in pts], 5); Q = field.hit(Q + d*reach, np.broadcast_to(-d, Q.shape)); F.tube(Q - d*w*.2, [w,w*.72,w*.15], CR, bones, GLOW, n=5)
    for s in (-1, 1):
        vein(H, [(s*.035,zz(4.02)),(s*.060,zz(3.95)),(s*.040,zz(3.90))], .0075, hd); vein(H, [(s*.185,zz(3.745)),(s*.190,zz(3.66)),(s*.150,zz(3.60)),(s*.155,zz(3.52))], .0085, hd)
        # crescent horns close towards each other like the last sliver of a sun
        horn(F, [(s*.28,.06,4.98),(s*.66,.0,5.12),(s*.92,-.02,5.56),(s*.74,.04,6.02),(s*.34,.08,6.24)], .140, hd, n=16, rings=14, col=0x1c1426, tip=0xffb040)
        F.kind = 'hide'; F.lock([(s*.28,.08,4.70),(s*.52,-.02,4.80),(s*.78,-.16,4.98)], .118, OB, hd, HIDE, face=A(0,1,0), flat=.24, tip=DK, n=10, taper=lambda u: np.interp(u,[0,.3,.6,1],[.55,1,.72,.03])); F.kind = 'plain'
        for k in range(2): F.tube(circle_v((s*(.43+.07*k),.02-.02*k,4.575+.03*k), .060-.012*k, (.2,1,0), 20), .0125, SUN, hd, METAL, closed=True, n=6)
    n = 60; spires = lambda j: max(0, 1-abs(((j/n*12) % 1)*2-1)*1.5); ring = lambda z, r, dz=0: [A(math.sin(tau*j/n)*r, .085+math.cos(tau*j/n)*r*.98, z + dz*spires(j+2.5)*(1.75 if math.cos(tau*j/n) > .93 else 1)) for j in range(n)]
    F.sheet([ring(4.985,.318),ring(4.980,.362),ring(5.010,.376),ring(5.100,.376),ring(5.125,.388,.06),ring(5.135,.392,.34),ring(5.120,.366,.28),ring(5.10,.345)], lambda V: mix(rgb(0x3a2418), rgb(GOLD), smooth(4.98,5.30,V[:,2])[:,None]), hd, METAL, wrap=True)
    for z, r in ((4.995,.372),(5.112,.386)): F.tube(ring(z, r), .0140, SUN, hd, METAL, closed=True, n=6)
    for j in range(12): a = tau*j/12; d = A(math.sin(a),math.cos(a),0); F.gem(A(0,.085,5.055)+d*(.376 if j else .380), (.028,.032,.020) if j else (.055,.085,.045), HOT if j % 2 == 0 else 0xff5a1e, hd, facing=d, mat=GLOW, n=6)
    # the black sun and its corona ride behind the head
    c = A(0,-.30,5.0); disc = lambda r, y=0, k=72: [c + A(math.cos(tau*j/k)*r, y, math.sin(tau*j/k)*r) for j in range(k)]
    F.sheet([[c+A(0,.05,0)]*72, disc(1.02,.05), disc(1.08,0), disc(1.02,-.05), [c-A(0,.05,0)]*72], 0x040208, hd, MATTE, wrap=True); F.sheet([disc(1.085,.0), disc(1.120,.022), disc(1.140,0), disc(1.120,-.022), disc(1.085,.0)], HOT, hd, GLOW, wrap=True)
    F.sheet([disc(1.17,.0), disc(1.18,.050), disc(1.255,.055), disc(1.265,0), disc(1.255,-.055), disc(1.18,-.050), disc(1.17,0)], lambda V: mix(rgb(BRONZE), rgb(GOLD), smooth(4.2,6.0,V[:,2])[:,None]), hd, METAL, wrap=True)
    for j in range(24):
        a = tau*j/24; d = A(math.sin(a),0,math.cos(a)); L = [.58,.22,.38,.22][j%4]; F.lock([c+d*1.245, c+d*(1.26+L*.5), c+d*(1.26+L)], .080 if j%4 == 0 else .050, GOLD, hd, METAL, face=A(0,1,0), flat=.45, n=6, seg=3, tip=SUN, taper=lambda u: 1-u*.98)
        if j % 2 == 0: F.gem(c+d*1.22+A(0,.055,0), (.028,.028,.018), CR, hd, mat=GLOW, n=8)
    B = torso(2.58, 4.22, .80, .46, .42, y=.01, lean=1.1); B.add(limb((0,.03,3.98,.30),(0,.07,4.24,.245),(0,.09,4.44,.215)), .18).both(lambda s: ball((s*.62,-.01,3.47), (.20,.22,.20)), .12)
    F.kind = 'hide'; F.clay(B, paint(DK, OB, VI, 2.5, 4.1, 2.4, 6, 0x3a2450, (0,.4,3.15), (.25,.3,.4)), T+('neck',), HIDE, h=.0400, ratio=.5); F.kind = 'plain'
    for p, w in (([(.0,3.58),(.11,3.40),(.03,3.22),(.14,3.02),(.05,2.80),(.10,2.66)],.026),([(.0,3.58),(-.13,3.72),(-.20,3.92),(-.42,4.00),(-.56,3.96)],.026),([(.0,3.58),(.17,3.70),(.34,3.66),(.50,3.84),(.62,3.86)],.026),([(.0,3.58),(-.15,3.42),(-.16,3.18),(-.31,3.02),(-.29,2.82)],.024),([(.34,3.66),(.40,3.50),(.53,3.44)],.016),([(-.16,3.18),(-.06,3.06),(-.09,2.92)],.014),([(-.20,3.92),(-.10,4.04),(-.12,4.16)],.015),([(.14,3.02),(.27,2.96),(.30,2.84)],.014),([(.17,3.70),(.16,3.86),(.27,3.99)],.015),([(-.15,3.42),(-.34,3.46),(-.44,3.34)],.016)): vein(B, p, w, T)
    vein(B, [(0,4.1),(.10,3.8),(-.06,3.5),(.08,3.2),(0,2.9)], .024, T, (0,-1,0)); vein(B, [(.10,3.8),(.34,3.72),(.46,3.52)], .018, T, (0,-1,0)); vein(B, [(-.06,3.5),(-.32,3.44),(-.40,3.2)], .018, T, (0,-1,0))
    core = B.hit([A(0,1.4,3.58)], [A(0,-1,0)])[0]; F.sheet([circle_v(core+A(0,y,0), r, (0,1,0), 32) for y, r in ((.0,.215),(.045,.205),(.055,.170),(.030,.140),(-.01,.135))], GOLD, 'chest', METAL, wrap=True); F.gem(core+A(0,-.01,0), (.135,.135,.075), HOT, 'chest', mat=GLOW, n=14)
    for i in range(12): a = tau*i/12; d = A(math.sin(a),0,math.cos(a)); F.lock([core+d*.205+A(0,.030,0), core+d*.255+A(0,.030,0), core+d*(.34 if i%2 == 0 else .285)+A(0,.012,0)], .030, SUN, 'chest', METAL, face=A(0,1,0), flat=.5, n=5, seg=2, taper=lambda u: 1-u*.97)
    for pair, sc in (('',1.0),('2',.82)):
        for s, S in ((-1,'L'), (1,'R')):
            (sh, el, wr), _ = limbs_of(J, s, pair); fd, ud = unit(wr-el), unit(el-sh); AR, FO, HA = 'arm'+pair+S, 'fore'+pair+S, 'hand'+pair+S; limb_ = arm(sh, el, wr, .305*sc)
            F.kind = 'hide'; F.clay(limb_, paint(DK, OB, VI, 2.6, 4.0, 2.6, 9+s), ('chest',AR,FO,HA), HIDE, h=.0360, ratio=.48); F.kind = 'plain'
            side = unit(np.cross(fd, A(0,1,0)))
            for a, b, u0, u1, o, w in ((sh,el,.30,.95,.9,.020),(sh,el,.45,.85,2.6,.014),(el,wr,.05,.55,1.2,.018),(el,wr,.12,.50,2.9,.012)):
                pts = []
                for i, t in enumerate(np.linspace(0,1,6)): q = mix(a,b,u0+(u1-u0)*t); an = o+.42*(i%2)+.2*t; d = unit(A(0,1,0)*math.cos(an)+side*math.sin(an)); pts.append(limb_.hit([q+d*.7], [-d])[0])
                F.tube(pts, [w*sc,w*.7*sc,w*.15], CR, AR if a is sh else FO, GLOW, n=5, seg=3)
            n0 = len(F.parts); F.kind = 'hide'; hand(F, 'R' if pair == '' and S == 'R' else pair+S, s, wr, fd, pair == '' and S == 'R', 2.7*sc, 0x1a1028, 0xffb040, h=.0095); F.kind = 'plain'
            for p in F.parts[n0+1:]: p['kind'] = KINDS['plain']
            bracer(F, el, wr, s, .222*sc, .152*sc, FO, (0x1c1426, 0x4a3460), .40, .95, CR); F.sheet([ring_on(mix(sh,el,u), ud, r*sc, 26) for u, r in ((.60,.20),(.605,.245),(.64,.256),(.69,.247),(.695,.20))], GOLD, AR, METAL, wrap=True)
            if pair: continue
            pauldron(F, sh+A(s*.01,0,.03), ud, s, ((-.36,.15,.085,.400),(.09,.32,.358,.382)), 1.75, ('chest',AR), (0x1c1426, 0x4a3460), GOLD, thick=.046, stud=CR, spikes=((-.75,.90),(-.05,1.45),(.65,.90)))
    capes = tuple(e[0] for e in ex if e[0][:4] == 'cape'); legs = ('hips','thighL','thighR','shinL','shinR'); cols = 112; g = []; rows = 20   # robe torn into shadow
    for i in range(rows):
        u = i/(rows-1); g.append([(lambda a, zig: A(math.sin(a)*(r := mix(.45,.96,u**.8)*(1+u**.6*(.075*math.cos(a*14+math.sin(a*3))+.030*math.cos(a*31)))), math.cos(a)*r*.82, mix(2.74,.12,u)+.85*u**3.2*zig*(1+.3*math.sin(a*5))))(tau*j/cols, abs(((j/cols*14) % 1)*2-1)) for j in range(cols)])
    F.kind = 'cloth'; F.sheet(g, lambda V: mix(mix(rgb(0xff6a14), rgb(DK), smooth(.25,1.0,V[:,2])[:,None]), rgb(0x2e1a48), smooth(1.1,2.6,V[:,2])[:,None]), legs, wrap=True, power=3)
    G = cloth(2.74, 1.62, .475, .660, 9, rows=11, cols=99, cut=.34, squash=.84, fold=.055); skirt(F, G, 0x140a20, 0x4a2460, ('hips','thighL','thighR'), .5, .0150, GOLD)
    for i in range(7):
        a = tau*i/7; d = A(math.sin(a),math.cos(a)*.84,0); side = A(math.cos(a),-math.sin(a)*.84,0)
        for q in range(5):
            o = d*(.505+.036*q); w = .150; z = 2.68-.155*q; G = [[A(0,0,z-.185*v-.040*(1-abs(x))*(v == 1))+o+d*.030*v+unit(d)*.024*(1-x*x)+side*x*w for x in np.linspace(-1,1,5)] for v in (0,.5,1)]
            F.kind = 'plain'; F.sheet(G, lambda V, z=z: mix(rgb(0x1c1426), rgb(0x4a3460), smooth(z-.18,z,V[:,2])[:,None]), legs[:3], METAL, power=3); F.tube(G[-1], .0110, GOLD if q == 4 else BRONZE, legs[:3], METAL, n=5); F.parts[-1]['power'] = 3; F.gem(G[1][2], (.022,.022,.016), CR if q % 2 else SUN, legs[:3], facing=unit(d), mat=GLOW if q % 2 else METAL, n=6); F.parts[-1]['power'] = 3
    hoop(F, 2.79, .455, .392, .060, 0x2e1a48, 'hips', MATTE, kind='cloth'); hoop(F, 2.71, .490, .420, .064, 0x241620, 'hips', kind='leather')
    for z in (2.755,2.665): hoop(F, z, .542, .470, .0135, GOLD, 'hips', METAL, sides=6)
    belt_face(F, (0,.470,2.70), .200, 'hips', CR); g = []; rows, cols = 20, 45
    for i in range(rows):
        u = i/(rows-1); w = mix(.72,1.35,u**.8); g.append([A(q*w, -.52-.45*u+.24*q*q*(1-u*.4)+(.065*math.cos(q*15)+.028*math.cos(q*33+1))*(.25+.75*u), mix(4.12,.70,u)+.58*(abs(((q+1)*4) % 1 - .5)*2)*u**4) for q in np.linspace(-1,1,cols)])
    G = np.array(g); F.kind = 'cloth'; F.sheet(G, lambda V: mix(rgb(0xd04a16), rgb(0x150b22), smooth(.9,2.0,V[:,2])[:,None]), ('chest',)+capes, power=3); F.kind = 'plain'
    for line in (G[:,0], G[:,-1]): F.tube(line, .0150, GOLD, ('chest',)+capes, METAL, n=5); F.parts[-1]['power'] = 3
    # ---- crescent glaive
    at = grip(J, 2.6); b = 'handR'; Y = A(0,1,0); Z = A(0,0,1); F.kind = 'bone'; F.tube([at(-1.3), at(0), at(1.55)], [.040,.055,.050], 0x1c1426, b, SATIN, n=10, seg=4); F.kind = 'leather'
    for i in range(12): F.tube(ring_on(at(mix(-.30,.30,i/11)), unit(Y+Z*.3), .057, 14), .0095, 0x4a2c3a, b, SATIN, closed=True, n=4)
    F.kind = 'plain'
    for y in (-1.28,-.35,.35,.85,1.15,1.45): F.sheet([ring_on(at(y+q), Y, v, 18) for q, v in ((-.030,.045),(-.022,.076),(0,.084),(.022,.076),(.030,.045))], GOLD, b, METAL, wrap=True)
    F.lock([at(-1.3),at(-1.5),at(-1.75)], .070, SUN, b, METAL, flat=.8, n=8, face=Z, taper=lambda u: 1-u*.97); N = 40; mid = at(2.05); rows = []
    for i in range(N):
        a = mix(-2.35, 2.35, i/(N-1)); k = math.cos(a/2.35*pi/2); w = .30*k**.8+.004; d = Y*math.cos(a) + Z*math.sin(a); r = .62; t = .036*k+.002; X = A(1,0,0)
        rows.append([mid+d*(r+w*.55), mid+d*(r+w*.28)+X*t*.75, mid+d*(r+w*.05)+X*t, mid+d*(r-w*.12)+X*t*.6, mid+d*(r-w*.30)+X*t*.9, mid+d*(r-w*.45), mid+d*(r-w*.30)-X*t*.9, mid+d*(r-w*.12)-X*t*.6, mid+d*(r+w*.05)-X*t, mid+d*(r+w*.28)-X*t*.75])
    rows = np.array(rows)
    for q, (col, mt) in enumerate(((HOT,(.9,.75)),(0xa08ad0,(1,0)),(0x4a3a70,(1,0)),(0x4a3a70,(1,0)),(0x8a74b8,(1,0)),(0x8a74b8,(1,0)),(0x4a3a70,(1,0)),(0x4a3a70,(1,0)),(0xa08ad0,(1,0)),(HOT,(.9,.75)))): F.sheet(rows[:, [q,(q+1)%10]], col, b, mt)
    for x in (3, 7): F.tube(rows[5:-5, x], [.003,.010,.003], CR, b, GLOW, n=4)
    F.clay(Clay().add(ball(at(1.52), .105)).both(lambda s: cone(at(1.52)+Z*s*.05, at(1.62)+Z*s*.20, .050, .015), .04), GOLD, b, METAL, h=.022, ratio=.6)
    for q in (-1, 1): F.gem(at(1.52)+A(q*.092,0,0), (.050,.065,.036), CR, b, facing=(q,0,0), mat=GLOW, n=8)
    return R, F

def noisy(c, r, seed, amp=.22):
    rnd = np.random.default_rng(seed); K = [(unit(rnd.normal(size=3))*rnd.uniform(1.2,3.4), rnd.uniform(0,6), rnd.uniform(.4,1)) for _ in range(9)]; f = ball(c, r); c = np.asarray(c, float)
    def g(p):
        q = (p-c)/np.max(r); return (f(p) + np.max(r)*amp*sum(w*np.sin(q@k*2+o) for k, o, w in K)/5)*.7
    m = np.max(r)*1.35; g.box = (c-m, c+m); return g
def props():
    """Scenery for the temple gate and the realm behind it."""
    out = []; ST, SH, LT = 0xb87a4a, 0x6e4030, 0xe0a870
    GOLD, SUN, BRONZE = 0xe8a02c, 0xffd35c, 0x9a5a22   # the scenery keeps its own, brighter brass
    F = Figure('Portal'); c = A(0,0,3.3); b = 'x'; D = lambda a: A(math.sin(a),0,math.cos(a))
    prof = [(2.30,.0),(2.34,.30),(2.52,.36),(2.62,.30),(2.98,.30),(3.08,.38),(3.22,.32),(3.26,0),(3.22,-.32),(3.08,-.38),(2.98,-.30),(2.62,-.30),(2.52,-.36),(2.34,-.30)]
    F.sheet([[c + D(tau*j/80)*r + A(0,y,0) for j in range(80)] for r, y in prof+[prof[0]]], lambda V: mix(rgb(SH), rgb(LT), smooth(.2,6.4,V[:,2])[:,None]), b, wrap=True)
    for r, w in ((2.36,.045),(3.12,.05)):
        for y in (.34,-.34): F.tube([c + D(tau*j/80)*r + A(0,y,0) for j in range(80)], w, GOLD, b, closed=True, n=6)
    for j in range(16):
        a = tau*j/16; d = D(a); t = D(a+pi/2)
        for s in (-1, 1):
            q = c + d*2.80 + A(0,.31*s,0); F.gem(q, (.15,.17,.07), GOLD, b, facing=(0,s,0), mat=METAL, n=8); F.gem(q+A(0,.05*s,0), (.08,.09,.06), 0xffc03a if j%2 else 0xff5a2a, b, facing=(0,s,0), mat=GLOW, n=6)
        if abs(math.sin(a/2)) < .93:
            for off, L, w in ((0,.62 if j%2 else .86,.24),): F.lock([c+d*3.12, c+d*(3.2+L*.45), c+d*(3.2+L)], w, 0xd8904a, b, face=A(0,1,0), flat=.42, tip=0xffd48a, n=8, seg=5, taper=lambda u: np.interp(u,[0,.35,1],[.75,1,.03])); F.tube([c+d*3.2+A(0,.11,0), c+d*(3.2+L*.8)+A(0,.03,0)], [.025,.008], GOLD, b, n=4)
    top = c + A(0,0,4.0); F.clay(Clay().add(ball(top, (.46,.22,.46))), GOLD, b, METAL, h=.06, ratio=.6)
    for s in (-1, 1): F.gem(top+A(0,.18*s,0), (.24,.24,.10), 0xfff0b0, b, facing=(0,s,0), mat=GLOW, n=12)
    for j in range(12): a = tau*j/12; F.lock([top+D(a)*.42, top+D(a)*.62, top+D(a)*(.98 if j%2==0 else .74)], .09, SUN, b, METAL, face=A(0,1,0), flat=.4, n=5, seg=2, taper=lambda u: 1-u*.97)
    for k, (w, d, z) in enumerate(((3.4,1.7,.0),(2.9,1.35,.18),(2.4,1.05,.36))): F.clay(Clay().add(block((0,0,z), (w,d,.13), .05)), [SH,ST,LT][k], b, h=.11, ratio=.5)
    for s in (-1, 1):
        x = s*3.55
        F.sheet([[A(x+math.cos(tau*j/16+.2)*r, math.sin(tau*j/16+.2)*r, z) for j in range(16)] for r, z in ((.62,0),(.62,.16),(.50,.20),(.50,.34),(.36,.40),(.33,1.7),(.36,1.75),(.48,1.86),(.52,2.0),(.40,2.06),(.02,2.06))], lambda V: mix(rgb(SH), rgb(LT), smooth(0,2,V[:,2])[:,None]), b, wrap=True)
        for z, r in ((.36,.49),(.46,.37),(1.70,.36),(1.95,.51)): F.tube([A(x+math.cos(tau*j/20)*r, math.sin(tau*j/20)*r, z) for j in range(20)], .03, GOLD, b, closed=True, n=5)
        F.sheet([[A(x+math.cos(tau*j/18)*r, math.sin(tau*j/18)*r, z) for j in range(18)] for r, z in ((.10,2.06),(.34,2.16),(.44,2.36),(.40,2.40),(.30,2.24),(.02,2.2))], BRONZE, b, METAL, wrap=True)
        for j in range(5): a = tau*j/5; F.lock([A(x+math.cos(a)*.14,math.sin(a)*.14,2.24),A(x+math.cos(a)*.20,math.sin(a)*.20,2.5),A(x+math.cos(a+.7)*.08,math.sin(a+.7)*.08,2.80+.1*(j%2))], .13, 0xff6a1a, b, GLOW, face=A(math.cos(a),math.sin(a),0), flat=.5, tip=0xffe680, n=6, seg=4)
    out.append((F, 2.2))
    for name, seed, h in (('RuinA',1,4.6),('RuinB',7,2.6)):
        F = Figure(name); rnd = np.random.default_rng(seed)
        for k, (w, z) in enumerate(((.85,.12),(.70,.34),(.58,.54))): F.clay(Clay().add(block((0,0,z), (w,w,.12), .03)), [SH,ST,LT][k], 'x', h=.07, ratio=.4)
        P = Clay().add(block((0,0,.6+h/2), (.42,.42,h/2), .10)); P.cut(block((.25,0,.6+h+.05), (.7,.8,.34), .02, euler(0,0,28)), .04)
        for s in (-1, 1): P.cut(block((s*.44,0,.6+h*.45), (.05,.22,h*.32), .01), .02).cut(block((0,s*.44,.6+h*.45), (.22,.05,h*.32), .01), .02)
        F.clay(P, lambda V: mix(rgb(SH), rgb(LT), smooth(.4,h+.4,V[:,2])[:,None]), 'x', h=.06, ratio=.5)
        for z in (.72,.6+h*.86): F.tube([A(math.cos(tau*j/4+pi/4)*.62, math.sin(tau*j/4+pi/4)*.62, z) for j in range(4)], .045, GOLD, 'x', closed=True, n=5)
        for s in (-1, 1): F.gem((0,s*.40,.6+h*.45), (.10,.26,.05), 0xffb42a, 'x', facing=(0,s,0), mat=GLOW, n=4)
        out.append((F, 1.6))
    for name, seed, r in (('RockA',3,(1.5,1.3,.9)),('RockB',11,(1.0,1.2,1.5)),('RockC',21,(1.4,1.0,1.1))):
        F = Figure(name); C = Clay().add(noisy((0,0,0), r, seed)); C.keep(lambda p: p[:,2]-.45, .1)
        F.clay(C, lambda V: mix(mix(rgb(0x2a1a4a), rgb(0x6a4a9a), smooth(-1.2,.45,V[:,2])[:,None]), rgb(0xa884d0), smooth(.36,.46,V[:,2])[:,None]), 'x', h=.13, ratio=.35); out.append((F, 2))
    return out
