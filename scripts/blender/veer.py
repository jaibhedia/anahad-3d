"""Veer, sculpted to match public/veer.png: swept black hair with a gold topknot cuff,
ruby headband, red scarf, turquoise tunic, gold pauldrons and a curved talwar."""
import numpy as np, math
from sculpt import *
from rig import Rig

SKIN, BLUSH = 0xdb8d52, 0xee8450
HAIR, SHEEN = 0x221826, 0x5d4a6e
GOLD, SUN, BRONZE = 0xf0a624, 0xffd766, 0xa8621c
TEAL, DEEP, AQUA = 0x078ba0, 0x05566e, 0x35c6c4
RED, WINE = 0xe02a2c, 0x9c1428
CREAM, SAND = 0xf6dfae, 0xdba95e
LEATHER, DARK = 0x6a3426, 0x3a1c1c

J = dict(hips=(0,0,1.0), spine=(0,0,1.13), chest=(0,0,1.32), neck=(0,-.01,1.63), head=(0,.0,1.73), top=(0,0,2.25),
    shoulder=(.235,-.01,1.545), elbow=(.475,-.035,1.31), wrist=(.70,-.005,1.09), knuckle=(.79,0,1.0),
    hip=(.115,0,.95), knee=(.135,.025,.53), ankle=(.145,-.02,.12), toe=(.15,.17,.05))
extras = []
for n, x, y, dx in (('scarfA', -.10, -.17, -.05), ('scarfB', .07, -.18, .03)):
    p = 'chest'
    for i in range(5):
        extras.append((f'{n}{i}', p, (x+dx*i, y-.05*i, 1.60-.17*i), (x+dx*(i+1), y-.05*(i+1), 1.60-.17*(i+1)))); p = f'{n}{i}'
p = 'head'
for i in range(3):
    extras.append((f'pony{i}', p, (0, -.13-.075*i, 2.27+.035*i-.045*i*i), (0, -.13-.075*(i+1), 2.27+.035*(i+1)-.045*(i+1)**2))); p = f'pony{i}'

def grip(J, size=1.0):
    """Where a weapon passes through the right fist. Returns a point along the shaft."""
    wr, fd = A(*J['wrist']), unit(A(*J['wrist'])-A(*J['elbow'])); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn
    o = wr + fd*.075*size + inn*.026*size
    return lambda y: o + A(0,y,0)
def marker(name, parent, p): return (name, parent, tuple(p), tuple(np.asarray(p, float)+A(0,.05,0)))
extras += [marker('bladeA','handR',grip(J)(.18)), marker('bladeB','handR',grip(J)(1.35)+A(-.0,0,-.07)), marker('palm','handL',(-.80,.03,.99))]

def head_clay():
    c = Clay().add(ball((0,-.02,2.005), (.228,.24,.232)))
    c.add(ball((0,.045,1.90), (.186,.178,.165)), .10).add(ball((0,.095,1.80), (.095,.095,.07)), .10)
    c.both(lambda s: ball((s*.105,.115,1.862), (.07,.07,.06)), .06)
    c.add(ball((0,.232,1.872), (.024,.03,.022)), .035).add(cone((0,.205,1.945), (0,.236,1.88), .012, .016), .04)
    c.both(lambda s: ball((s*.088,.262,1.935), (.062,.05,.045)), .05, cut=True)
    return c

def expressions(ob, fig):
    """Project the painted features back onto the head at each new expression."""
    clay = head_clay()
    ob.shape_key_add(name='Basis')
    blink, resolve, speak = (ob.shape_key_add(name=k, from_mix=False) for k in ('Blink', 'Resolve', 'Speak'))
    for key in (blink, resolve, speak): key.value = 0
    offset = 0
    for part in fig.parts:
        pts = part['V']
        start, offset = offset, offset + len(pts)
        feature = part.get('face')
        if not feature: continue
        def surface(v):
            direction = np.zeros_like(v); direction[:,1] = -1
            origins = v.copy(); origins[:,1] = .6
            return clay.hit(origins, direction)[:,1]
        depth = pts[:,1] - surface(pts)
        def pose(key, z):
            v = pts.copy(); v[:,2] = z; v[:,1] = surface(v) + depth
            for i, q in enumerate(v): key.data[start+i].co = q
        x, _, z = pts.T
        if feature in ('lash', 'eye'):
            # Preserve a dark arc of lashes over the closed lids.
            line = 1.913 + 2.5*(np.abs(x)-.088)**2
            pose(blink, line + (z-1.926)*(.13 if feature=='lash' else .012))
        elif feature=='brow':
            pose(resolve, z + .15*(np.abs(x)-.12))
        elif feature=='mouth':
            pose(resolve, 1.804 + (z-1.808)*.38 - 2.8*x*x)
            pose(speak, z - .012 + (z-1.804)*.48)

def build():
    rig = Rig('Veer', J, extras)
    F = Figure('Veer'); hd = 'head'
    gradient = lambda lo, hi, z0, z1: (lambda V: mix(rgb(lo), rgb(hi), smooth(z0, z1, V[:, 2])[:, None]))

    # ---- head
    H = head_clay()
    def skin(V):
        c = np.repeat(rgb(SKIN)[None], len(V), 0)
        for s in (-1, 1):
            k = np.exp(-np.sum(((V - A(s*.12,.19,1.868))/A(.05,.09,.036))**2, 1))[:, None]; c = mix(c, rgb(BLUSH), k*.75)
        k = np.exp(-np.sum(((V - A(0,.25,1.872))/A(.03,.05,.025))**2, 1))[:, None]; c = mix(c, rgb(BLUSH), k*.5)
        return c * (.8 + .2*smooth(1.72, 1.87, V[:, 2])[:, None])
    F.clay(H, skin, hd, h=.0145, ratio=.6)
    neck = Clay().add(cone((0,-.015,1.55), (0,-.005,1.80), .088, .078))
    F.clay(neck, 0xb06633, ('chest','neck','head'), h=.018)
    for s in (-1, 1):
        ear = Clay().add(ball((s*.222,-.0,1.905), (.026,.05,.066), euler(0, s*-18, s*8)))
        ear.cut(ball((s*.248,.012,1.908), (.018,.028,.04)), .012)
        F.clay(ear, SKIN, hd, h=.009, ratio=.6)
        F.tube(circle_v((s*.238,.0,1.812), .031, (s*.9,.45,0)), .0075, GOLD, hd, closed=True)
        F.gem((s*.236,.002,1.812), (.026,.026,.012), SUN, hd, facing=(s*.9,.45,0), mat=METAL, n=8)
        # Eyes: lash, white, iris, pupil and two catchlights as crisp stamped shapes.
        first = len(F.parts)
        e = lambda pts: [(s*x, z) for x, z in pts]
        outer = [(.030,1.915),(.036,1.944),(.062,1.966),(.098,1.968),(.134,1.952),(.152,1.931),(.135,1.905),(.104,1.888),(.068,1.888),(.042,1.898)]
        F.decal(H, e(outer), DARK, hd, .0035)
        F.decal(H, e([(.039,1.916),(.045,1.936),(.066,1.952),(.098,1.954),(.126,1.94),(.135,1.924),(.122,1.905),(.1,1.896),(.07,1.896),(.048,1.904)]), 0xfff6ea, hd, .0055, mat=(.35,.25))
        ring = lambda x, z, a, b, n=16: [(x+a*math.cos(tau*i/n), z+b*math.sin(tau*i/n)) for i in range(n)]
        F.decal(H, e(ring(.083,1.925,.031,.032)), 0x4a1f12, hd, .0075); F.decal(H, e(ring(.083,1.919,.024,.022)), 0x8f4a1f, hd, .009)
        F.decal(H, e(ring(.083,1.926,.015,.017)), 0x120a10, hd, .0105)
        F.decal(H, [(x+s*0, z) for x, z in ring(s*.083-.011,1.938,.0085,.0095,10)], 0xffffff, hd, .0125, mat=GLOW)
        F.decal(H, [(x, z) for x, z in ring(s*.083+.012,1.913,.0045,.005,8)], 0xffffff, hd, .0125, mat=GLOW)
        for i, p in enumerate(F.parts[first:]): p['face'] = 'lash' if not i else 'eye'
        F.decal(H, e([(.026,1.985),(.03,2.004),(.07,2.012),(.115,2.015),(.158,1.988),(.112,1.994),(.07,1.989)]), HAIR, hd, .008)
        F.decal(H, e([(.05,1.976),(.1,1.982),(.14,1.966),(.1,1.977)]), 0x9a5329, hd, .003)
        for p in F.parts[-2:]: p['face'] = 'brow'
    F.decal(H, [(-.062,1.822),(-.03,1.812),(.01,1.810),(.05,1.817),(.078,1.833),(.05,1.796),(.012,1.784),(-.03,1.790)], 0x6a1a1c, hd, .003)
    F.decal(H, [(-.05,1.8175),(-.02,1.8105),(.012,1.809),(.045,1.8145),(.066,1.825),(.044,1.803),(.01,1.798),(-.026,1.802)], 0xfffaf0, hd, .005)
    F.decal(H, [(-.02,1.775),(.012,1.772),(.034,1.777),(.012,1.7755)], 0xa3572c, hd, .003)
    for p in F.parts[-3:-1]: p['face'] = 'mouth'
    F.decal(H, [(0,2.036),(.0085,2.005),(.006,1.985),(0,1.98),(-.006,1.985),(-.0085,2.005)], 0xf03a14, hd, .004)

    # ---- headband follows the skull
    n = 44; a = np.arange(n)*tau/n; rows = []
    D = np.stack([np.sin(a), np.cos(a), 0*a], 1); z = 2.052 + .022*np.cos(a)
    for dz, out in ((-.024,.006),(-.018,.018),(.018,.018),(.024,.006)):
        O = np.stack([0*a, 0*a-.02, z+dz], 1); rows.append(H.hit(O + D*.5, -D) + D*out)
    F.sheet(rows, GOLD, hd, METAL, wrap=True)
    for dz in (-.02, .02):
        O = np.stack([0*a, 0*a-.02, z+dz], 1); F.tube(H.hit(O + D*.5, -D) + D*.019, .0065, SUN, hd, closed=True, n=5)
    F.gem((0,.232,2.078), (.041,.062,.014), SUN, hd, facing=(0,1,.12), mat=METAL, n=4)
    F.gem((0,.243,2.079), (.029,.046,.02), 0xe3152f, hd, facing=(0,1,.12), mat=(.35,.25), n=4)

    # ---- hair: a scalp cap under layers of swept locks
    cap = Clay().add(ball((0,-.035,2.03), (.248,.262,.243)))
    cap.cut(block((0,.25,1.86), (.3,.235,.215), .05), .05)
    cap.cut(block((0,0,1.70), (.4,.4,.13), .02), .04)
    F.clay(cap, HAIR, hd, SATIN, h=.018, ratio=.5)
    rnd = np.random.default_rng(12); ctr = A(0,-.03,2.02)
    def scalp(az, el, r=.262):
        """az 0 is the back, positive to the right. el 90 is the crown."""
        a, e = np.radians([az, el]); return ctr + r*A(math.sin(a)*math.cos(e), -math.cos(a)*math.cos(e), math.sin(e))
    def strand(az, el, drop, flick, w, side=0, hue=0, root=.236):
        P = []
        for t in (0, .22, .45, .68, .85, 1):
            r = mix(root, .285, min(1, t*3)) + .018*math.sin(pi*t) + flick*t**3
            P.append(scalp(az+side*t*t, el-drop*t, r) + A(0,0,flick*.55*t**4))
        c = mix(rgb(HAIR), rgb(SHEEN), hue)
        F.lock(P, w, c, hd, face=lambda p: (p-ctr)*A(1,1,.8), flat=.34, n=6, seg=3, tip=0x161019 if hue < .3 else 0x42335a,
            taper=lambda u: np.interp(u, [0,.18,.42,.70,1], [.55,.95,1,.68,.01]))
    for row, (el, drop, count, spread, w, fl) in enumerate([(-4,46,7,150,.082,.085),(14,50,8,196,.086,.13),(34,64,9,232,.092,.15),(56,70,9,250,.092,.12),(76,62,8,250,.090,.07)]):
        for i in range(count):
            az = (i/(count-1)-.5)*spread + rnd.uniform(-6,6)
            strand(az, el+rnd.uniform(-4,4), drop+rnd.uniform(-12,8), fl*rnd.uniform(.55,1.5), w*rnd.uniform(.85,1.15), side=rnd.uniform(-10,10)+(az/abs(az) if az else 1)*14, hue=[.05,.32,.12,.0,.22][(i*2+row)%5])
    # fringe sweeps up from a side parting then falls over the band
    for x0, x1, x2, z2, w, hue in [(-.03,-.13,-.235,1.985,.056,.1),(-.05,-.10,-.165,2.035,.055,.3),(.0,-.045,-.095,2.02,.046,.05),(.02,.09,.13,2.045,.05,.25),(.03,.14,.215,2.00,.058,.05),(.05,.19,.262,1.95,.058,.2),(-.06,-.2,-.268,1.93,.058,.0)]:
        y = lambda x: math.sqrt(max(.004, .275**2 - x*x)) - .03
        F.lock([(x0*.6,.02,2.285),(mix(x0,x1,.55),y(x1)*.72,2.262),(x1,y(x1)+.02,2.165),(mix(x1,x2,.7),y(x2)+.032,2.085),(x2+.012*np.sign(x2),y(x2)+.045,z2)],
            w*1.12, mix(rgb(HAIR), rgb(SHEEN), hue), hd, face=lambda p: p-ctr, flat=.3, tip=0x161019, n=6, seg=4)
    for s in (-1, 1):  # sideburns
        F.lock([(s*.21,.06,2.12),(s*.247,.085,2.0),(s*.236,.1,1.9),(s*.222,.125,1.81)], .034, HAIR, hd, face=A(s,.2,0), flat=.3)
    # sweep back into the knot
    for i in range(9):
        az = (i-4)*36; p = scalp(az+180, 38 if abs(i-4) < 2 else 52, .262); q = A(0,-.12,2.262)
        F.lock([p, mix(p, q, .45)+unit(mix(p,q,.5)-ctr)*.05, q+A(.03*math.sin(math.radians(az)),0,.01)], .06, mix(rgb(HAIR), rgb(SHEEN), [.3,.05,.18][i%3]), hd, face=lambda p: p-ctr, flat=.32,
            taper=lambda u: np.interp(u,[0,.4,1],[.5,1,.6]))
    ax = unit(A(0,-.42,1)); base = A(0,-.12,2.255)
    R = np.stack([A(1,0,0), np.cross(ax, A(1,0,0)), ax], 1)
    loop = lambda h, r: [base + R @ A(r*math.cos(tau*i/20), r*math.sin(tau*i/20), h) for i in range(20)]
    F.sheet([loop(.0,.055),loop(.0,.073),loop(.012,.076),loop(.055,.066),loop(.088,.074),loop(.092,.055)], GOLD, hd, METAL, wrap=True)
    for h, r in ((.008,.076),(.084,.075)): F.tube(loop(h, r), .009, SUN, hd, closed=True, n=5)
    F.gem(base + R @ A(0,-.069,.046)*1 , (.022,.026,.012), 0xe3152f, hd, facing=R @ A(0,-1,0))
    pony = ('head','pony0','pony1','pony2')
    for i in range(13):
        a = i*2.4; r = .02+.028*(i%3)/2; k = i/14
        s = base + R @ A(r*math.cos(a), r*math.sin(a), .07); d = A(math.cos(a)*.13, -.12-.09*k, .13-.12*k + .03*math.sin(a))
        m = s + d*.62 + A(0,0,.055); e = s + d*1.5 + A(0,-.06,-.035-.05*k); t = e + A(math.cos(a)*.075, -.05, .02-.07*k)
        F.lock([s, m, e, t], .058, mix(rgb(HAIR), rgb(SHEEN), [.05,.3,.12,.0][i%4]), pony, face=lambda p: p-(base+A(0,-.12,-.05)), flat=.34, tip=0x161019, n=6, seg=5)

    # ---- torso
    torso = Clay().add(ball((0,-.005,1.43), (.212,.142,.20))).add(ball((0,0,1.18), (.158,.118,.17)), .12).add(ball((0,.0,1.03), (.178,.13,.10)), .08)
    torso.both(lambda s: ball((s*.185,-.01,1.545), (.085,.082,.075)), .08)
    trunk = ('hips','spine','chest')
    def tunic(V):
        c = mix(rgb(DEEP), rgb(TEAL), smooth(1.05, 1.5, V[:, 2])[:, None])
        panel = smooth(.074, .066, np.abs(V[:, 0]))[:, None]*(V[:, 1] > 0)[:, None]; return mix(c, rgb(0x0a6f86), panel)
    F.clay(torso, tunic, trunk, h=.022, ratio=.6)
    def trace(pts, frm):
        P = spline(pts, 7); d = unit(frm); return torso.hit(P*A(1,0,1) + d*.6, np.broadcast_to(-d, P.shape)) + d*.006
    for s in (-1, 1):
        F.tube(trace([(s*.07,0,1.06),(s*.074,0,1.3),(s*.105,0,1.50),(s*.13,0,1.60)], (0,1,0)), .0095, GOLD, trunk)
        F.tube(trace([(s*.05,0,1.06),(s*.115,0,1.28),(s*.165,0,1.52)], (0,-1,0)), .0095, GOLD, trunk)
    for z in (1.18, 1.27, 1.36, 1.45): F.gem(trace([(0,0,z),(0,0,z+.001)], (0,1,0))[0], (.016,.016,.01), SUN, trunk, mat=METAL, n=8)
    back = trace([(0,0,1.40),(0,0,1.401)], (0,-1,0))[0]  # sun crest between the shoulder blades
    F.tube(circle_v(back, .058, (0,-1,0)), .008, SUN, 'chest', closed=True); F.gem(back, (.032,.032,.014), GOLD, 'chest', facing=(0,-1,0), mat=METAL, n=8)
    for i in range(12):
        a = i*tau/12; F.gem(back + A(math.sin(a)*.082,0,math.cos(a)*.082), (.0085,.0085,.006) if i%2 else (.0125,.0125,.008), SUN, 'chest', facing=(0,-1,0), mat=METAL, n=4)

    # ---- skirt of the tunic, split front and sides, gilt hem
    legs = ('hips','thighL','thighR'); cols = 60; rows = 7
    def skirt(z0, z1, r0, r1, wob):
        g = []
        for i in range(rows):
            u = i/(rows-1); row = []
            for j in range(cols):
                a = tau*j/cols; fold = wob*u*math.cos(a*8)
                # Rises into slits over the thighs and falls to points front and back.
                drop = .30*abs(math.cos(a))**1.6 + .02*math.cos(a*8)
                r = mix(r0, r1, u**.8) + fold
                row.append(A(math.sin(a)*r*1.10, math.cos(a)*r*.90, z0 - (z0-z1)*u*(.44+drop/.32*.56)))
            g.append(row)
        return np.array(g)
    S = skirt(1.055, .70, .178, .262, .009)
    F.sheet(S, lambda V: mix(rgb(DEEP), rgb(TEAL), smooth(.68, 1.0, V[:, 2])[:, None]), legs, wrap=True, power=3)
    F.tube(S[-1], .0125, GOLD, legs, closed=True, n=5); F.parts[-1]['power'] = 3
    F.tube((S[-1]*.8+S[-2]*.2)*A(1.015,1.015,1)+A(0,0,.014), .006, AQUA, legs, closed=True, n=4); F.parts[-1]['power'] = 3
    # ---- sash and belt
    waist = lambda z, r: [A(math.sin(tau*j/32)*r*1.05, math.cos(tau*j/32)*r*.80, z) for j in range(32)]
    F.sheet([waist(1.13,.170),waist(1.125,.187),waist(1.085,.194),waist(1.045,.194),waist(1.02,.180)], lambda V: mix(rgb(WINE), rgb(RED), smooth(1.03,1.12,V[:,2])[:,None]), ('hips','spine'), wrap=True)
    F.sheet([waist(1.098,.190),waist(1.096,.203),waist(1.052,.203),waist(1.05,.190)], LEATHER, ('hips','spine'), SATIN, wrap=True)
    for z in (1.099, 1.049): F.tube(waist(z, .2025), .007, GOLD, ('hips','spine'), closed=True, n=5)
    F.gem((0,.158,1.074), (.056,.056,.018), GOLD, 'hips', mat=METAL, n=12); F.gem((0,.171,1.074), (.032,.036,.018), 0xe3152f, 'hips', mat=(.35,.2), n=6)
    # Segmented belt. Keep the leather visible between the enamel plaques.
    for j in range(2, 31, 2):
        a = tau*j/32
        outward = unit(A(math.sin(a)/1.05, math.cos(a)/.80, 0))
        centre = waist(1.074, .204)[j]
        F.gem(centre, (.023,.021,.007), GOLD, 'hips', facing=outward, mat=METAL, n=4)
        F.gem(centre+outward*.006, (.012,.011,.005), TEAL, 'hips', facing=outward, mat=SATIN, n=4)
    for s, l in ((-1,.42),(-.45,.34)):  # knotted sash ends on the left hip
        x = -.17+.03*s; P = spline([(x,.09,1.06),(x-.05,.13,.94),(x-.055+.02*s,.145,.80),(x-.03,.15,1.06-l)], 5)
        g = [[p + A(-.6,.8,0)*0 + A(.8,.6,0)*w*(.018+.026*i/len(P)) for w in (-1,-.4,.4,1)] for i, p in enumerate(P)]
        F.sheet(g, lambda V: mix(rgb(WINE), rgb(RED), smooth(.7,1.05,V[:,2])[:,None]), ('hips','thighL'), power=3)
    F.clay(Clay().add(ball((-.185,.09,1.075), (.038,.036,.036))), RED, 'hips', h=.014, ratio=.5)

    # ---- scarf: overlapping rolls round the neck and two long tails
    for k, (z, r, th, c, ph) in enumerate([(1.575,.150,.052,WINE,0),(1.612,.146,.050,RED,1.7),(1.652,.126,.043,0xf03c34,3.4)]):
        P = [A(math.sin(tau*j/22)*r*1.12, math.cos(tau*j/22)*r*.98-.012, z + .022*math.sin(tau*j/22+ph) - .034*max(0,math.cos(tau*j/22))) for j in range(22)]
        F.tube(P, th, c, ('chest','neck'), MATTE, n=8, closed=True)
        F.tube([p*A(1.02,1.02,1)+A(0,0,th*.72) for p in P], th*.35, mix(rgb(c), rgb(0xff6a50), .35), ('chest','neck'), MATTE, n=5, closed=True)
    F.clay(Clay().add(ball((-.02,-.165,1.60), (.05,.035,.045))), RED, 'chest', h=.015, ratio=.5)
    for name, x, y, dx, w, c, c2 in (('scarfA',-.10,-.17,-.05,.082,RED,0xff5a3c),('scarfB',.07,-.18,.03,.07,WINE,RED)):
        g = []; m = 16
        for i in range(m):
            u = i/(m-1)*5; W = w*(.42+.62*min(1,u/2.2)); wave = .012*math.sin(u*2.1)
            tip = max(0, u-4.35)/.65
            g.append([A(x+dx*u+q*W, y-.05*u + .012*math.cos(q*3+u) + wave, 1.60-.17*u + tip*.11*(1-abs(q))*-1 + tip*.07) for q in (-1,-.5,0,.5,1)])
        F.sheet(g, lambda V, c=c, c2=c2: mix(rgb(c), rgb(c2), smooth(1.55,.85,V[:,2])[:,None]), tuple(f'{name}{i}' for i in range(5)), power=4)
        F.tube([row[0] for row in g], .006, GOLD, tuple(f'{name}{i}' for i in range(5)), n=4); F.tube([row[-1] for row in g], .006, GOLD, tuple(f'{name}{i}' for i in range(5)), n=4)
        # Follow the actual folds and skin the chevrons to the same two tail joints.
        for k in (11,13):
            braid = [g[k + (j == 2)][j]+A(0,-.005,0) for j in range(5)]
            F.tube(braid,.005,SUN,(f'{name}3',f'{name}4'),n=4)
        for j in (1,2,3):
            F.gem(g[14][j]+A(0,-.006,0), (.012,.020,.006), SUN, f'{name}4', facing=(0,-1,0), mat=METAL, n=4)

    # ---- arms
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda v: A(v[0]*s, v[1], v[2]); sh, el, wr, kn = [m(J[k]) for k in ('shoulder','elbow','wrist','knuckle')]
        bones = ('chest','arm'+S,'fore'+S); ud, fd = unit(el-sh), unit(wr-el)
        sleeve = Clay().add(limb((*sh,.079),(*(sh+ud*.16),.082),(*(sh+ud*.20),.072)))
        F.clay(sleeve, gradient(DEEP, TEAL, 1.36, 1.55), ('chest','arm'+S), h=.017, ratio=.55)
        arm = Clay().add(limb((*(sh+ud*.1),.055),(*(sh+ud*.2),.058),(*el,.046),(*(el+fd*.09),.054),(*wr,.038)))
        F.clay(arm, SKIN, ('arm'+S,'fore'+S,'hand'+S), h=.015, ratio=.55)
        ring = lambda c, d, r, k=16: [c + r*(math.cos(tau*j/k)*unit(np.cross(d, A(0,1,0))) + math.sin(tau*j/k)*np.cross(d, unit(np.cross(d, A(0,1,0))))) for j in range(k)]
        F.tube(ring(sh+ud*.205, ud, .072), .0105, GOLD, 'arm'+S, closed=True, n=5)
        # pauldron: a domed plate, raised rim, boss
        for k, (off, r, col) in enumerate([(.075,.098,BRONZE),(.005,.116,GOLD)]):
            c = sh + ud*off + A(s*.012, 0, .012)
            dome = Clay().add(ball(c, (r*.98, r, r*.90))); up = unit(A(s*.72, 0, .70))
            dome.keep(lambda p, c=c, up=up: -((p-c) @ up) + .012, .012); dome.cut(ball(c-up*.022, (r*.80, r*.82, r*.72)), .006)
            F.clay(dome, col, ('chest','arm'+S), METAL, h=.013, ratio=.5, power=3)
            e1 = A(0,1,0); e2 = np.cross(up, e1)
            F.tube([c + up*.012 + (math.cos(tau*j/22)*e1*r + math.sin(tau*j/22)*e2*r*.965) for j in range(22)], .0095, SUN, ('chest','arm'+S), closed=True, n=5); F.parts[-1]['power'] = 3
        up = unit(A(s*.72,0,.70)); c = sh + ud*.005 + A(s*.012,0,.012)
        # Sunray inlay around the tall cabochon on each shoulder.
        for j in range(8):
            a = tau*j/8
            radial = math.cos(a)*e1 + math.sin(a)*e2
            normal = unit(up + radial*.72)
            F.gem(c+up*.084+radial*.064, (.017,.017,.009), BRONZE if j%2 else SUN,
                  ('chest','arm'+S), facing=normal, mat=METAL, n=4)
            F.parts[-1]['power'] = 3
        F.gem(c + up*.101, (.046,.046,.014), SUN, ('chest','arm'+S), facing=up, mat=METAL, n=12); F.parts[-1]['power'] = 3
        F.gem(c + up*.112, (.033,.033,.021), 0x18b8c8, ('chest','arm'+S), facing=up, mat=(.35,.2), n=8); F.parts[-1]['power'] = 3
        # bracer
        g = [ring(el+fd*(.115+.17*u), fd, r) for u, r in ((0,.05),(.02,.063),(.5,.058),(.97,.053),(1,.042))]
        F.sheet(g, gradient(DARK, LEATHER, 1.1, 1.25), 'fore'+S, SATIN, wrap=True)
        for u, r in ((.03,.064),(.96,.054)): F.tube(ring(el+fd*(.115+.17*u), fd, r), .0095, GOLD, 'fore'+S, closed=True, n=5)
        F.gem(el+fd*.195 + A(0,-.055,.01), (.022,.04,.014), GOLD, 'fore'+S, facing=(0,-1,.2), mat=METAL, n=4)
        hand(F, S, s, wr, fd, fist=(S == 'R'))

    # ---- legs: loose dhoti trousers gathered into boots
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda v: A(v[0]*s, v[1], v[2]); hp, kn, an, to = [m(J[k]) for k in ('hip','knee','ankle','toe')]
        bones = ('hips','thigh'+S,'shin'+S)
        leg = Clay().add(limb((*hp,.118),(*(mix(hp,kn,.5)),.132),(*(kn+A(0,.0,.0)),.112),(*(mix(kn,an,.18)),.104),(*(mix(kn,an,.34)),.070)))
        for k in range(4): leg.add(limb((*(hp+A(s*.05*math.cos(k*1.7),.09*math.sin(k*1.7),-.05)),.03),(*(kn+A(.055*math.cos(k*1.7),.06*math.sin(k*1.7),.0)),.028),(*(mix(kn,an,.30)+A(.045*math.cos(k*1.7),.045*math.sin(k*1.7),0)),.02)), .05)
        F.clay(leg, lambda V: mix(rgb(SAND), rgb(CREAM), smooth(.36,.7,V[:,2])[:,None]), bones, h=.021, ratio=.5)
        boot = Clay().add(limb((*mix(kn,an,.36),.074),(*mix(kn,an,.62),.066),(*(an+A(0,0,.03)),.056)))
        boot.add(limb((*(an+A(0,-.02,-.055)),.058),(*(an+A(0,.10,-.062)),.055),(*(an+A(s*.004,.185,-.07)),.045)), .06)
        boot.keep(lambda p: .008 - p[:, 2], .01)
        F.clay(boot, lambda V: mix(rgb(DARK), rgb(LEATHER), smooth(.02,.3,V[:,2])[:,None]), ('shin'+S,'foot'+S), SATIN, h=.015, ratio=.6)
        toe = Clay().add(limb((*(an+A(s*.002,.15,-.066)),.054),(*(an+A(s*.004,.192,-.068)),.049))).keep(lambda p: .010 - p[:, 2], .008)
        toe.keep(lambda p, y=an[1]+.14: y - p[:, 1], .006); F.clay(toe, GOLD, 'foot'+S, METAL, h=.012, ratio=.5)
        F.tube([A(an[0]+(x)*1.0, an[1]+y, .012) for x, y in [(.056,-.05),(.06,.05),(.057,.15),(.03,.225),(0,.24),(-.03,.225),(-.057,.15),(-.06,.05),(-.056,-.05),(0,-.082)]], .012, 0x4a2620, 'foot'+S, MATTE, closed=True, n=5)
        d = unit(an-kn); ring = lambda c, r: [c + A(math.sin(tau*j/20)*r, math.cos(tau*j/20)*r, 0) for j in range(20)]
        F.sheet([ring(mix(kn,an,.29),.08),ring(mix(kn,an,.27),.106),ring(mix(kn,an,.36),.102),ring(mix(kn,an,.45),.082),ring(mix(kn,an,.45),.06)], LEATHER, 'shin'+S, SATIN, wrap=True)
        for t, r in ((.275,.106),(.445,.083)): F.tube(ring(mix(kn,an,t), r), .0095, GOLD, 'shin'+S, closed=True, n=5)
        F.gem(mix(kn,an,.36)+A(0,.103,0), (.026,.036,.016), GOLD, 'shin'+S, mat=METAL, n=4); F.gem(mix(kn,an,.36)+A(0,.116,0), (.014,.022,.012), 0x18b8c8, 'shin'+S, mat=(.35,.2), n=4)
        guard = Clay().add(ball(mix(kn,an,.64)+A(0,.012,0), (.066,.072,.12))).keep(lambda p, y=an[1]+.045: y - p[:, 1], .01)
        F.clay(guard, GOLD, 'shin'+S, METAL, h=.014, ratio=.5)
    sword(F, J)
    return rig, F

def circle_v(c, r, normal, n=20):
    f = unit(normal); a = unit(np.cross(f, A(.1,.2,1))); b = np.cross(f, a)
    return [np.asarray(c, float) + r*(math.cos(tau*j/n)*a + math.sin(tau*j/n)*b) for j in range(n)]

def hand(F, S, s, wr, fd, fist, size=1.0, color=SKIN, claw=None, h=.0085):
    """Mitten palm with separate fingers. The right hand closes around +Y."""
    side = A(0,1,0); inn = unit(np.cross(fd, side))*(1 if s < 0 else -1); k = size
    inn = inn if inn @ A(-s,0,-1) > 0 else -inn
    c = wr + fd*.045*k; Hd = Clay().add(limb((*wr,.033*k),(*c,.042*k)))
    Hd.both(lambda q: cone(c + side*q*.018*k, c + side*q*.024*k + fd*.035*k, .03*k, .026*k), .03)
    tips = []
    for i in range(4):
        b = c + side*(.036-.024*i)*k + fd*.05*k
        if fist: pts = [b, b+fd*.032*k+inn*.012*k, b+fd*.024*k+inn*.048*k, b-fd*.012*k+inn*.052*k]
        else: L = [.9,1.05,1,.8][i]; pts = [b, b+(fd*.04+inn*.006)*k*L, b+(fd*.068+inn*.024)*k*L, b+(fd*.088+inn*.046)*k*L]
        Hd.add(limb(*[(*p, r*k) for p, r in zip(pts, (.0165,.0160,.0150,.0125))]), .008); tips.append((pts[-1], unit(pts[-1]-pts[-2])))
    t0 = c + side*.03*k; tp = [t0, t0+side*.026*k+fd*.02*k+inn*.016*k, t0+side*(.012 if fist else .036)*k+fd*.044*k+inn*(.05 if fist else .026)*k]
    Hd.add(limb(*[(*p, r*k) for p, r in zip(tp, (.02,.018,.014))]), .012); tips.append((tp[-1], unit(tp[-1]-tp[-2])))
    F.clay(Hd, color, 'hand'+S, h=h*k, ratio=.5)
    if claw is not None:
        for p, d in tips: F.lock([p-d*.004*k, p+d*.03*k+inn*.004*k, p+d*.055*k+inn*.022*k], .0135*k, claw, 'hand'+S, face=side, flat=.8, n=5, seg=4)

def sword(F, J):
    """A broad talwar. It rests along +Y through the right fist."""
    J = {k: np.asarray(v, float) for k, v in J.items()}
    wr, fd = J['wrist'], unit(J['wrist']-J['elbow']); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn
    o = wr + fd*.075 + inn*.026; up = -inn; side = fd; b = 'handR'   # edge sweeps along `side`
    at = lambda y, s=0, u=0: o + A(0,1,0)*y + side*s + up*u
    F.tube([at(-.15), at(-.05), at(.02), at(.10)], [.019,.022,.021,.02], LEATHER, b, SATIN, n=8, seg=3)
    for y in np.linspace(-.12,.075,7): F.tube([at(y,.0225*math.cos(a),.0225*math.sin(a)) for a in np.linspace(0,tau,9)[:-1]], .004, GOLD, b, closed=True, n=4)
    F.clay(Clay().add(ball(at(-.18), .033)).add(ball(at(-.215), .016), .02), GOLD, b, METAL, h=.011, ratio=.5)
    F.tube([at(-.165,.0),at(-.14,.055),at(-.04,.075),at(.06,.062),at(.105,.02)], [.006,.0085,.009,.0085,.006], GOLD, b, seg=5)
    for s in (-1, 1): F.lock([at(.09,0),at(.105,s*.05),at(.12,s*.10),at(.165,s*.135)], .024, GOLD, b, METAL, face=up, flat=.7, seg=5)
    F.clay(Clay().add(ball(at(.115), .036)), SUN, b, METAL, h=.012, ratio=.5)
    for u in (-1, 1): F.gem(at(.115,0,u*.03), (.02,.026,.014), 0x18d8f0, b, facing=up*u, mat=(.35,.5), n=6)
    # blade: spine, fuller and a bright cutting edge in separate strips
    n = 20; rows = []
    for i in range(n):
        u = i/(n-1); y = .13 + 1.22*u; curve = -.02*math.sin(pi*u) + .115*u**2.4
        w = np.interp(u, [0,.06,.55,.78,.92,1], [.052,.056,.064,.078,.050,.002]); t = .016*(1-u*.72)
        c = lambda s, th: at(y, curve + s*w, th)
        rows.append([c(1,0), c(.52,t*.62), c(-.35,t), c(-.86,t*.85), c(-1,0), c(-.86,-t*.85), c(-.35,-t), c(.52,-t*.62)])
    rows = np.array(rows)
    def strip(cols, col, mat):
        F.sheet(rows[:, cols], col, b, mat)
    strip([0,1],0xf2feff,(.5,.75)); strip([7,0],0xf2feff,(.5,.75)); strip([1,2],0xaee4fa,(.8,.38)); strip([6,7],0xaee4fa,(.8,.38))
    strip([2,3],0x6cc4f0,(.8,.35)); strip([5,6],0x6cc4f0,(.8,.35)); strip([3,4],0x4a94c8,(.8,.2)); strip([4,5],0x4a94c8,(.8,.2))
    for u in (-1, 1):
        for i in range(5):
            y = .24+i*.1; F.gem(at(y, -.02*math.sin(pi*(y-.13)/1.22)-.012, u*.0145), (.011,.030,.004), 0x7ff4ff, b, facing=up*u, mat=GLOW, n=4)
SWORD_BASE, SWORD_TIP = .16, 1.35
