"""Veer, a young swordsman of Amara. Half-tied black hair under a ruby headband, a wrapped
teal angarkha beneath a lamellar cuirass, one great pauldron on the sword arm, a long red
scarf and a talwar. Every surface names its material so the game can shade it properly."""
import numpy as np, math
from sculpt import *
from rig import Rig

SKIN, BLUSH, SHADE, LIP = 0xb87a4e, 0xb4583a, 0x7e4a30, 0x8f4636
HAIR, SHEEN = 0x17121a, 0x3b2c30
GOLD, SUN, BRONZE = 0xc8923a, 0xf2cd7c, 0x85552a
TEAL, DEEP, AQUA = 0x23808c, 0x0f4250, 0x4fa3a0
RED, WINE, EMBER = 0xc92a22, 0x74141c, 0xe2532f
CREAM, SAND = 0xe6d3aa, 0xa5865a
LEATHER, DARK, STRAP = 0x5a3423, 0x24140f, 0x3c2218
RUBY, TURQ = 0xc41228, 0x1fa9b0

J = dict(hips=(0,0,1.10), spine=(0,0,1.24), chest=(0,0,1.45), neck=(0,-.015,1.80), head=(0,.0,1.90), top=(0,0,2.30),
    shoulder=(.250,-.015,1.725), elbow=(.490,-.045,1.470), wrist=(.715,-.010,1.235), knuckle=(.805,0,1.145),
    hip=(.112,0,1.05), knee=(.132,.03,.585), ankle=(.145,-.02,.12), toe=(.152,.18,.05))
TAIL = .235
extras = []
for n, x, y, dx in (('scarfA', -.10, -.165, -.045), ('scarfB', .08, -.17, .03)):
    p = 'chest'
    for i in range(5):
        extras.append((f'{n}{i}', p, (x+dx*i, y-.035*i, 1.77-TAIL*i), (x+dx*(i+1), y-.035*(i+1), 1.77-TAIL*(i+1)))); p = f'{n}{i}'
KNOT = A(0, -.125, 2.292)
p = 'head'
for i in range(3):
    extras.append((f'pony{i}', p, tuple(KNOT + A(0, -.06-.075*i, .055-.01*i-.045*i*i)), tuple(KNOT + A(0, -.06-.075*(i+1), .055-.01*(i+1)-.045*(i+1)**2)))); p = f'pony{i}'

def grip(J, size=1.0):
    """Where a weapon passes through the right fist. Returns a point along the shaft."""
    wr, fd = A(*J['wrist']), unit(A(*J['wrist'])-A(*J['elbow'])); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn
    o = wr + fd*.075*size + inn*.026*size
    return lambda y: o + A(0,y,0)
def marker(name, parent, p): return (name, parent, tuple(p), tuple(np.asarray(p, float)+A(0,.05,0)))
extras += [marker('bladeA','handR',grip(J)(.18)), marker('bladeB','handR',grip(J)(1.35)+A(0,0,-.07)), marker('palm','handL',(-.815,.03,1.135))]

# ---------------------------------------------------------------- the head
EX, EZ, EW, EH = .0525, 2.084, .0290, .0108   # eye centre, half width and half height
MOUTH = 1.9755
def head_clay():
    c = Clay().add(ball((0,-.028,2.152), (.131,.153,.143)))
    c.add(ball((0,.030,2.065), (.103,.111,.125)), .07)
    c.add(ball((0,.050,1.992), (.073,.082,.068)), .055).add(ball((0,.106,1.927), (.034,.033,.028)), .038)
    c.both(lambda s: ball((s*.071,.006,1.988), (.028,.054,.036)), .042)
    c.both(lambda s: ball((s*.077,.084,2.050), (.029,.036,.019)), .035)
    c.both(lambda s: limb((s*.016,.137,2.112,.0170),(s*.055,.136,2.1215,.0185),(s*.096,.102,2.108,.0150)), .028)
    c.both(lambda s: ball((s*EX,.172,2.086), (.036,.036,.023)), .032, cut=True)
    c.both(lambda s: ball((s*EX,.1015,EZ), (.0325,.034,.0235)), .007)
    c.add(limb((0,.138,2.112,.0135),(0,.156,2.072,.0132),(0,.171,2.036,.0142)), .020)
    c.add(ball((0,.1685,2.030), (.0175,.0165,.0145)), .012)
    c.both(lambda s: ball((s*.0175,.152,2.0235), (.0105,.015,.0100)), .009)
    c.both(lambda s: ball((s*.0095,.164,2.0125), (.0050,.0080,.0045)), .005, cut=True)
    c.add(ball((0,.104,1.984), (.054,.038,.036)), .035)
    c.add(limb((-.0420,.1185,1.9800,.0035),(-.015,.1395,1.9835,.0062),(0,.1425,1.9820,.0060),(.015,.1395,1.9835,.0062),(.0420,.1185,1.9800,.0035)), .012)
    c.add(limb((-.0330,.1215,1.9715,.0045),(0,.1375,1.9660,.0088),(.0330,.1215,1.9715,.0045)), .012)
    c.cut(limb((-.0440,.1245,MOUTH+.0026,.0022),(-.018,.1465,MOUTH+.0005,.0022),(0,.1515,MOUTH-.0008,.0024),(.018,.1465,MOUTH+.0005,.0022),(.0440,.1245,MOUTH+.0026,.0022)), .005)
    c.add(ball((0,-.014,1.935), (.056,.066,.055)), .05)
    return c
def lid(x, upper):
    """Almond outline of the eye. x runs -1 (by the nose) to 1."""
    k = np.sqrt(np.maximum(0, 1 - np.abs(x)**2.3)); tilt = .0034*x
    return EZ + tilt + (EH*k*(1+.10*x) if upper else -EH*.78*k*(1+.12*x))

def expressions(ob, fig):
    """Blink, resolve and speech as shape keys over the sculpted head."""
    clay = head_clay()
    ob.shape_key_add(name='Basis')
    blink, resolve, speak = (ob.shape_key_add(name=k, from_mix=False) for k in ('Blink', 'Resolve', 'Speak'))
    for key in (blink, resolve, speak): key.value = 0
    offset = 0
    def surface(v):
        direction = np.zeros_like(v); direction[:,1] = -1
        origins = v.copy(); origins[:,1] = .6
        return clay.hit(origins, direction)[:,1]
    for part in fig.parts:
        pts = part['V']
        start, offset = offset, offset + len(pts)
        feature = part.get('face')
        if not feature: continue
        x, y, z = pts.T
        def write(key, v):
            for i, q in enumerate(v): key.data[start+i].co = q
        if feature == 'head':
            # The jaw opens from the lip line down, and the brow gathers.
            drop = smooth(MOUTH+.0008, MOUTH-.0035, z)*smooth(.02, .10, y)*smooth(.075, .03, np.abs(x))*smooth(1.885, 1.93, z)
            write(speak, pts + np.c_[0*x, -.005*drop, -.0155*drop])
            pinch = np.exp(-((np.abs(x)-.022)/.018)**2 - ((z-2.118)/.016)**2)*smooth(.08,.12,y)
            write(resolve, pts + np.c_[-np.sign(x)*.0035*pinch, .0025*pinch, -.0062*pinch]); continue
        depth = y - surface(pts)
        def pose(key, z1, x1=None):
            v = pts.copy(); v[:,2] = z1
            if x1 is not None: v[:,0] = x1
            v[:,1] = surface(v) + depth; write(key, v)
        if feature in ('lash', 'eye'):
            u = np.clip((np.abs(x)-EX)/EW, -1, 1); line = lid(u, False) + .0012
            pose(blink, line + (z-EZ)*(.10 if feature=='lash' else .004))
            pose(resolve, np.minimum(z, lid(u, True) - .0030 + (0 if feature=='eye' else .0022)))
        elif feature=='brow': pose(resolve, z - .0060 + .110*(np.abs(x)-.03), x*.97)
        elif feature=='mouth': pose(speak, np.where(z < MOUTH, z-.0150*smooth(.044,.010,np.abs(x)), z))

def build():
    rig = Rig('Veer', J, extras)
    F = Figure('Veer'); hd = 'head'
    gradient = lambda lo, hi, z0, z1: (lambda V: mix(rgb(lo), rgb(hi), smooth(z0, z1, V[:, 2])[:, None]))

    # ---- face
    H = head_clay(); F.kind = 'skin'
    def skin(V):
        c = np.repeat(rgb(SKIN)[None], len(V), 0); g = lambda p, r: np.exp(-np.sum(((V-A(*p))/A(*r))**2, 1))[:, None]
        for s in (-1, 1):
            c = mix(c, rgb(BLUSH), g((s*.074,.10,2.030),(.036,.06,.030))*.26)
            c = mix(c, rgb(SHADE), g((s*EX,.12,EZ+.006),(.036,.05,.017))*.38)      # sockets
            c = mix(c, rgb(SHADE), g((s*.084,.05,2.004),(.022,.07,.032))*.13)          # under the cheekbone
        c = mix(c, rgb(BLUSH), g((0,.168,2.028),(.022,.03,.016))*.40)
        lips = np.maximum(smooth(.0105,.0060,np.abs(V[:,2]-1.9735)*(1+np.abs(V[:,0])*9)), 0)*smooth(.042,.028,np.abs(V[:,0]))*smooth(.118,.128,V[:,1])
        c = mix(c, rgb(LIP), lips[:,None]*.6)
        return c * (.72 + .28*smooth(1.90, 1.99, V[:, 2] + V[:,1]*.25)[:, None])
    F.clay(H, skin, hd, h=.0082, ratio=1); F.parts[-1]['face'] = 'head'
    neck = Clay().add(cone((0,-.018,1.72), (0,-.014,1.95), .080, .062)).both(lambda s: cone((s*.022,.062,1.775),(s*.060,-.020,1.935), .012, .014), .03)
    neck.add(ball((0,.064,1.872),(.011,.013,.016)),.02)
    F.clay(neck, gradient(SHADE, SKIN, 1.70, 1.93), ('chest','neck','head'), h=.014)
    for s in (-1, 1):
        F.kind = 'skin'
        ear = Clay().add(ball((s*.130,-.012,2.070), (.014,.030,.043), euler(0, s*-22, s*8)))
        ear.cut(ball((s*.147,-.002,2.074), (.011,.018,.028)), .008).add(ball((s*.130,.000,2.034), (.010,.013,.014)), .01)
        F.clay(ear, mix(rgb(SKIN), rgb(BLUSH), .25), hd, h=.0055, ratio=.6)
        F.kind = 'plain'
        F.tube(circle_v((s*.136,.0,2.004), .0175, (s*.9,.45,0), 16), .0036, GOLD, hd, closed=True, n=5)
        F.gem((s*.136,.0,1.984), (.0065,.0085,.006), RUBY, hd, facing=(s*.5,.9,0), n=6)
        # ---- the eye: lashes, white, iris and two catchlights stamped onto the sculpted lid
        F.kind = 'eye'; first = len(F.parts); q = np.linspace(-1, 1, 17)
        px = lambda u: s*(EX + EW*u)
        almond = lambda gx, up, dn: [(px(u*gx), lid(u, True)+up*(1+.35*u)) for u in q] + [(px(u*gx), lid(u, False)-dn) for u in q[::-1][1:-1]]
        outline = almond(1.07, .0040, .0005); outline.insert(len(q), (px(1.20), EZ+.0078))
        F.decal(H, outline, 0x1a0e0e, hd, .0016, step=.006)
        F.decal(H, almond(.97, -.0006, -.0004), 0xbfaea2, hd, .0024, mat=(.35,0), step=.006)
        def disc(cx, cz, r, n=20):
            out = []
            for i in range(n):
                x, z = cx + r*math.cos(tau*i/n), cz + r*math.sin(tau*i/n); u = np.clip((s*x-EX)/EW, -.97, .97)
                out.append((x, float(np.clip(z, lid(u, False)+.0004, lid(u, True)-.0008))))
            return out
        cx, cz = s*(EX-.0012), EZ+.0012
        F.decal(H, disc(cx, cz, .0124), 0x1d0d08, hd, .0030, step=.005); F.decal(H, disc(cx, cz-.0006, .0106), 0x6b3517, hd, .0035, mat=(.35,.10), step=.005)
        F.decal(H, disc(cx, cz-.0036, .0066), 0xa8622c, hd, .0039, mat=(.35,.25), step=.005); F.decal(H, disc(cx, cz, .0054), 0x070405, hd, .0044, step=.005)
        F.decal(H, disc(cx-.0042, cz+.0046, .0027, 10), 0xffffff, hd, .0052, mat=GLOW); F.decal(H, disc(cx+.0046, cz-.0048, .0014, 8), 0xffe9cc, hd, .0052, mat=GLOW)
        for i, p in enumerate(F.parts[first:]): p['face'] = 'lash' if not i else 'eye'
        # ---- brows, built from overlapping hairs so that the edge stays soft
        F.kind = 'plain'
        for i in range(13):
            u = i/12; bx = .0195 + .0720*u; bz = 2.1065 + .0150*math.sin(pi*min(1, u*1.02)*.60) - .0085*u**3
            l = .0180*(1-.35*u); ang = mix(1.05, -.12, min(1, u*1.7)); w = .0044*(1-.50*u) + .0010; d = A(math.cos(ang), math.sin(ang)); n = A(-d[1], d[0])
            a, b = A(bx, bz-.0035*(1-u)), A(bx, bz-.0035*(1-u)) + d*l
            F.decal(H, [(s*v[0], v[1]) for v in (a-n*w, mix(a,b,.55)-n*w*.9, b, mix(a,b,.55)+n*w*.9, a+n*w)], HAIR, hd, .0022+.00025*(i%3), step=.02); F.parts[-1]['face'] = 'brow'
    F.decal(H, [(x, MOUTH + .0003 + .9*x*x + .0011*(1-(x/.033)**2)) for x in np.linspace(-.033,.033,11)] + [(x, MOUTH + .0003 + .9*x*x - .0009*(1-(x/.033)**2)) for x in np.linspace(.027,-.027,9)], 0x2a0b0c, hd, .0012, step=.004); F.parts[-1]['face'] = 'mouth'
    F.decal(H, [(0,2.158),(.0042,2.140),(.0032,2.126),(0,2.1225),(-.0032,2.126),(-.0042,2.140)], 0xd23a18, hd, .0016, step=.006)

    # ---- headband: a narrow brass fillet over dark leather
    n = 52; a = np.arange(n)*tau/n; rows = []; z = 2.172 + .012*np.cos(a)
    D = np.stack([np.sin(a), np.cos(a), 0*a], 1); O = lambda dz: np.stack([0*a, 0*a-.03, z+dz], 1)
    for dz, out in ((-.0155,.003),(-.012,.010),(.012,.010),(.0155,.003)): rows.append(H.hit(O(dz) + D*.5, -D) + D*out)
    F.kind = 'leather'; F.sheet(rows, STRAP, hd, SATIN, wrap=True); F.kind = 'plain'
    for dz in (-.0135, .0135): F.tube(H.hit(O(dz) + D*.5, -D) + D*.0105, .0038, GOLD, hd, closed=True, n=5)
    for k in range(-7, 8):
        if abs(k) < 2: continue
        q = k*.155; F.gem(H.hit([A(math.sin(q)*.5, math.cos(q)*.5-.03, 2.172+.012*math.cos(q))], [-A(math.sin(q),math.cos(q),0)])[0]+A(math.sin(q),math.cos(q),0)*.009, (.0075,.0075,.004), SUN, hd, facing=(math.sin(q),math.cos(q),0), mat=METAL, n=4)
    F.gem((0,.129,2.190), (.0235,.0375,.010), GOLD, hd, facing=(0,1,.22), mat=METAL, n=4); F.gem((0,.138,2.193), (.0155,.0265,.012), RUBY, hd, facing=(0,1,.22), mat=(.35,.12), n=4)
    for s in (-1, 1): F.gem((s*.030,.126,2.184), (.0115,.0065,.006), SUN, hd, facing=(s*.25,1,.2), mat=METAL, n=4)

    hair(F, hd)
    torso = body(F, rig, gradient)
    limbs(F, gradient)
    scarf(F)
    sword(F, J)
    return rig, F

# ---------------------------------------------------------------- hair
def hair(F, hd):
    F.kind = 'hair'; ctr = A(0,-.032,2.155); R = A(.139,.160,.146)
    cap = Clay().add(ball(ctr, R)); cap.cut(block((0,.20,2.03), (.3,.150,.166), .03), .03); cap.cut(block((0,0,1.90), (.4,.4,.115), .02), .03)
    V, T = cap.mesh(.012); V, T = decimate(V, T, .5); F.put(V, T, HAIR, hd, np.c_[np.abs(np.sin(np.arctan2(V[:,0], V[:,1]-ctr[1])*38)), 0*V[:,0]], along=np.clip((V[:,2]-2.0)/.3, 0, 1))
    q = KNOT - V; q /= np.linalg.norm(q, axis=1, keepdims=True); F.parts[-1]['flow'] = q
    rnd = np.random.default_rng(21)
    def scalp(az, el, lift=0):
        """az 0 faces forward, positive to the right. el 90 is the crown."""
        a, e = np.radians([az, el]); return ctr + (R+lift)*A(math.sin(a)*math.cos(e), math.cos(a)*math.cos(e), math.sin(e))
    tone = lambda k: mix(rgb(HAIR), rgb(SHEEN), k); outward = lambda p: p-ctr
    full = lambda u: np.interp(u, [0,.15,.55,1], [.55,1,.95,.55]); blade = lambda u: np.interp(u, [0,.12,.45,.78,1], [.5,.95,1,.62,.02])
    # Combed back from the hairline into the knot, in two overlapping layers.
    for layer, (count, span, w, el0) in enumerate(((25,122,.0250,22),(20,112,.0235,38))):
        for i in range(count):
            az = (i/(count-1)-.5)*2*span + rnd.uniform(-2.5,2.5); k = abs(az)/span; e0 = mix(33 if not layer else 48, 2 if not layer else 22, k**1.6) + rnd.uniform(-2,2)
            P = [scalp(az, e0, .000)]
            for t in (.25,.5,.75): P.append(scalp(az + math.copysign(1,az)*t*t*(38-20*k) if az else 0, mix(e0, 76, t**.92), .010 + .012*math.sin(pi*t) + .004*layer + rnd.uniform(-.002,.004)))
            P.append(KNOT + A(.030*math.sin(math.radians(az)), .024*math.cos(math.radians(az)), -.012))
            F.lock(P, w*rnd.uniform(.85,1.15), tone([.1,.5,.2,.0,.35][(i*2+layer)%5]), hd, face=outward, flat=.42, n=6, seg=3, tip=tone(.3), taper=full)
    # Ragged ends at the nape, kept clear of the ears and the scarf.
    for row, (el, count, span, length, w) in enumerate(((2,12,70,.120,.0220),(18,13,84,.175,.0240),(36,12,88,.205,.0240))):
        for i in range(count):
            az = 180 + (i/(count-1)-.5)*2*span + rnd.uniform(-5,5); L = length*rnd.uniform(.70,1.20); back = math.cos(math.radians(az-180)); sway = rnd.uniform(-.030,.030)
            P = [scalp(az, el, -.004), scalp(az, el*.45-8, .012+.005*row)]; d = unit((P[1]-ctr)*A(1,1,0)); base = P[1]
            for t, out in ((.38,.014),(.70,.022),(1,.060)): P.append(base + A(0,0,-L*t) + d*(out-.014*t*max(0,back)) + np.cross(A(0,0,1),d)*sway*t*t*2)
            F.lock(P, w*rnd.uniform(.8,1.2), tone([.0,.35,.1,.55,.2][(i*3+row)%5]), hd, face=lambda p: (p-ctr)*A(1,1,.15), flat=.38, n=6, seg=3, tip=tone(.45), taper=blade)
    # Short hair over the temples, swept behind the ear.
    for s in (-1, 1):
        for k in range(6):
            e = 26-9*k; az = 58+4*k; P = [scalp(s*az, e, .002), scalp(s*(az+16), e-4, .010), scalp(s*(az+34), e-9, .012), scalp(s*(az+50+6*rnd.uniform(-1,1)), e-16, .016)]
            F.lock(P, .0195-.0012*k, tone([.1,.4,.2][k%3]), hd, face=outward, flat=.34, n=6, seg=3, tip=tone(.4), taper=blade)
        F.lock([(s*.131,.040,2.120),(s*.1335,.036,2.075),(s*.126,.040,2.030)], .0125, tone(.1), hd, face=outward, flat=.3, n=6, seg=3, tip=tone(.3), taper=blade)
    # Strands that have worked free over the band.
    for s, pts, w in ((1,[(.030,.086,2.290),(.066,.136,2.262),(.104,.136,2.196),(.124,.112,2.120),(.126,.100,2.062)],.0160),(1,[(.052,.074,2.290),(.104,.104,2.246),(.138,.090,2.170),(.143,.070,2.105)],.0150),
                      (-1,[(.016,.088,2.292),(.046,.150,2.262),(.080,.160,2.200),(.100,.138,2.135)],.0165),(-1,[(.034,.084,2.290),(.086,.126,2.254),(.126,.116,2.184),(.136,.092,2.104),(.130,.082,2.040)],.0165),
                      (-1,[(-.006,.088,2.292),(.014,.150,2.262),(.030,.166,2.212),(.050,.160,2.160)],.0120),(1,[(.008,.088,2.292),(.030,.148,2.262),(.054,.164,2.216),(.066,.156,2.172)],.0095)):
        F.lock([(s*x,y,z) for x,y,z in pts], w, tone(.25), hd, face=outward, flat=.36, n=6, seg=4, tip=tone(.6), taper=blade)
    # ---- the knot: a bronze cuff and a swept tail
    ax = unit(A(0,-.55,1)); B = np.stack([A(1,0,0), np.cross(ax, A(1,0,0)), ax], 1)
    loop = lambda h, r, m=22: [KNOT + B @ A(r*math.cos(tau*i/m), r*math.sin(tau*i/m), h) for i in range(m)]
    F.kind = 'plain'
    F.sheet([loop(-.008,.030),loop(-.008,.043),loop(.004,.045),loop(.022,.038),loop(.040,.043),loop(.046,.040),loop(.046,.028)], GOLD, hd, METAL, wrap=True)
    for h, r in ((-.004,.0455),(.041,.0435)): F.tube(loop(h, r), .0042, SUN, hd, closed=True, n=5)
    for i in range(6): a = tau*i/6+.3; F.gem(KNOT + B @ A(.040*math.cos(a), .040*math.sin(a), .020), (.0075,.0105,.005), RUBY if i%2 else TURQ, hd, facing=B @ A(math.cos(a),math.sin(a),0), n=6)
    F.kind = 'hair'; pony = ('head','pony0','pony1','pony2')
    for i in range(26):
        a = i*2.39996; r = .030*math.sqrt((i+.5)/26); k = rnd.uniform(0,1); s = KNOT + B @ A(r*math.cos(a), r*math.sin(a), .030)
        side = math.cos(a)*(.6+.4*k); up = math.sin(a)
        P = [s, s + A(side*.030, -.045, .060+.016*up), s + A(side*.060, -.125, .050+.030*up-.02*k), s + A(side*.082, -.205, -.030+.034*up-.05*k), s + A(side*.095+rnd.uniform(-.02,.02), -.255-.02*k, -.135+.04*up-.07*k)]
        F.lock(P, .0195*rnd.uniform(.85,1.2), tone([.05,.4,.15,.6][i%4]), pony, face=lambda p: p-(KNOT+A(0,-.12,-.03)), flat=.42, n=6, seg=4, tip=tone(.5), taper=blade)
    F.kind = 'plain'

# ---------------------------------------------------------------- torso, armour and skirt
def shell(field, off, *regions, k=.010, box=((-.36,-.30,.95), (.36,.30,1.90))):
    """A plate that hugs another surface. Each region is negative where the plate should stay."""
    f = lambda p: field(p) - off
    f.box = (A(*box[0]), A(*box[1])); c = Clay().add(f)
    for g in regions: c.keep(g, k)
    return c
def ribbon(F, field, pts, width, color, bones, frm=(0,1,0), lift=.004, mat=MATTE, seg=7, reach=.7):
    """A band stitched onto a surface along a path, projected from the direction `frm`."""
    d = unit(frm); P = spline(pts, seg); flat = P - np.outer(P @ d, d)
    drop = lambda Q: field.hit(Q + d*reach, np.broadcast_to(-d, Q.shape), 2*reach)
    T = np.gradient(flat, axis=0); S = np.cross(T, d); S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9); rows = []
    good = np.ones(len(P), bool)
    for k, up in ((-1,-.4),(-.8,1),(0,1.25),(.8,1),(1,-.4)):
        Q = drop(flat + S*width*.5*k); good &= np.abs(field(Q)) < .004; rows.append(Q + field.normal(Q)*lift*up)
    rows = np.array(rows)[:, good]
    F.sheet(np.transpose(rows, (1,0,2)), color, bones, mat)

def body(F, rig, gradient):
    trunk = ('hips','spine','chest')
    T = Clay().add(ball((0,-.008,1.590), (.182,.122,.185))).add(ball((0,0,1.375), (.136,.098,.17)), .11).add(ball((0,0,1.155), (.158,.116,.115)), .08)
    T.both(lambda s: cone((s*.045,-.022,1.805), (s*.215,-.018,1.735), .050, .062), .07)
    T.both(lambda s: ball((s*.082,.064,1.640), (.082,.050,.060)), .05).both(lambda s: ball((s*.105,-.075,1.64), (.085,.045,.10)), .05)
    bare = T.__call__
    Tn = Clay().add(lambda_box(bare, (A(-.34,-.28,1.0), A(.34,.28,1.90))))
    # The angarkha pulls across from the left shoulder, so its creases do too.
    Tn.relief(lambda p: .0040*np.sin(46*p[:,2] + 26*p[:,0] + 3*np.sin(11*p[:,0]+5*p[:,1]))*smooth(1.58,1.40,p[:,2])*smooth(1.12,1.22,p[:,2]) + .0022*np.sin(70*p[:,0]-24*p[:,2]))
    F.kind = 'cloth'
    F.clay(Tn, lambda V: mix(rgb(DEEP), rgb(TEAL), smooth(1.15, 1.72, V[:, 2])[:, None]), trunk, h=.0150, ratio=.45)
    collar = [[A(math.sin(tau*j/32)*r*1.04, math.cos(tau*j/32)*r*.98-.016, zz+.020*math.cos(tau*j/32)*-1) for j in range(32)] for zz, r in ((1.775,.092),(1.800,.084),(1.838,.079),(1.842,.073),(1.80,.070))]
    F.sheet(collar, DEEP, ('chest','neck'), wrap=True); F.tube(collar[2], .0042, GOLD, ('chest','neck'), METAL, closed=True, n=5)
    ribbon(F, Tn, [(.085,0,1.80),(.055,0,1.70),(-.005,0,1.56),(-.075,0,1.40),(-.115,0,1.25)], .034, RED, trunk, lift=.005)
    for off in (-.019, .019): ribbon(F, Tn, [(.085+off,0,1.80),(.055+off,0,1.70),(-.005+off,0,1.56),(-.075+off,0,1.40),(-.115+off,0,1.25)], .0075, GOLD, trunk, lift=.0075, mat=METAL)

    # ---- lamellar cuirass: leather backing, rows of lacquered plates and a brass gorget
    F.kind = 'leather'
    top = lambda p: p[:,2] - (1.665 - .55*np.maximum(0, .085-np.abs(p[:,0])) - .10*np.abs(p[:,0])); low = lambda p: (1.285 + .20*np.abs(p[:,0])) - p[:,2]
    vest = shell(bare, .0125, top, low); F.clay(vest, gradient(DARK, LEATHER, 1.30, 1.66), trunk, SATIN, h=.0115, ratio=.5)
    F.kind = 'plain'
    grid = lambda zf, m=40: [A(0,zf(a),0) for a in np.arange(m)*tau/m]
    def around(field, zf, out, m=56, r=.5):
        a = np.arange(m)*tau/m; D = np.stack([np.sin(a), np.cos(a), 0*a], 1); x = np.sin(a)*.17
        Q = field.hit(np.stack([0*a, 0*a, zf(x)], 1) + D*r, -D); good = np.abs(field(Q)) < .006; return (Q + D*out)[good]
    lows, tops = (lambda x: 1.292 + .20*np.abs(x)), (lambda x: 1.656 - .55*np.maximum(0, .085-np.abs(x)) - .10*np.abs(x))
    for zf in (lows, tops): F.tube(around(vest, zf, .001), .0058, GOLD, trunk, closed=True, n=6)
    for row in range(5):
        m = 26; zc = 1.337 + .047*row
        for j in range(m):
            a = (j + .5*(row%2))*tau/m; x = math.sin(a)*.17; zz = zc + .17*abs(x)
            if zz > float(tops(np.array([x]))[0]) - .020: continue
            d = A(math.sin(a), math.cos(a), 0); q = vest.hit([A(0,0,zz)+d*.5], [-d])[0]; nn = vest.normal(q[None])[0]
            F.gem(q + nn*.001 - A(0,0,.003), (.0185,.0285,.0075), [0x8c6a3a,0xa67c40,0x775527][(j+row)%3], trunk, facing=nn+A(0,0,.20), mat=(.85,0), n=6)
            F.gem(q + nn*.0095 + A(0,0,.012), (.0030,.0030,.0025), SUN, trunk, facing=nn, mat=METAL, n=5)
    gorget = shell(bare, .023, lambda p: p[:,2] - (1.708 - .34*np.maximum(0,.075-np.abs(p[:,0]))), lambda p: (1.580 + .42*np.abs(p[:,0])**1.35 + .05*np.minimum(1,np.abs(p[:,0])*30)*0) - p[:,2], lambda p: np.abs(p[:,0]) - .150, lambda p: .02 - p[:,1], k=.006)
    F.clay(gorget, lambda V: mix(rgb(BRONZE), rgb(GOLD), smooth(1.56,1.69,V[:,2])[:,None]), trunk, METAL, h=.0085, ratio=.5)
    for k, zf in enumerate((lambda x: 1.584 + .42*abs(x)**1.35, lambda x: 1.703 - .34*max(0,.075-abs(x)))):
        ribbon(F, gorget, [(x,0,zf(x)+(.008 if not k else -.006)) for x in np.linspace(-.143,.143,13)], .010, SUN, trunk, lift=.005, mat=METAL, seg=3)
    sun = gorget.hit([A(0,.7,1.626)], [A(0,-1,0)])[0]
    F.gem(sun, (.027,.027,.009), SUN, 'chest', facing=(0,1,.05), mat=METAL, n=16); F.gem(sun+A(0,.009,0), (.0155,.0155,.011), RUBY, 'chest', facing=(0,1,.05), mat=(.35,.10), n=8)
    for i in range(16):
        a = tau*i/16; l = .060 if i%2 == 0 else .046; d = A(math.sin(a), 0, math.cos(a)); q = gorget.hit([A(0,.7,1.626)+d*(.029+l*.42)], [A(0,-1,0)])[0]; w = .0042
        if q[1] < .06: continue
        side = A(math.cos(a),0,-math.sin(a)); c = sun*A(1,0,1); p0 = c+d*.029; p1 = c+d*l
        g = [gorget.hit([v+A(0,.7,0)], [A(0,-1,0)])[0]+A(0,o,0) for v, o in ((p0-side*w,.001),(p0,.006),(p0+side*w,.001),(p1,.002))]
        F.put(np.array([g[0],g[1],g[3],g[1],g[2],g[3]]), [(0,1,2),(3,4,5)], SUN, 'chest', METAL, open_=True)
    # A crossed harness holds the plates at the back, under the scarf.
    F.kind = 'leather'
    for s in (-1, 1): ribbon(F, vest, [(s*.15,0,1.66),(s*.02,0,1.50),(-s*.13,0,1.33)], .030, STRAP, trunk, frm=(0,-1,0), lift=.007, mat=SATIN)
    F.kind = 'plain'; q = vest.hit([A(0,-.7,1.482)], [A(0,1,0)])[0]; F.gem(q-A(0,.006,0), (.028,.028,.009), GOLD, 'chest', facing=(0,-1,0), mat=METAL, n=12); F.gem(q-A(0,.014,0), (.015,.015,.008), TURQ, 'chest', facing=(0,-1,0), n=8)

    # ---- skirt of the angarkha: deep pleats, slit at the thighs
    legs = ('hips','thighL','thighR'); cols = 96; rows = 12; S = []
    for i in range(rows):
        u = i/(rows-1); row = []
        for j in range(cols):
            a = tau*j/cols; fold = (.017*math.cos(a*14+.6*math.sin(a*3)) + .006*math.cos(a*31))*u**.75
            slit = math.exp(-((abs(math.sin(a))-1)/.05)**2)
            r = mix(.152, .258, u**.78) + fold; drop = .50 - .15*slit - .035*(1-abs(math.cos(a))) + .018*math.cos(a*14)
            row.append(A(math.sin(a)*r*1.10, math.cos(a)*r*.92 - .012*u, 1.185 - drop*u))
        S.append(row)
    S = np.array(S); hem = lambda V: mix(rgb(DEEP), rgb(TEAL), smooth(.68, 1.12, V[:, 2])[:, None])
    F.kind = 'cloth'; F.sheet(S, hem, legs, wrap=True, power=3)
    edge = lambda u: S[int(u)]*(1-(u%1)) + S[min(rows-1,int(u)+1)]*(u%1)
    push = A(1.012,1.014,1)
    F.sheet([edge(9.5)*push, edge(9.7)*(push+A(.006,.006,0)), edge(10.7)*(push+A(.006,.006,0)), edge(10.95)*push], RED, legs, wrap=True, power=3)
    F.kind = 'plain'
    for u, r, c in ((9.46,.0045,GOLD),(10.99,.0072,GOLD)): F.tube(edge(u)*A(1.022,1.024,1), r, c, legs, closed=True, n=5); F.parts[-1]['power'] = 3
    # ---- waist: a wound sash, a studded belt and a sun buckle
    waist = lambda z, r, m=44: [A(math.sin(tau*j/m)*r*1.10, math.cos(tau*j/m)*r*.84, z) for j in range(m)]
    F.kind = 'cloth'
    for k, (z, r, tilt) in enumerate(((1.275,.139,.010),(1.246,.146,-.012),(1.216,.151,.012),(1.186,.154,-.008),(1.158,.156,.006))):
        F.tube([p + A(0,0,tilt*math.sin(tau*j/44*2+k)) for j, p in enumerate(waist(z, r))], .0205, mix(rgb(WINE), rgb(RED), [.75,.35,.9,.45,.8][k]), ('hips','spine'), MATTE, n=8, closed=True)
    F.kind = 'leather'
    F.sheet([waist(1.238,.158),waist(1.236,.1755),waist(1.184,.1785),waist(1.182,.160)], STRAP, ('hips','spine'), SATIN, wrap=True)
    F.kind = 'plain'
    for z, r in ((1.235,.1765),(1.185,.1795)): F.tube(waist(z, r), .0045, GOLD, ('hips','spine'), closed=True, n=5)
    for j in range(3, 42, 3):
        a = tau*j/44; o = unit(A(math.sin(a)/1.10, math.cos(a)/.84, 0)); F.gem(waist(1.210,.178)[j], (.0125,.0125,.006), SUN, 'hips', facing=o, mat=METAL, n=8)
    F.gem((0,.148,1.210), (.047,.047,.012), GOLD, 'hips', mat=METAL, n=16); F.tube(circle_v((0,.160,1.210), .039, (0,1,0), 24), .0045, SUN, 'hips', closed=True, n=5); F.gem((0,.159,1.210), (.021,.021,.014), RUBY, 'hips', mat=(.35,.10), n=8)
    for i in range(8): a = tau*i/8; F.gem((math.sin(a)*.030,.159,1.210+math.cos(a)*.030), (.0045,.0085,.004), SUN, 'hips', mat=METAL, n=4)
    # ---- sash ends, the pouch and the empty scabbard
    F.kind = 'cloth'
    for s, l, c in ((-1,.47,RED),(-.2,.37,WINE)):
        P = spline([(-.075+.02*s,.150,1.18),(-.092+.03*s,.198,1.05),(-.100+.035*s,.226,.90),(-.100+.04*s,.232,1.18-l)], 6); w = .036
        g = [[p + A(.95,-.25,0)*w*q*(.45+.55*min(1,i/7)) + A(0,.009*math.cos(q*5+i*.4),0) for q in (-1,-.5,0,.5,1)] for i, p in enumerate(P)]
        F.sheet(g, lambda V, c=c: mix(rgb(WINE)*.8, rgb(c), smooth(.68,1.10,V[:,2])[:,None]), ('hips','thighL'), power=3)
        F.kind = 'plain'; F.tube(g[-1], .006, GOLD, ('hips','thighL'), n=5); F.parts[-1]['power'] = 3; F.kind = 'cloth'
    F.kind = 'leather'
    F.clay(Clay().add(block((.172,.040,1.135), (.030,.044,.046), .018)).add(block((.186,.040,1.155), (.024,.047,.030), .014), .004), LEATHER, 'hips', SATIN, h=.0105, ratio=.5)
    F.kind = 'plain'; F.gem((.212,.040,1.140), (.0085,.0085,.005), SUN, 'hips', facing=(1,0,0), mat=METAL, n=8); F.kind = 'leather'
    sheath = spline([(-.190,.120,1.215),(-.222,-.06,1.115),(-.262,-.27,.985),(-.298,-.47,.895),(-.318,-.60,.865)], 6)
    F.lock(sheath[::4], .034, DARK, 'hips', SATIN, face=A(-1,0,.1), flat=.42, n=9, seg=4, taper=lambda u: np.interp(u,[0,.9,1],[1,.78,.42]))
    F.kind = 'plain'
    for i, r in ((0,.036),(7,.035),(15,.032)):
        t = unit(sheath[i+1]-sheath[i]); f = unit(A(-1,0,.1) - t*(A(-1,0,.1) @ t)); sd = np.cross(t, f)
        g = [[sheath[i]+t*o+(math.cos(tau*j/14)*sd*r*q+math.sin(tau*j/14)*f*r*q*.5) for j in range(14)] for o, q in ((-.004,.95),(0,1.10),(.026,1.10),(.030,.95))]; F.sheet(g, GOLD, 'hips', METAL, wrap=True)
    F.lock(sheath[-5:], .031, GOLD, 'hips', METAL, face=A(-1,0,.1), flat=.5, n=9, seg=2, taper=lambda u: np.interp(u,[0,.1,.8,1],[.9,1,.75,.3]))
    return Tn
def lambda_box(f, box):
    g = lambda p: f(p); g.box = box; return g

# ---------------------------------------------------------------- scarf
def scarf(F):
    """A heavy cowl gathered off-centre and two long tails on their own joints."""
    F.kind = 'cloth'; both = ('chest','neck')
    for k, (z, r, th, lo, hi, ph, dip) in enumerate(((1.752,.150,.0400,.15,.70,.3,.075),(1.792,.130,.0370,.35,1.0,2.2,.055),(1.826,.110,.0300,.1,.8,4.0,.030))):
        ring = []; m = 40; n = 12
        for j in range(m):
            a = tau*j/m; lift = .012*math.sin(a+ph) - dip*max(0, math.cos(a-.35))**1.5; c = A(math.sin(a)*r*1.22, math.cos(a)*r*.98-.016, z+lift); o = A(math.sin(a), math.cos(a), 0); row = []
            for i in range(n):
                b = tau*i/n; pl = 1 + .13*math.sin(b*4 + a*3 + ph*2) + .07*math.sin(b*7 - a*5)
                row.append(c + (o*math.cos(b) + A(0,0,1)*math.sin(b)*.86)*th*pl)
            ring.append(row)
        G = np.array(ring + [ring[0]]); t = lambda V, lo=lo, hi=hi, z=z: mix(rgb(WINE), mix(rgb(RED), rgb(EMBER), .25), np.clip(lo + (hi-lo)*smooth(z-.06, z+.045, V[:,2]), 0, 1)[:, None])
        F.sheet(np.transpose(G, (1,0,2)), t, both, wrap=False); F.sheet(np.transpose(G[:, [n-1, 0]], (1,0,2)), t, both)
    for name, x, y, dx, w, c, c2 in (('scarfA',-.10,-.165,-.045,.112,WINE,RED),('scarfB',.08,-.17,.03,.082,WINE,EMBER)):
        bones = tuple(f'{name}{i}' for i in range(5)); g = []; m = 26; q = np.linspace(-1, 1, 9)
        for i in range(m):
            u = i/(m-1)*5; W = w*(.34+.70*min(1,u/2.0)); tip = max(0, u-4.55)/.45
            g.append([A(x+dx*u+k*W, y-.035*u + .014*math.cos(k*6.5+u*.8)*(1-.3*min(1,u/4)) + .010*math.sin(u*2.1), 1.77-TAIL*u + tip*.05*(1-abs(k)*.4)) for k in q])
        G = np.array(g)
        F.kind = 'cloth'; F.sheet(G, lambda V, c=c, c2=c2, G=G: mix(rgb(c), rgb(c2), np.clip(.25 + .9*smooth(1.75,.75,V[:,2]) , 0, 1)[:, None]), bones, power=4)
        F.kind = 'plain'
        for col in (0, -1): F.tube(G[:, col], .0042, GOLD, bones, METAL, n=4)
        for k in (20, 22): F.tube(G[k]+A(0,-.003,0), .0035, GOLD, bones[3:], METAL, n=4)
        F.tube(G[-1], .0052, GOLD, bones[4], METAL, n=5)
        for j in range(1, 8, 2): F.gem(G[21][j]+A(0,-.004,0), (.0085,.0125,.004), SUN, bones[4], facing=(0,-1,0), mat=METAL, n=4)
        for j in range(0, 9): F.lock([G[-1][j], G[-1][j]-A(0,0,.030), G[-1][j]-A(0,.004,.062)], .0060, c2, bones[4], MATTE, face=A(0,1,0), flat=.8, n=4, seg=2)

# ---------------------------------------------------------------- arms and legs
def limbs(F, gradient):
    tube_ring = lambda c, d, r, k=18, ry=None: [c + (r*math.cos(tau*j/k)*unit(np.cross(d, A(0,1,0))) + (ry or r)*math.sin(tau*j/k)*np.cross(d, unit(np.cross(d, A(0,1,0))))) for j in range(k)]
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda v: A(v[0]*s, v[1], v[2]); sh, el, wr, kn = [m(J[k]) for k in ('shoulder','elbow','wrist','knuckle')]
        ud, fd = unit(el-sh), unit(wr-el); out = unit(A(s*.72,0,.69) - ud*(A(s*.72,0,.69) @ ud)); fwd = np.cross(ud, out); fwd = fwd if fwd[1] > 0 else -fwd
        up2 = ('chest','arm'+S)
        # ---- a gathered sleeve over a bare, defined arm
        F.kind = 'cloth'
        sleeve = Clay().add(limb((*(sh-ud*.02),.078),(*(sh+ud*.11),.073),(*(sh+ud*.185),.069)))
        sleeve.relief(lambda p, sh=sh, ud=ud, fwd=fwd: .0040*np.sin(((p-sh)@ud)*95 + 5*np.sin(((p-sh)@fwd)*26)))
        F.clay(sleeve, gradient(DEEP, TEAL, 1.56, 1.76), up2, h=.0115, ratio=.5)
        F.sheet([tube_ring(sh+ud*o, ud, r) for o, r in ((.172,.070),(.176,.0745),(.200,.0725),(.204,.064))], RED, 'arm'+S, wrap=True)
        F.kind = 'plain'
        for o, r in ((.175,.0748),(.202,.0722)): F.tube(tube_ring(sh+ud*o, ud, r), .0042, GOLD, 'arm'+S, closed=True, n=5)
        F.kind = 'skin'
        arm = Clay().add(limb((*(sh+ud*.12),.050),(*(sh+ud*.24),.0480),(*el,.0400),(*(el+fd*.07),.0465),(*(el+fd*.17),.0410),(*wr,.0300)))
        arm.add(ball(sh+ud*.205+fwd*.018+out*.006, (.034,.034,.060), np.stack([fwd,out,ud],1)), .03).add(ball(sh+ud*.19-fwd*.022, (.030,.030,.065), np.stack([fwd,out,ud],1)), .03).add(ball(el-fwd*.022, (.022,.022,.024)), .02)
        F.clay(arm, lambda V, el=el: mix(rgb(SKIN), rgb(SHADE), (.35*np.exp(-np.sum((V-el)**2,1)/.0012))[:,None]), ('arm'+S,'fore'+S,'hand'+S), h=.0095, ratio=.55)
        # ---- shoulder armour: overlapping lames, three on the sword arm and one on the other
        R0 = 1.0 if S == 'R' else .86
        lames = [(-.070,.060,.094,.116,0),(.040,.120,.104,.112,1),(.098,.172,.097,.104,2)] if S == 'R' else [(-.055,.062,.090,.104,0)]
        for a0, a1, r0, r1, k in lames:
            g = []; span = [1.95,1.72,1.55][k]; cols = 21; rows = 8
            for i in range(rows):
                u = i/(rows-1); r = mix(r0*(.62 if k == 0 else .96), r1, math.sin(u*pi/2)**(.8 if k == 0 else 1))*R0; row = []
                for j in range(cols):
                    f = (j/(cols-1)-.5)*2; th = f*span; point = .020*(1-abs(f))**2 if i == rows-1 else 0
                    row.append(sh + A(s*.004,0,.006) + ud*(mix(a0, a1, u) + point - .020*abs(f)**3*u) + (math.cos(th)*out + math.sin(th)*fwd*.98)*r)
                g.append(row)
            G = np.array(g); F.kind = 'plain'
            F.sheet(G, lambda V, k=k, G=G, out=out, sh=sh: mix(rgb(BRONZE), rgb(GOLD), np.clip(.25+4.5*((V-sh)@out-.03), 0, 1)[:,None]), up2, METAL, power=3)
            F.tube(G[-1], .0062, SUN, up2, METAL, n=6); F.parts[-1]['power'] = 3
            for col in (0,-1): F.tube(G[:,col], .0045, SUN, up2, METAL, n=5); F.parts[-1]['power'] = 3
            # Raised ribs and rivets follow the curve of the plate.
            for j in (4,7,13,16): F.tube([G[i][j]+unit(G[i][j]-sh)*.002 for i in range(2, rows-1)], [.0014,.0036,.0014], SUN, up2, METAL, n=4); F.parts[-1]['power'] = 3
            for j in (2,18): F.gem(G[5][j], (.0062,.0062,.005), SUN, up2, facing=unit(G[5][j]-sh), mat=METAL, n=6); F.parts[-1]['power'] = 3
            if k == 0:
                c = G[4][10]; nn = unit(out*.9 - ud*.25)
                F.gem(c, (.030,.030,.008), SUN, up2, facing=nn, mat=METAL, n=14); F.parts[-1]['power'] = 3
                F.gem(c+nn*.008, (.0185,.0185,.012), TURQ if S == 'L' else RUBY, up2, facing=nn, mat=(.35,.10), n=8); F.parts[-1]['power'] = 3
        # ---- vambrace: leather wrap, a brass guard along the outer arm, three buckled straps
        L = .225; at = lambda u: el+fd*(.078+L*u); F.kind = 'leather'
        F.sheet([tube_ring(at(u), fd, r) for u, r in ((0,.040),(.01,.0525),(.35,.0505),(.75,.0420),(.985,.0385),(1,.031))], gradient(DARK, LEATHER, 1.25, 1.42), 'fore'+S, SATIN, wrap=True)
        F.kind = 'plain'; o2 = unit(out - fd*(out @ fd)); f2 = np.cross(fd, o2); g = []
        for i in range(9):
            u = i/8; r = np.interp(u, [0,.15,.6,1], [.0575,.0580,.0500,.0450]); half = np.interp(u, [0,.2,.8,1], [.75,1.15,1.05,.7])
            g.append([at(.02+.94*u) + (math.cos(q*half)*o2 + math.sin(q*half)*f2)*(r + .004*(1-abs(q))**2) - fd*(.030*(1-abs(q))**2 if i == 0 else 0) for q in np.linspace(-1,1,11)])
        G = np.array(g); F.sheet(G, lambda V, e=el, o=o2: mix(rgb(BRONZE), rgb(GOLD), np.clip(.2+14*((V-e)@o-.022), 0, 1)[:,None]), 'fore'+S, METAL)
        F.tube(np.concatenate([G[0], G[1:-1,-1], G[-1][::-1], G[1:-1,0][::-1]]), .0040, SUN, 'fore'+S, METAL, closed=True, n=5)
        F.tube([G[i][5]+o2*.001 for i in range(1,8)], [.002,.0052,.003], SUN, 'fore'+S, METAL, n=5); F.gem(G[2][5], (.0125,.019,.010), RUBY if S == 'R' else TURQ, 'fore'+S, facing=o2, mat=(.35,.10), n=6)
        for u, r in ((.20,.0528),(.55,.0475),(.88,.0420)):
            F.kind = 'leather'; F.tube(tube_ring(at(u), fd, r), .0055, STRAP, 'fore'+S, SATIN, closed=True, n=5); F.kind = 'plain'; F.gem(at(u)-o2*(r+.003), (.0085,.0085,.005), GOLD, 'fore'+S, facing=-o2, mat=METAL, n=4)
        F.kind = 'skin'; hand(F, S, s, wr, fd, fist=(S == 'R'), size=.94, h=.0066)
        F.kind = 'cloth'; F.tube(tube_ring(wr+fd*.020, fd, .0335, 14, .036), .0080, RED, 'hand'+S, MATTE, closed=True, n=6); F.kind = 'plain'

    for s, S in ((-1,'L'), (1,'R')):
        m = lambda v: A(v[0]*s, v[1], v[2]); hp, kn, an, to = [m(J[k]) for k in ('hip','knee','ankle','toe')]; d = unit(an-kn); at = lambda t: mix(kn, an, t)
        # ---- dhoti trousers, full at the thigh and bound into the greave
        F.kind = 'cloth'
        leg = Clay().add(limb((*hp,.090),(*(mix(hp,kn,.45)+A(s*.006,.004,0)),.106),(*(kn+A(0,.004,.06)),.104),(*(at(.02)),.094),(*(at(.15)),.064)))
        def folds(p, kn=kn, s=s):
            a = np.arctan2(p[:,0]-mix(kn[0], s*.112, smooth(.58,1.05,p[:,2])), p[:,1]-.01); drape = smooth(1.05,.72,p[:,2])
            return .0085*np.sin(a*7 + p[:,2]*9 + 1.3*np.sin(p[:,2]*17))*drape + .0045*np.sin(p[:,2]*64 + 3*np.sin(a*2+1))*smooth(.78,.60,p[:,2])
        F.clay(leg.relief(folds), lambda V: mix(mix(rgb(SAND), rgb(CREAM), smooth(.50,.74,V[:,2])[:,None]), rgb(DEEP), smooth(.80,.88,V[:,2])[:,None]), ('hips','thigh'+S,'shin'+S), h=.0150, ratio=.42)
        # ---- soft boots with a turned toe
        F.kind = 'leather'
        boot = Clay().add(limb((*at(.08),.066),(*at(.30),.0640),(*at(.62),.0500),(*(an+A(0,0,.03)),.0440)))
        boot.add(limb((*(an+A(0,-.030,-.050)),.052),(*(an+A(0,.06,-.052)),.054),(*(an+A(s*.004,.140,-.062)),.050),(*(an+A(s*.004,.200,-.066)),.032),(*(an+A(s*.004,.238,-.044)),.0130)), .04)
        boot.relief(lambda p: .0035*np.sin(p[:,2]*120+2*np.sin(p[:,1]*40))*smooth(.30,.20,p[:,2])*smooth(.10,.16,p[:,2])); boot.keep(lambda p: .020 - p[:, 2], .006)
        F.clay(boot, lambda V: mix(rgb(DARK), rgb(LEATHER), smooth(.02,.45,V[:,2])[:,None]), ('shin'+S,'foot'+S), SATIN, h=.0110, ratio=.5)
        sole = Clay().add(limb((*(an+A(0,-.030,-.050)),.057),(*(an+A(0,.06,-.052)),.059),(*(an+A(s*.004,.140,-.062)),.055),(*(an+A(s*.004,.196,-.070)),.034)), .04).keep(lambda p: p[:,2]-.026, .004).keep(lambda p: .002-p[:,2], .003)
        F.clay(sole, DARK, 'foot'+S, MATTE, h=.0110, ratio=.4)
        F.kind = 'plain'
        ribbon_y = [(an[0]+s*.004, an[1]+.075, .145),(an[0]+s*.004, an[1]+.115, .118),(an[0]+s*.004, an[1]+.175, .092)]
        crest = [q for q in (boot.hit([A(x,y,.175)], [A(0,0,-1)])[0] for x, y, z in spline(ribbon_y, 4)) if q[2] < .16]
        F.tube([q+A(0,0,.002) for q in crest], [.003,.0055,.003], GOLD, 'foot'+S, METAL, n=5)
        # ---- greave: a ridged shin plate with a sun-stamped knee cop
        g = []
        for i in range(12):
            u = i/11; t = mix(.07, .80, u); c = at(t); r = np.interp(u, [0,.15,.55,1], [.0830,.0860,.0700,.0585]); half = np.interp(u, [0,.12,.85,1], [.85,1.35,1.20,.85])
            g.append([c + A(math.sin(q*half)*r*1.02, math.cos(q*half)*r*1.0 + .010*(1-abs(q))**2, (.050*(1-abs(q))**1.6 if i == 0 else 0) - (.030*(1-abs(q))**1.5 if i == 11 else 0)) for q in np.linspace(-1,1,15)])
        G = np.array(g); F.sheet(G, lambda V, k=kn: mix(rgb(BRONZE), rgb(GOLD), np.clip(.15+10*(V[:,1]-k[1]-.005), 0, 1)[:,None]), 'shin'+S, METAL)
        F.tube(np.concatenate([G[0], G[1:-1,-1], G[-1][::-1], G[1:-1,0][::-1]]), .0050, SUN, 'shin'+S, METAL, closed=True, n=5); F.tube([G[i][7] for i in range(1,11)], [.002,.0060,.003], SUN, 'shin'+S, METAL, n=5)
        for side in (3, 11): F.tube([G[i][side]+A(0,.001,0) for i in range(2,10)], [.0012,.0030,.0012], SUN, 'shin'+S, METAL, n=4)
        cop = kn + A(0,.090,.012); F.gem(cop, (.040,.044,.016), GOLD, 'shin'+S, mat=METAL, n=12, facing=(0,1,.12)); F.tube(circle_v(cop+A(0,.008,0), .0375, (0,1,.12), 22), .0042, SUN, 'shin'+S, METAL, closed=True, n=5); F.gem(cop+A(0,.015,0), (.0165,.0165,.010), TURQ, 'shin'+S, facing=(0,1,.12), mat=(.35,.10), n=8)
        for t, r in ((.30,.0700),(.62,.0575)):
            F.kind = 'leather'; F.tube([at(t) + A(math.sin(tau*j/20)*r, math.cos(tau*j/20)*r*1.0, 0) for j in range(20)], .0075, STRAP, 'shin'+S, SATIN, closed=True, n=6)
        F.kind = 'cloth'; F.tube([at(.085) + A(math.sin(tau*j/24)*.078, math.cos(tau*j/24)*.078, .004*math.sin(j)) for j in range(24)], .0135, RED, 'shin'+S, MATTE, closed=True, n=7); F.kind = 'plain'

def circle_v(c, r, normal, n=20):
    f = unit(normal); a = unit(np.cross(f, A(.1,.2,1))); b = np.cross(f, a)
    return [np.asarray(c, float) + r*(math.cos(tau*j/n)*a + math.sin(tau*j/n)*b) for j in range(n)]

def hand(F, S, s, wr, fd, fist, size=1.0, color=SKIN, claw=None, h=.0085):
    """Mitten palm with separate fingers. The right hand closes around +Y."""
    side = A(0,1,0); inn = unit(np.cross(fd, side))*(1 if s < 0 else -1); k = size
    inn = inn if inn @ A(-s,0,-1) > 0 else -inn
    c = wr + fd*.045*k; Hd = Clay().add(limb((*wr,.033*k),(*c,.042*k)))
    Hd.both(lambda q: cone(c + side*q*.018*k, c + side*q*.024*k + fd*.035*k, .03*k, .026*k), .03)
    Hd.add(ball(c + side*.020*k + inn*.016*k - fd*.008*k, .022*k), .016*k).add(ball(c - side*.022*k + inn*.014*k, .020*k), .016*k)   # heel and base of the thumb
    tips = []
    for i in range(4):
        b = c + side*(.036-.024*i)*k + fd*(.05+.004*(i in (1,2)))*k; Hd.add(ball(b - inn*.005*k, .0158*k), .006*k)
        if fist: pts = [b, b+fd*.032*k+inn*.012*k, b+fd*.024*k+inn*.048*k, b-fd*.012*k+inn*.052*k]
        else: L = [.9,1.05,1,.8][i]; pts = [b, b+(fd*.04+inn*.006)*k*L, b+(fd*.068+inn*.024)*k*L, b+(fd*.088+inn*.046)*k*L]
        Hd.add(limb(*[(*p, r*k) for p, r in zip(pts, (.0165,.0160,.0150,.0125))]), .008); tips.append((pts[-1], unit(pts[-1]-pts[-2])))
    t0 = c + side*.03*k; tp = [t0, t0+side*.026*k+fd*.02*k+inn*.016*k, t0+side*(.012 if fist else .036)*k+fd*.044*k+inn*(.05 if fist else .026)*k]
    Hd.add(limb(*[(*p, r*k) for p, r in zip(tp, (.02,.018,.014))]), .012); tips.append((tp[-1], unit(tp[-1]-tp[-2])))
    F.clay(Hd, color, 'hand'+S, h=h*k, ratio=.5)
    if claw is not None:
        for p, d in tips: F.lock([p-d*.004*k, p+d*.03*k+inn*.004*k, p+d*.055*k+inn*.022*k], .0135*k, claw, 'hand'+S, face=side, flat=.8, n=5, seg=4)

def sword(F, J):
    """A talwar: disc pommel, knuckle bow, flared quillons and a fullered, curved blade."""
    J = {k: np.asarray(v, float) for k, v in J.items()}
    wr, fd = J['wrist'], unit(J['wrist']-J['elbow']); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn
    o = wr + fd*.075 + inn*.026; up = -inn; side = fd; b = 'handR'   # the edge sweeps along `side`
    at = lambda y, s=0, u=0: o + A(0,1,0)*y + side*s + up*u
    ring = lambda y, r, q=1, m=20: [at(y, r*math.cos(tau*j/m), r*q*math.sin(tau*j/m)) for j in range(m)]
    F.kind = 'leather'; F.tube([at(-.115), at(-.05), at(.02), at(.085)], [.0170,.0215,.0205,.0175], STRAP, b, SATIN, n=10, seg=3)
    F.kind = 'plain'
    for y in np.linspace(-.095,.065,9): F.tube(ring(y, .0212, 1, 10), .0024, GOLD, b, closed=True, n=4)
    F.sheet([ring(-.112,.014),ring(-.118,.020),ring(-.126,.044),ring(-.133,.046),ring(-.140,.036),ring(-.146,.014),ring(-.146,.001)], GOLD, b, METAL, wrap=True)
    F.tube(ring(-.1295,.0465), .0042, SUN, b, closed=True, n=5); F.clay(Clay().add(ball(at(-.155), (.013,.013,.013))).add(ball(at(-.172), .0065), .008), SUN, b, METAL, h=.0055, ratio=.6)
    F.tube([at(-.128,.036),at(-.120,.066),at(-.05,.084),at(.045,.074),at(.092,.030)], [.0045,.0072,.0080,.0075,.0055], GOLD, b, METAL, n=7, seg=6)
    for s in (-1, 1): F.lock([at(.088,0),at(.094,s*.040),at(.108,s*.082),at(.140,s*.104)], .0165, GOLD, b, METAL, face=up, flat=.8, n=8, seg=5, taper=lambda u: np.interp(u,[0,.5,.85,1],[1,.8,.95,.25]))
    F.clay(Clay().add(ball(at(.098), (.030,.026,.030))).add(block(at(.142), (.030,.034,.010), .006, np.stack([side, A(0,1,0), up], 1)), .012), SUN, b, METAL, h=.0075, ratio=.5)
    for u in (-1, 1): F.gem(at(.100,0,u*.026), (.0135,.0175,.010), RUBY, b, facing=up*u, mat=(.35,.15), n=8)
    # ---- blade: the back, a hollow fuller and a bright ground edge in separate strips
    n = 34; rows = []
    for i in range(n):
        u = i/(n-1); y = .135 + 1.215*u; curve = -.026*math.sin(pi*u) + .122*u**2.3
        w = np.interp(u, [0,.04,.45,.72,.84,.94,1], [.0365,.0385,.0410,.0500,.0480,.0260,.0010]); t = .0105*(1-u*.62); f = .45 + .55*smooth(.70,.86,u)
        c = lambda s, th: at(y, curve + s*w, th)
        rows.append([c(1,0), c(.46,t*.86), c(.30,t), c(-.20,t*f), c(-.55,t*f), c(-.72,t), c(-1,t*.55), c(-1,-t*.55), c(-.72,-t), c(-.55,-t*f), c(-.20,-t*f), c(.30,-t), c(.46,-t*.86)])
    rows = np.array(rows)
    for cols, col, mat in (((0,1),0xf4f9fb,(1,.20)),((1,2),0xc9d8de,(1,0)),((2,3),0x9fb4bf,(1,0)),((3,4),0x6f8894,(1,0)),((4,5),0x9fb4bf,(1,0)),((5,6),0xb6c7cf,(1,0)),((6,7),0x8fa3ad,(1,0)),((7,8),0xb6c7cf,(1,0)),((8,9),0x9fb4bf,(1,0)),((9,10),0x6f8894,(1,0)),((10,11),0x9fb4bf,(1,0)),((11,12),0xc9d8de,(1,0)),((12,0),0xf4f9fb,(1,.20))):
        F.sheet(rows[:, cols], col, b, mat)
    # A line of inlaid light runs down the fuller. It marks the sword at a distance.
    for a, c, u in ((3,4,1),(9,10,-1)):
        mid = (rows[:, a] + rows[:, c])/2 + up*u*.0012; F.tube(mid[2:24], [.0012,.0030,.0024,.0008], 0x8fe6f2, b, GLOW, n=4)
SWORD_BASE, SWORD_TIP = .16, 1.35
