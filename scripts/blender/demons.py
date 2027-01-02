"""Rakshasas from the shadow gates: a clawed imp, a mace bearing brute, a floating
masked sorcerer and the plumed Senapati. Each has its own silhouette."""
import numpy as np, math
from sculpt import *
from rig import Rig
from veer import hand, circle_v, grip, marker
GOLD, SUN, BRONZE, IVORY, HORN = 0xe8a02c, 0xffd35c, 0x9a5a22, 0xfff0cc, 0xd8b98a
EMBER, FIRE = 0xffb020, 0xff5a1e

def ring_on(c, d, r, k=16, flat=1):
    a = unit(np.cross(d, A(0,1,0))); b = np.cross(d, a)
    return [np.asarray(c, float) + r*(math.cos(tau*j/k)*a + flat*math.sin(tau*j/k)*b) for j in range(k)]
def shade(lo, hi, z0, z1, belly=None, at=None, size=None):
    def f(V):
        c = mix(rgb(lo), rgb(hi), smooth(z0, z1, V[:, 2])[:, None])
        if belly is not None: c = mix(c, rgb(belly), np.exp(-np.sum(((V-np.asarray(at))/np.asarray(size))**2, 1))[:, None]*.85)
        return c
    return f
def horn(F, pts, w, bone, n=8, rings=4, col=HORN, tip=IVORY):
    F.lock(pts, w, col, bone, SATIN, flat=1, n=n, seg=6, tip=tip, face=A(0,1,.2), taper=lambda u: (1-u)**.75*.98+.02)
    P = spline(pts, 6)
    for i in range(1, rings+1):
        k = int(i*len(P)*.13); d = unit(P[k+1]-P[k-1]); r = w*((1-k/(len(P)-1))**.75*.98+.02)
        F.tube(ring_on(P[k], d, r*1.03, 10), r*.13, 0x8a6138, bone, SATIN, closed=True, n=4)
def fang(F, p, q, w, bone): F.lock([p, mix(np.asarray(p,float), np.asarray(q,float), .5)+A(0,w*.6,0), q], w, IVORY, bone, SATIN, flat=1, n=6, seg=4, face=A(0,1,0), taper=lambda u: 1-u*.97)
def eyes(F, H, x, z, w, h, bone, tilt=.35, lift=.004, col=EMBER, core=0xfff2a0):
    for s in (-1, 1):
        def almond(k):
            P = [(-1,-.1),(-.6,.42),(0,.62),(.6,.55),(1,.30),(.55,-.35),(0,-.55),(-.6,-.42)]
            return [(s*(x + a*w*k), z + (b*h + a*tilt*w)*k) for a, b in P]
        F.decal(H, almond(1.45), 0x160a1c, bone, lift, step=w*.4); F.decal(H, almond(1), col, bone, lift*2, mat=GLOW, step=w*.4)
        F.decal(H, almond(.55), core, bone, lift*3, mat=GLOW, step=w*.4)
        F.decal(H, [(s*(x+a*w*.13), z+b*h*.5) for a, b in ((-1,0),(0,1),(1,0),(0,-1))], 0x3a0a08, bone, lift*4, step=w)
def paws(F, S, s, wr, fd, size, skin, claw, fist): hand(F, S, s, wr, fd, fist, size, skin, claw)
def cloth(z0, z1, r0, r1, points, rows=6, cols=48, squash=.86, cut=.5, y=0):
    g = []
    for i in range(rows):
        u = i/(rows-1); row = []
        for j in range(cols):
            a = tau*j/cols; zig = abs(((a/tau*points) % 1)*2-1); r = mix(r0, r1, u) + .02*u*math.cos(a*points)*r1*3
            row.append(A(math.sin(a)*r, y+math.cos(a)*r*squash, z0-(z0-z1)*u*(1-cut*u*zig)))
        g.append(row)
    return np.array(g)

def imp():
    J = dict(hips=(0,0,.72), spine=(0,.01,.82), chest=(0,.02,.97), neck=(0,.03,1.16), head=(0,.05,1.24), top=(0,.05,1.72),
        shoulder=(.20,.01,1.12), elbow=(.45,-.03,.92), wrist=(.70,.01,.72), knuckle=(.80,.02,.63), hip=(.11,0,.69), knee=(.16,.05,.40), ankle=(.17,-.04,.12), toe=(.18,.16,.05))
    tail = []; p = 'hips'; pts = [A(0,-.12,.72),A(0,-.28,.62),A(0,-.44,.58),A(0,-.60,.64),A(0,-.70,.78)]
    for i in range(4): tail.append((f'tail{i}', p, pts[i], pts[i+1])); p = f'tail{i}'
    tail += [marker('tip','handR',(.86,.06,.58)), marker('palm','handL',(-.86,.06,.58))]
    R = Rig('Imp', J, tail, .75, armed=False); F = Figure('Imp'); hd = 'head'
    SK, LO, BE = 0x8a45d8, 0x46208a, 0xc08af0
    H = Clay().add(ball((0,.03,1.46), (.25,.225,.20))).add(ball((0,.10,1.35), (.20,.17,.12)), .10)
    H.both(lambda s: ball((s*.15,.15,1.40), (.08,.07,.06)), .07).both(lambda s: cone((s*.05,.245,1.535), (s*.20,.18,1.60), .032, .024), .05)
    H.add(ball((0,.275,1.42), (.035,.045,.035)), .05).cut(ball((0,.27,1.315), (.125,.10,.026)), .03).both(lambda s: ball((s*.105,.27,1.475), (.07,.05,.045)), .05, cut=True)
    F.clay(H, lambda V: shade(LO, SK, 1.2, 1.55, BE, (0,.28,1.36), (.16,.16,.10))(V), hd, h=.0165, ratio=.6)
    F.decal(H, [(-.11,1.322),(0,1.332),(.11,1.322),(.07,1.300),(0,1.296),(-.07,1.300)], 0x2a0a20, hd, .004)
    eyes(F, H, .104, 1.476, .062, .055, hd)
    for s in (-1, 1):
        horn(F, [(s*.13,.05,1.60),(s*.22,.03,1.72),(s*.25,.06,1.86),(s*.19,.13,1.97)], .058, hd)
        F.lock([(s*.21,.03,1.45),(s*.36,-.01,1.52),(s*.52,-.07,1.60)], .085, SK, hd, SATIN, face=A(s*.2,1,0), flat=.25, tip=LO, n=8, taper=lambda u: np.interp(u,[0,.35,1],[.55,1,.02]))
        F.lock([(s*.23,.05,1.45),(s*.35,.025,1.51),(s*.46,-.02,1.57)], .05, 0xe58ad0, hd, MATTE, face=A(s*.2,1,0), flat=.25, n=6, taper=lambda u: np.interp(u,[0,.35,1],[.5,1,.02]))
        F.tube(circle_v((s*.34,-.01,1.43), .042, (.2,1,0)), .009, GOLD, hd, closed=True)
        fang(F, (s*.062,.262,1.318), (s*.066,.285,1.262), .017, hd); fang(F, (s*.095,.232,1.292), (s*.125,.255,1.385), .021, hd)
    for i in range(6): F.lock([(0,.10-.06*i,1.655-.012*i*i*.5),(0,.05-.075*i,1.76-.02*i),(0,-.02-.09*i,1.80-.05*i)], .042, 0xff7a2a, hd, SATIN, face=A(1,0,0), flat=.5, tip=0xffd04a, n=6, seg=4)
    B = Clay().add(ball((0,.02,1.02), (.195,.145,.17))).add(ball((0,.03,.83), (.155,.13,.13)), .10).add(ball((0,0,.71), (.15,.12,.09)), .08).add(cone((0,.02,1.1), (0,.05,1.28), .085, .08), .06)
    F.clay(B, shade(LO, SK, .7, 1.15, BE, (0,.17,.90), (.12,.12,.16)), ('hips','spine','chest','neck'), h=.021, ratio=.6)
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda k: J[k][0]*s if 0 else A(J[k][0]*s, J[k][1], J[k][2]); sh, el, wr, hp, kn, an, to = map(m, ('shoulder','elbow','wrist','hip','knee','ankle','toe')); fd, ud = unit(wr-el), unit(el-sh)
        F.clay(Clay().add(limb((*sh,.072),(*mix(sh,el,.4),.058),(*el,.044),(*mix(el,wr,.35),.056),(*wr,.036))), shade(LO, SK, .7, 1.15), ('chest','arm'+S,'fore'+S,'hand'+S), h=.018, ratio=.5)
        F.lock([el+A(0,-.02,.02),el+A(s*.02,-.09,.05),el+A(s*.03,-.15,.12)], .028, IVORY, 'fore'+S, SATIN, flat=1, n=6, seg=3)
        for u, r in ((.62,.055),(.76,.050)): F.tube(ring_on(mix(el,wr,u), fd, r), .014, GOLD, 'fore'+S, closed=True, n=6)
        paws(F, S, s, wr, fd, 1.18, 0x5a2ca0, IVORY, False)
        F.clay(Clay().add(limb((*hp,.095),(*mix(hp,kn,.5),.085),(*kn,.056),(*mix(kn,an,.4),.056),(*an,.038))).add(limb((*(an+A(0,-.03,-.06)),.045),(*(an+A(0,.08,-.075)),.05)), .05).keep(lambda p: .01-p[:,2], .01), shade(0x361a6e, SK, .1, .75), ('hips','thigh'+S,'shin'+S,'foot'+S), h=.019, ratio=.5)
        for k in (-1, 0, 1): F.lock([an+A(k*.03,.09,-.07),an+A(k*.045,.16,-.07),an+A(k*.05,.21,-.105)], .022, IVORY, 'foot'+S, SATIN, flat=.9, n=6, seg=3)
        F.tube(ring_on(an+A(0,0,.05), unit(an-kn), .055), .014, GOLD, 'shin'+S, closed=True, n=6)
    F.sheet(cloth(.80, .50, .165, .215, 9), lambda V: mix(rgb(0x9c2418), rgb(0xff7a2a), smooth(.55,.78,V[:,2])[:,None]), ('hips','thighL','thighR'), wrap=True, power=3)
    F.tube([A(math.sin(tau*j/24)*.172, math.cos(tau*j/24)*.150+.005, .80) for j in range(24)], .024, 0x5a2618, 'hips', SATIN, closed=True, n=6)
    F.gem((0,.175,.80), (.045,.045,.018), GOLD, 'hips', mat=METAL, n=8); F.gem((0,.192,.80), (.022,.026,.014), FIRE, 'hips', mat=GLOW, n=6)
    F.tube(pts, [.045,.036,.026,.018,.010], SK, ('hips','tail0','tail1','tail2','tail3'), SATIN, n=8, seg=5)
    F.lock([pts[-1]-A(0,.0,.03),pts[-1]+A(0,-.02,.06),pts[-1]+A(0,-.0,.17)], .06, FIRE, 'tail3', GLOW, face=A(1,0,0), flat=.5, tip=0xffe070, n=6, seg=4)
    return R, F

def gada(F, J, L, r, size, spikes, gem_col=FIRE):
    wr, fd = A(*J['wrist']), unit(A(*J['wrist'])-A(*J['elbow'])); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn
    o = wr + fd*.075*size + inn*.026*size; at = lambda y: o + A(0,y,0); b = 'handR'; Y = A(0,1,0)
    F.tube([at(-.34*size), at(0), at(L)], [.024*size,.030*size,.034*size], 0x5a2f22, b, SATIN, n=8, seg=3)
    for y in (-.33*size, -.12*size, .13*size, L*.55): F.tube(ring_on(at(y), Y, .036*size, 14), .012*size, GOLD, b, closed=True, n=5)
    F.clay(Clay().add(ball(at(-.38*size), .05*size)), GOLD, b, METAL, h=.018*size, ratio=.6)
    n = 32; P = []
    prof = [(-.95,.18),(-.86,.42),(-.62,.80),(-.3,.98),(-.1,1.02),(.1,1.02),(.3,.98),(.62,.80),(.86,.42),(.95,.20),(1.15,.13),(1.32,.02)]
    e1, e2 = A(1,0,0), A(0,0,1); c = at(L + r*.8)
    for y, w in prof: P.append([c + Y*y*r + r*w*(1+.055*math.cos(8*tau*j/n)*(abs(y) < .9))*(math.cos(tau*j/n)*e1 + math.sin(tau*j/n)*e2) for j in range(n)])
    F.sheet(P, lambda V: mix(rgb(BRONZE), rgb(GOLD), smooth(-r, r, V[:,2]-c[2])[:,None]), b, METAL, wrap=True)
    for y in (-.62, .62): F.tube([c + Y*y*r + r*.84*(math.cos(tau*j/24)*e1 + math.sin(tau*j/24)*e2) for j in range(24)], .06*r, SUN, b, closed=True, n=5)
    for i in range(8):
        a = tau*i/8; d = math.cos(a)*e1 + math.sin(a)*e2
        if spikes: F.lock([c + d*r*.95, c + d*r*1.2, c + d*r*1.42], .13*r, IVORY, b, SATIN, face=Y, flat=1, n=6, seg=3, taper=lambda u: 1-u*.97)
        F.gem(c + d*r*1.01 + (Y*.33*r if spikes else 0), (.13*r,.19*r,.07*r), gem_col, b, facing=d, mat=GLOW, n=6)
    return at(L + r*1.8)

def brute():
    J = dict(hips=(0,0,1.02), spine=(0,.02,1.18), chest=(0,.03,1.48), neck=(0,.10,1.90), head=(0,.17,1.96), top=(0,.20,2.5),
        shoulder=(.50,.0,1.78), elbow=(.90,-.06,1.42), wrist=(1.26,.0,1.06), knuckle=(1.42,.02,.90), hip=(.24,0,.98), knee=(.30,.06,.56), ankle=(.31,-.05,.16), toe=(.33,.26,.06))
    R = Rig('Brute', J, [marker('tip','handR',grip(J,1.5)(.62+.16))], 1.35); F = Figure('Brute'); hd = 'head'; SK, LO, BE = 0xb83a4a, 0x561a38, 0xf08a68
    H = Clay().add(ball((0,.20,2.12), (.235,.225,.22))).add(ball((0,.28,1.99), (.23,.20,.14)), .10).both(lambda s: cone((s*.04,.43,2.20), (s*.21,.34,2.25), .045, .036), .06)
    H.add(ball((0,.45,2.08), (.065,.055,.045)), .05).cut(ball((0,.47,1.965), (.15,.12,.028)), .03).both(lambda s: ball((s*.10,.44,2.145), (.07,.06,.042)), .05, cut=True)
    F.clay(H, shade(LO, SK, 1.85, 2.2, BE, (0,.47,1.98), (.2,.2,.12)), hd, h=.021, ratio=.6)
    F.decal(H, [(-.13,1.972),(0,1.982),(.13,1.972),(.08,1.948),(0,1.944),(-.08,1.948)], 0x2a0814, hd, .004, back=.9)
    eyes(F, H, .10, 2.145, .055, .042, hd, tilt=.4, lift=.005, col=0xffc93a)
    for s in (-1, 1):
        horn(F, [(s*.17,.16,2.26),(s*.36,.12,2.30),(s*.50,.18,2.42),(s*.48,.30,2.60)], .082, hd, rings=5)
        F.lock([(s*.21,.17,2.10),(s*.36,.10,2.13),(s*.46,.02,2.10)], .075, SK, hd, SATIN, face=A(0,1,0), flat=.3, tip=LO, taper=lambda u: np.interp(u,[0,.35,1],[.6,1,.03]))
        fang(F, (s*.10,.44,1.945), (s*.145,.50,2.10), .036, hd); F.tube(ring_on((s*.112,.455,1.985), (0,.2,1), .034, 12), .009, GOLD, hd, closed=True, n=5)
    F.tube(circle_v((0,.505,2.045), .035, (0,1,.3)), .008, SUN, hd, closed=True)
    for i in range(7): F.lock([(0,.30-.07*i,2.335-.006*i*i),(0,.24-.085*i,2.46-.02*i),(0,.14-.10*i,2.50-.055*i)], .062, 0x2a1230, hd, SATIN, face=A(1,0,0), flat=.5, tip=0x7a2e6a, n=6, seg=4)
    B = Clay().add(ball((0,.03,1.62), (.44,.29,.32))).add(ball((0,.12,1.28), (.36,.34,.28)), .16).add(ball((0,0,1.02), (.30,.24,.16)), .12)
    B.both(lambda s: ball((s*.18,.22,1.66), (.19,.12,.14)), .08).both(lambda s: ball((s*.46,-.01,1.80), (.18,.17,.16)), .12).add(cone((0,.02,1.75), (0,.18,2.02), .24, .17), .14)
    F.clay(B, shade(LO, SK, 1.0, 1.75, BE, (0,.42,1.28), (.24,.22,.26)), ('hips','spine','chest','neck'), h=.034, ratio=.6)
    F.gem((0,.468,1.285), (.02,.02,.004), LO, 'spine', n=8)
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda k: A(J[k][0]*s, J[k][1], J[k][2]); sh, el, wr, hp, kn, an, to = map(m, ('shoulder','elbow','wrist','hip','knee','ankle','toe')); fd, ud = unit(wr-el), unit(el-sh)
        F.clay(Clay().add(limb((*sh,.17),(*mix(sh,el,.45),.155),(*el,.115),(*mix(el,wr,.35),.145),(*wr,.095))), shade(LO, SK, 1.0, 1.75), ('chest','arm'+S,'fore'+S,'hand'+S), h=.032, ratio=.55)
        paws(F, S, s, wr, fd, 1.75, 0x8a2840, IVORY, S == 'R')
        g = [ring_on(mix(el,wr,u), fd, r, 20) for u, r in ((.42,.10),(.44,.158),(.70,.146),(.94,.128),(.95,.09))]; F.sheet(g, 0x4a2030, 'fore'+S, SATIN, wrap=True)
        for u, r in ((.46,.160),(.92,.130)): F.tube(ring_on(mix(el,wr,u), fd, r, 20), .019, GOLD, 'fore'+S, closed=True, n=6)
        for k in range(5): a = k*tau/5; q = ring_on(mix(el,wr,.69), fd, .145, 5)[k]; d = unit(q-mix(el,wr,.69)); F.lock([q,q+d*.05,q+d*.11], .032, IVORY, 'fore'+S, SATIN, flat=1, n=6, seg=2, face=fd, taper=lambda u: 1-u*.97)
        F.clay(Clay().add(limb((*hp,.20),(*mix(hp,kn,.5),.19),(*kn,.135),(*mix(kn,an,.4),.14),(*an,.10))).add(limb((*(an+A(0,-.05,-.06)),.10),(*(an+A(0,.18,-.08)),.115)), .08).keep(lambda p: .01-p[:,2], .015), shade(0x4a1632, SK, .1, 1.0), ('hips','thigh'+S,'shin'+S,'foot'+S), h=.034, ratio=.55)
        for k in (-1, 0, 1): F.lock([an+A(k*.07,.22,-.08),an+A(k*.085,.31,-.085),an+A(k*.09,.38,-.14)], .042, IVORY, 'foot'+S, SATIN, flat=.9, n=6, seg=3)
        F.tube(ring_on(an+A(0,0,.10), unit(an-kn), .135, 18), .026, GOLD, 'shin'+S, closed=True, n=6)
        if s == 1:
            up = unit(A(.6,0,.8)); c = sh + A(.02,0,.02)
            for k, (o, r) in enumerate(((.13,.215),(.0,.24))):
                q = c + ud*o; D = Clay().add(ball(q, (r,r,r*.92))).keep(lambda p, q=q: -((p-q)@up)+.02, .02).cut(ball(q-up*.04, r*.80), .01)
                F.clay(D, [BRONZE,GOLD][k], ('chest','arm'+S), METAL, h=.026, ratio=.5, power=3)
            for a in (-.5, 0, .5): d = unit(up + A(0,a,0)*1.4); F.lock([c+d*.21,c+d*.32,c+d*.44], .055, IVORY, ('chest','arm'+S), SATIN, flat=1, n=7, seg=3, face=A(0,1,0), taper=lambda u: 1-u*.97); F.parts[-1]['power'] = 3
    strap = [B.hit([A(x,.9,z)], [A(0,-1,0)])[0]+A(0,.02,0) for x, z in ((.40,1.86),(.28,1.72),(.12,1.56),(-.06,1.41),(-.20,1.26),(-.27,1.14))]
    F.lock(strap, .055, 0x4a2030, ('hips','spine','chest'), SATIN, flat=.3, face=A(0,1,.1), seg=4, taper=lambda u: 0*u+1)
    F.gem(strap[2]+A(0,.03,0), (.085,.085,.03), GOLD, ('spine','chest'), mat=METAL, n=10); F.gem(strap[2]+A(0,.06,0), (.045,.05,.025), FIRE, ('spine','chest'), mat=GLOW, n=6)
    F.sheet(cloth(1.10, .60, .335, .40, 11, cut=.45, y=.03), lambda V: mix(rgb(0x2a1440), rgb(0x5a3098), smooth(.65,1.05,V[:,2])[:,None]), ('hips','thighL','thighR'), wrap=True, power=3)
    F.tube([A(math.sin(tau*j/28)*.355, math.cos(tau*j/28)*.325+.04, 1.10+.02*math.cos(tau*j/28)) for j in range(28)], .045, 0x4a2030, 'hips', SATIN, closed=True, n=7)
    F.gem((0,.40,1.11), (.12,.12,.04), GOLD, 'hips', mat=METAL, n=12); F.gem((0,.44,1.11), (.06,.07,.035), FIRE, 'hips', mat=GLOW, n=6)
    print('brute mace tip', gada(F, J, .62, .20, 1.5, True) - A(*J['wrist']))
    return R, F

def caster():
    J = dict(hips=(0,0,.98), spine=(0,0,1.12), chest=(0,.01,1.32), neck=(0,.02,1.58), head=(0,.03,1.66), top=(0,.04,2.2),
        shoulder=(.20,0,1.50), elbow=(.42,-.03,1.28), wrist=(.62,.0,1.07), knuckle=(.70,0,.98), hip=(.10,0,.94), knee=(.11,.03,.60), ankle=(.11,-.02,.28), toe=(.12,.12,.2))
    ex = []
    for n, x, y in (('capeA',-.20,-.13),('capeB',0,-.20),('capeC',.20,-.13)):
        p = 'hips'
        for i in range(3): ex.append((f'{n}{i}', p, (x*(1+.18*i),y*(1+.22*i),.90-.27*i), (x*(1.18+.18*i),y*(1.22+.22*i),.63-.27*i))); p = f'{n}{i}'
    ex.append(marker('tip','handR',grip(J)(.80)))
    R = Rig('Caster', J, ex, .9); F = Figure('Caster'); hd = 'head'
    LO, MD, HI, MAG = 0x141a4a, 0x2a3a94, 0x5a78e0, 0xc85aff
    hood = Clay().add(ball((0,-.02,1.90), (.245,.25,.27))).add(cone((0,-.12,2.02), (0,-.34,2.20), .15, .03), .12).add(cone((0,-.02,1.62), (0,-.02,1.8), .23, .2), .08)
    hood.cut(ball((0,.17,1.86), (.175,.26,.215)), .04)
    F.clay(hood, shade(LO, MD, 1.5, 2.1), (hd,'neck'), h=.021, ratio=.6)
    n = 26; F.tube([A(math.sin(tau*j/n)*.188, .155+.03*abs(math.cos(tau*j/n))-.02*abs(math.sin(tau*j/n)), 1.87+math.cos(tau*j/n)*.232) for j in range(n)], .017, GOLD, hd, closed=True, n=6)
    F.clay(Clay().add(ball((0,.06,1.86), (.17,.12,.2))), 0x0c0820, hd, h=.026, ratio=.5)
    M = Clay().add(ball((0,.10,1.875), (.150,.13,.185))).add(cone((0,.12,1.76), (0,.155,1.70), .06, .022), .06).add(cone((0,.225,1.94), (0,.25,1.84), .016, .024), .04)
    M.both(lambda s: ball((s*.066,.245,1.90), (.05,.04,.030)), .03, cut=True).both(lambda s: cone((s*.02,.232,1.955), (s*.125,.18,1.985), .017, .012), .03)
    F.clay(M, shade(0xd8b06a, IVORY, 1.70, 1.95), hd, SATIN, h=.0135, ratio=.6)
    eyes(F, M, .066, 1.902, .040, .028, hd, tilt=.35, col=MAG, core=0xffe0ff)
    F.decal(M, [(0,2.02),(.022,1.985),(0,1.95),(-.022,1.985)], MAG, hd, .005, mat=GLOW); F.decal(M, [(-.055,1.800),(0,1.790),(.055,1.800),(.03,1.780),(0,1.776),(-.03,1.780)], 0x3a1430, hd, .004)
    for s in (-1, 1):
        F.decal(M, [(s*.055,1.872),(s*.075,1.872),(s*.069,1.80)], MAG, hd, .004, mat=GLOW)
        horn(F, [(s*.14,.06,2.06),(s*.24,.02,2.18),(s*.25,-.02,2.34),(s*.15,.0,2.48)], .046, hd, col=0x3a2a5a, tip=MAG, rings=3)
    body = Clay().add(ball((0,0,1.38), (.20,.145,.2))).add(ball((0,0,1.1), (.155,.125,.17)), .1).both(lambda s: ball((s*.18,0,1.50), (.085,.085,.075)), .08)
    F.clay(body, shade(LO, MD, 1.0, 1.55), ('hips','spine','chest'), h=.022, ratio=.55)
    cape = tuple(e[0] for e in ex if e[0] != 'tip'); rows, cols = 10, 44; g = []
    for i in range(rows):
        u = i/(rows-1); row = []
        for j in range(cols):
            a = tau*j/cols; zig = abs(((a/tau*11) % 1)*2-1); r = mix(.155,.36,u**.85)*(1+.10*u*math.cos(a*7))
            row.append(A(math.sin(a)*r, math.cos(a)*r*.86, mix(1.10,.10,u) + .26*u**3*zig))
        g.append(row)
    F.sheet(g, lambda V: mix(mix(rgb(MAG)*.8, rgb(LO), smooth(.10,.42,V[:,2])[:,None]), rgb(MD), smooth(.5,1.1,V[:,2])[:,None]), ('hips','thighL','thighR')+cape, wrap=True, power=3)
    F.sheet([[A(x*(1+.5*k), .150+.10*k+.01*math.cos(x*20), 1.10-.62*k-(.08*k if abs(x) < .01 else 0)) for x in (-.09,-.045,0,.045,.09)] for k in np.linspace(0,1,6)], lambda V: mix(rgb(BRONZE), rgb(GOLD), smooth(.5,1.05,V[:,2])[:,None]), ('hips','thighL','thighR'), SATIN, power=3)
    for z in (.98,.82,.66): F.gem((0,.176+.10*(1.10-z)/.62,z), (.026,.034,.012), MAG, ('hips','thighL','thighR'), mat=GLOW, n=6); F.parts[-1]['power'] = 3
    F.tube([A(math.sin(tau*j/24)*.172, math.cos(tau*j/24)*.142, 1.10) for j in range(24)], .024, GOLD, 'hips', closed=True, n=6)
    for k, (z, r) in enumerate(((1.60,.185),(1.55,.225))): F.sheet([[A(math.sin(tau*j/30)*q*1.12, math.cos(tau*j/30)*q*.86, zz - (.05 if j % 3 == 0 else 0)*(q > r)) for j in range(30)] for q, zz in ((r*.7,z+.05),(r,z+.01),(r*1.14,z-.07))], [GOLD,HI][k], 'chest', [METAL,MATTE][k], wrap=True)
    for i in range(9): a = (i-4)*.33; F.gem((math.sin(a)*.215,math.cos(a)*.17,1.53-.02*math.cos(a)), (.017,.024,.012), MAG if i%2 else SUN, 'chest', facing=(math.sin(a),math.cos(a),0), mat=GLOW if i%2 else METAL, n=6)
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda k: A(J[k][0]*s, J[k][1], J[k][2]); sh, el, wr = map(m, ('shoulder','elbow','wrist')); fd, ud = unit(wr-el), unit(el-sh)
        F.clay(Clay().add(limb((*sh,.075),(*el,.068),(*mix(el,wr,.5),.07))), shade(LO, MD, 1.1, 1.5), ('chest','arm'+S,'fore'+S), h=.022, ratio=.5)
        n = 26; dn = unit(np.cross(fd, A(0,1,0))); dn = dn if dn[2] < 0 else -dn; sl = []
        for u, r in ((.15,.068),(.5,.092),(.8,.125),(1.02,.155)): sl.append([mix(el,wr,u) + r*(math.cos(tau*j/n)*A(0,1,0)*.8 + math.sin(tau*j/n)*dn*(1+(1.3*u*u if math.sin(tau*j/n) > 0 else 0))) for j in range(n)])
        F.sheet(sl, lambda V: mix(rgb(MD), rgb(HI), smooth(1.3,1.0,V[:,2])[:,None]*.5), 'fore'+S, wrap=True); F.tube(sl[-1], .012, GOLD, 'fore'+S, closed=True, n=5)
        hand(F, S, s, wr, fd, S == 'R', 1.0, 0x6a4ab0, 0x2a1a50)
    # staff with a caged orb
    wr, fd = A(*J['wrist']), unit(A(*J['wrist'])-A(*J['elbow'])); inn = unit(np.cross(fd, A(0,1,0))); inn = inn if inn[0] < 0 else -inn; o = wr + fd*.075 + inn*.026; at = lambda y: o + A(0,y,0)
    F.tube([at(-.95), at(-.4)+A(.012,0,0), at(.1), at(.62)], [.012,.019,.021,.024], 0x4a2f3a, 'handR', SATIN, n=7, seg=4)
    for y in (-.5,.14,.56): F.tube(ring_on(at(y), A(0,1,0), .027, 12), .009, GOLD, 'handR', closed=True, n=5)
    F.clay(Clay().add(ball(at(.80), .085)), MAG, 'handR', GLOW, h=.022, ratio=.7)
    for i in range(4): d = A(math.cos(i*tau/4+.4),0,math.sin(i*tau/4+.4)); F.lock([at(.60)+d*.02, at(.70)+d*.125, at(.85)+d*.13, at(1.0)+d*.03], .021, GOLD, 'handR', METAL, face=d, flat=.8, n=6, seg=5, taper=lambda u: 1-.8*u)
    return R, F

def king():
    k = 1.0
    J = dict(hips=(0,0,1.95), spine=(0,0,2.22), chest=(0,.02,2.66), neck=(0,.06,3.30), head=(0,.12,3.42), top=(0,.12,4.3),
        shoulder=(.66,-.02,3.12), elbow=(1.18,-.10,2.64), wrist=(1.66,-.02,2.18), knuckle=(1.86,0,1.98), hip=(.30,0,1.86), knee=(.40,.08,1.06), ankle=(.43,-.06,.26), toe=(.45,.40,.10))
    ex = []
    for n, x in (('capeA',-.42),('capeB',0),('capeC',.42)):
        p = 'chest'
        for i in range(4): ex.append((f'{n}{i}', p, (x*(1+.16*i),-.34-.12*i,3.10-.66*i), (x*(1.16+.16*i),-.46-.12*i,2.44-.66*i))); p = f'{n}{i}'
    ex += [marker('tip','handR',grip(J,2.3)(1.05+.24)), marker('palm','handL',(-1.92,.05,1.92))]
    R = Rig('King', J, ex, 2.0); F = Figure('King'); hd = 'head'; SK, LO, BE = 0x5a4aa8, 0x241a58, 0x8a78d8; ARM, DK = 0x254958, 0x10192e; RED = 0xc73121
    H = Clay().add(ball((0,.12,3.80), (.30,.29,.31))).add(ball((0,.24,3.62), (.255,.22,.18)), .12).add(ball((0,.30,3.50), (.13,.12,.09)), .1).both(lambda s: ball((s*.18,.30,3.68), (.09,.09,.07)), .08)
    H.both(lambda s: cone((s*.05,.40,3.88), (s*.26,.30,3.97), .05, .036), .06).add(cone((0,.40,3.84), (0,.475,3.69), .035, .05), .06)
    H.cut(ball((0,.45,3.56), (.15,.12,.032)), .03).both(lambda s: ball((s*.13,.44,3.80), (.09,.07,.055)), .06, cut=True)
    F.clay(H, shade(LO, SK, 3.35, 3.95, BE, (0,.45,3.62), (.25,.2,.16)), hd, h=.026, ratio=.6)
    F.decal(H, [(-.13,3.568),(0,3.58),(.13,3.568),(.09,3.535),(0,3.528),(-.09,3.535)], 0x20081c, hd, .006, back=1.2)
    eyes(F, H, .128, 3.80, .072, .050, hd, tilt=.42, lift=.006, col=FIRE, core=0xffe27a)
    for s in (-1, 1):
        horn(F, [(s*.24,.06,3.98),(s*.49,-.03,4.10),(s*.63,-.17,4.23),(s*.59,-.31,4.45)], .118, hd, n=10, rings=5, col=0x5a3a4a, tip=0xffc46a)
        F.lock([(s*.27,.08,3.74),(s*.46,.0,3.80),(s*.62,-.10,3.88)], .10, SK, hd, SATIN, face=A(0,1,0), flat=.3, tip=LO, taper=lambda u: np.interp(u,[0,.35,1],[.6,1,.03]))
        F.tube(circle_v((s*.40,.03,3.66), .062, (.2,1,0)), .014, SUN, hd, closed=True)
        fang(F, (s*.10,.44,3.545), (s*.12,.49,3.42), .034, hd); fang(F, (s*.155,.41,3.525), (s*.19,.44,3.63), .03, hd)
        F.lock([(s*.02,.49,3.635),(s*.16,.485,3.60),(s*.30,.40,3.64),(s*.36,.33,3.76)], .042, 0x120a1c, hd, SATIN, face=A(0,1,0), flat=.6, n=6, taper=lambda u: np.interp(u,[0,.4,1],[.6,1,.02]))
        F.lock([(s*.05,.45,3.905),(s*.18,.42,3.965),(s*.31,.30,4.02)], .034, 0x120a1c, hd, SATIN, face=A(0,1,0), flat=.6, n=6)
    for i in range(5): x = (i-2)*.07; F.lock([(x,.38-.3*abs(x),3.47),(x*1.2,.44-.3*abs(x),3.32),(x*.8,.42,3.12-.0+.5*abs(x))], .062, 0x120a1c, hd, SATIN, face=A(0,1,0), flat=.6, n=6, tip=0x4a2a5a)
    for i in range(13):
        a = (i-6)*.30; F.lock([(math.sin(a)*.27,.10-math.cos(a)*.24,3.92),(math.sin(a)*.38,.04-math.cos(a)*.34,3.55),(math.sin(a)*.46,-.02-math.cos(a)*.40,3.16)], .115, 0x120a1c, hd, SATIN, face=lambda p: p-A(0,.1,p[2]), flat=.35, n=6, seg=5, tip=0x4a2a5a)
    n = 40  # The Senapati's brass brow guard and swept horsehair crest
    ring = lambda z, r, dz=0: [A(math.sin(tau*j/n)*r, .10+math.cos(tau*j/n)*r*.97, z + dz*(1 if j % 5 == 0 else .15 if j % 5 in (1,4) else 0)*(1.5 if j == 0 else 1)) for j in range(n)]
    F.sheet([ring(3.98,.30),ring(3.98,.335),ring(4.10,.335),ring(4.12,.35),ring(4.18,.34,.05),ring(4.34,.23),ring(4.40,.035)], lambda V: mix(rgb(GOLD), rgb(SUN), smooth(4.0,4.4,V[:,2])[:,None]), hd, METAL, wrap=True)
    for z, r in ((3.985,.34),(4.12,.35)): F.tube(ring(z, r), .017, SUN, hd, closed=True, n=6)
    for j in range(8): a = tau*j/8; d = A(math.sin(a),math.cos(a),0); F.gem(A(0,.10,4.05)+d*(.345 if j else .345), (.05,.056,.03) if j else (.075,.10,.05), 0xff2a4a if j % 2 == 0 else 0x30d8ff, hd, facing=d, mat=(.35,.6), n=6)
    for s in (-1,1):
        F.tube([(s*.26,.30,4.09),(s*.30,.26,3.89),(s*.31,.26,3.68),(s*.25,.36,3.60)], .034, GOLD, hd, n=7)
        F.lock([(s*.12,.43,4.13),(s*.21,.33,4.30),(s*.18,.16,4.36),(s*.11,-.08,4.33)], .052, DK, hd, SATIN, flat=.48, face=A(0,1,0), n=6)
    for i in range(-6,7):
        v=i/6
        points=[(v*.045,.10,4.36),(v*.096,.12-.03*v,4.57),
                (v*.146,-.10,4.80-abs(v)*.12),(v*.21,-.50,4.68-abs(v)*.15),
                (v*.23,-.78,4.25+v*.20),(v*.18,-.81,4.05+v*.18)]
        F.lock(points,.062,0x8f1523 if i%2 else RED,hd,SATIN,flat=.63,face=A(1,0,0),n=6,seg=10,tip=0xf7883b)
    F.tube([(0,.10,4.34),(0,.10,4.47)],.107,BRONZE,hd,n=12)
    F.tube([(0,.10,4.42),(0,.10,4.46)],.114,SUN,hd,n=12)
    B = Clay().add(ball((0,.02,2.86), (.60,.38,.46))).add(ball((0,.04,2.36), (.42,.32,.36)), .18).add(ball((0,0,1.98), (.40,.31,.2)), .14).both(lambda s: ball((s*.25,.24,2.94), (.26,.15,.19)), .1).both(lambda s: ball((s*.62,-.02,3.12), (.22,.21,.2)), .16).add(cone((0,.02,3.1), (0,.10,3.5), .27, .19), .16)
    F.clay(B, shade(LO, SK, 1.9, 3.1, BE, (0,.35,2.45), (.2,.3,.35)), ('hips','spine','chest','neck'), h=.046, ratio=.6)
    P = Clay().add(ball((0,.03,2.90), (.625,.41,.43))).both(lambda s: ball((s*.25,.27,2.95), (.275,.165,.2)), .08); P.cut(block((0,0,3.34), (.9,.9,.17), .02), .04).cut(block((0,0,2.42), (.9,.9,.14), .02), .04)
    P.cut(lambda p: .12 - np.abs(p[:,0]) - .35*np.maximum(0, p[:,2]-2.95) - 99*(p[:,1] > 9), .02) if 0 else None
    F.clay(P, shade(DK, ARM, 2.5, 3.1), 'chest', SATIN, h=.04, ratio=.6)
    tr = lambda pts: P.hit(spline(pts, 6)*A(1,0,1)+A(0,1.2,0), np.broadcast_to(A(0,-1,0), (len(spline(pts,6)),3)))+A(0,.012,0)
    for s in (-1, 1): F.tube(tr([(0,0,2.62),(s*.20,0,2.70),(s*.44,0,2.76),(s*.50,0,2.95),(s*.34,0,3.10),(s*.08,0,3.08),(0,0,2.96)]), .02, GOLD, 'chest', n=6)
    c = tr([(0,0,2.80),(0,0,2.801)])[0]; F.gem(c, (.15,.17,.05), GOLD, 'chest', mat=METAL, n=8); F.gem(c+A(0,.05,0), (.085,.105,.06), FIRE, 'chest', mat=GLOW, n=6)
    for i in range(8): a = tau*i/8; F.gem(c+A(math.sin(a)*.21,-.01,math.cos(a)*.23), (.028,.05,.02), SUN, 'chest', mat=METAL, n=4)
    for s, S in ((-1,'L'), (1,'R')):
        m = lambda q: A(J[q][0]*s, J[q][1], J[q][2]); sh, el, wr, hp, kn, an, to = map(m, ('shoulder','elbow','wrist','hip','knee','ankle','toe')); fd, ud = unit(wr-el), unit(el-sh)
        F.clay(Clay().add(limb((*sh,.22),(*mix(sh,el,.45),.205),(*el,.15),(*mix(el,wr,.35),.18),(*wr,.115))), shade(LO, SK, 2.1, 3.1), ('chest','arm'+S,'fore'+S,'hand'+S), h=.044, ratio=.55)
        F.tube(ring_on(mix(sh,el,.62), ud, .195, 20), .028, GOLD, 'arm'+S, closed=True, n=6)
        paws(F, S, s, wr, fd, 2.3, 0x43368a, 0xffd9a0, S == 'R')
        F.sheet([ring_on(mix(el,wr,u), fd, r, 22) for u, r in ((.30,.14),(.32,.215),(.62,.19),(.95,.155),(.96,.11))], shade(DK, ARM, 2.1, 2.6), 'fore'+S, SATIN, wrap=True)
        for u, r in ((.335,.216),(.64,.190),(.93,.158)): F.tube(ring_on(mix(el,wr,u), fd, r, 22), .024, GOLD, 'fore'+S, closed=True, n=6)
        F.lock([mix(el,wr,.40)+A(s*.12,-.10,.12), mix(el,wr,.30)+A(s*.24,-.18,.26), mix(el,wr,.18)+A(s*.30,-.24,.46)], .07, 0xffd9a0, 'fore'+S, SATIN, flat=.8, n=7, seg=4, taper=lambda u: 1-u*.97)
        up = unit(A(s*.62,0,.78)); c = sh + A(s*.03,0,.04)
        for q, (o, r, col) in enumerate(((.26,.27,ARM),(.13,.30,BRONZE),(.0,.33,GOLD))):
            z = c + ud*o; D = Clay().add(ball(z, (r,r,r*.86))).keep(lambda p, z=z: -((p-z)@up)+.04, .03).cut(ball(z-up*.07, r*.80), .015); F.clay(D, col, ('chest','arm'+S), METAL, h=.032, ratio=.6, power=3)
            e1 = A(0,1,0); e2 = np.cross(up, e1); F.tube([z+up*.045+(math.cos(tau*j/26)*e1+math.sin(tau*j/26)*e2*.95)*r*.985 for j in range(26)], .022, SUN, ('chest','arm'+S), closed=True, n=6); F.parts[-1]['power'] = 3
        for a, l in ((-.55,.32),(0,.46),(.55,.32)): d = unit(up + A(s*.1,a*1.2,0)); F.lock([c+d*.28,c+d*(.28+l*.5)+A(0,0,.03),c+d*(.28+l)+A(0,0,.12)], .085, 0x5a3a4a, ('chest','arm'+S), SATIN, flat=1, n=8, seg=4, face=A(0,1,0), tip=0xffc46a, taper=lambda u: 1-u*.97); F.parts[-1]['power'] = 3
        F.clay(Clay().add(limb((*hp,.25),(*mix(hp,kn,.5),.24),(*kn,.17),(*mix(kn,an,.4),.17),(*an,.12))), shade(0x5a1230, RED, .8, 1.8), ('hips','thigh'+S,'shin'+S), h=.046, ratio=.55)
        bt = Clay().add(limb((*mix(kn,an,.25),.19),(*mix(kn,an,.7),.155),(*an,.13))).add(limb((*(an+A(0,-.06,-.12)),.125),(*(an+A(0,.20,-.13)),.135),(*(an+A(0,.42,-.16)),.09)), .1).add(cone(an+A(0,.42,-.15), an+A(0,.60,.02), .07, .012), .08).keep(lambda p: .012-p[:,2], .02)
        F.clay(bt, shade(DK, ARM, .1, .9), ('shin'+S,'foot'+S), SATIN, h=.04, ratio=.55)
        for t, r in ((.26,.198),(.72,.162)): F.tube(ring_on(mix(kn,an,t), unit(an-kn), r, 20), .024, GOLD, 'shin'+S, closed=True, n=6)
        F.clay(Clay().add(ball(kn+A(0,.10,.0), (.15,.13,.18))).keep(lambda p, y=kn[1]+.09: y-p[:,1], .02), GOLD, ('thigh'+S,'shin'+S), METAL, h=.034, ratio=.5); F.gem(kn+A(0,.225,0), (.05,.075,.035), FIRE, ('thigh'+S,'shin'+S), mat=GLOW, n=6)
    F.sheet(cloth(2.10, 1.08, .43, .56, 13, rows=8, cols=65, cut=.35), lambda V: mix(rgb(0x4a0e2a), rgb(RED), smooth(1.2,2.0,V[:,2])[:,None]), ('hips','thighL','thighR'), wrap=True, power=3)
    for i in range(9):
        a = tau*i/9; d = A(math.sin(a),math.cos(a)*.86,0); G = [[A(0,0,2.08-.10*q-.0*w)+d*(.455+.018*q)+np.cross(unit(d),A(0,0,1))*w*(.10 if q < 5 else .0) for w in (-1,0,1)] for q in range(7)]
        F.sheet(G, lambda V: mix(rgb(DK), rgb(ARM), smooth(1.4,2.05,V[:,2])[:,None]), ('hips','thighL','thighR'), SATIN, power=3); F.tube([g[0] for g in G]+[G[-1][1]]+[g[2] for g in G[::-1]], .015, GOLD, ('hips','thighL','thighR'), n=5); F.parts[-1]['power'] = 3
    F.tube([A(math.sin(tau*j/30)*.45, math.cos(tau*j/30)*.39, 2.10) for j in range(30)], .062, 0x4a2030, 'hips', SATIN, closed=True, n=8)
    F.gem((0,.44,2.10), (.19,.17,.06), GOLD, 'hips', mat=METAL, n=12); F.gem((0,.50,2.10), (.09,.10,.05), FIRE, 'hips', mat=GLOW, n=6)
    g = []; rows, cols = 13, 19  # cape
    for i in range(rows):
        u = i/(rows-1); w = mix(.56,.98,u**.8); g.append([A(q*w, -.44-.30*u + .20*q*q*(1-u*.4) + .045*math.cos(q*9)*u, mix(3.24,.52,u) + .16*(abs(((q+1)*3.5) % 1 - .5)*2)*u**4) for q in np.linspace(-1,1,cols)])
    capes = tuple(e[0] for e in ex if e[0][:4] == 'cape')
    F.sheet(g, lambda V: mix(rgb(0x3a0a2e), rgb(0xa01838), smooth(3.2,.6,V[:,2])[:,None]*.8+.1), ('chest',)+capes, power=3)
    # Two insignia and a heavy woven edge follow the existing cape bones.
    for row in (-1,-2):
        F.tube(g[row],.022 if row==-1 else .012,GOLD,capes,n=5); F.parts[-1]['power']=3
    for j in (2,4):
        F.tube([g[j][2]-A(0,.025,0),g[j+2][9]-A(0,.025,0),g[j][16]-A(0,.025,0)],.034,SUN,('chest',)+capes,n=6); F.parts[-1]['power']=3
    for i in range(9): a = (i-4)*.34; q = A(math.sin(a)*.44, .02+math.cos(a)*.30, 3.30); F.clay(Clay().add(ball(q, (.10,.09,.07))), 0xf0dcc0 if i % 2 else 0xd8c0a8, 'chest', h=.034, ratio=.5)
    print('king mace tip', gada(F, J, 1.05, .30, 2.3, True) - A(*J['wrist']))
    return R, F

def grahan():
    """The Eclipse. An obsidian titan with four arms, cracked by the sunlight it swallowed."""
    J = dict(hips=(0,0,2.60), spine=(0,0,2.90), chest=(0,.02,3.42), neck=(0,.06,4.20), head=(0,.12,4.34), top=(0,.12,5.4),
        shoulder=(.80,-.02,4.02), elbow=(1.40,-.12,3.52), wrist=(1.96,-.02,3.04), knuckle=(2.18,0,2.84),
        shoulder2=(.66,-.02,3.46), elbow2=(1.16,-.12,2.98), wrist2=(1.62,-.02,2.54), knuckle2=(1.82,0,2.36),
        hip=(.30,0,2.50), knee=(.33,.06,1.70), ankle=(.34,-.05,.95), toe=(.35,.3,.8))
    ex = []
    for n, x, y in (('capeA',-.55,-.34),('capeB',0,-.46),('capeC',.55,-.34)):
        p = 'chest'
        for i in range(4): ex.append((f'{n}{i}', p, (x*(1+.2*i),y-.14*i,3.95-.80*i), (x*(1.2+.2*i),y-.14*(i+1),3.15-.80*i))); p = f'{n}{i}'
    ex += [marker('tip','handR',grip(J,2.6)(1.9)), marker('palm','handL',(-2.26,.05,2.76)), marker('eye','head',(0,.62,4.80))]
    R = Rig('Grahan', J, ex, 2.4); F = Figure('Grahan'); hd = 'head'
    OB, DK, VI, CR, HOT = 0x2a1c40, 0x120a20, 0x54307e, 0xffb42a, 0xfff0b8
    H = Clay().add(ball((0,.12,4.76), (.36,.34,.37))).add(ball((0,.24,4.54), (.27,.24,.22)), .14).add(cone((0,.30,4.44), (0,.40,4.20), .13, .03), .1).both(lambda s: ball((s*.22,.32,4.62), (.11,.10,.07)), .08)
    H.both(lambda s: cone((s*.05,.46,4.86), (s*.32,.32,5.02), .055, .035), .06).add(cone((0,.44,4.84), (0,.50,4.66), .035, .05), .06)
    H.cut(ball((0,.50,4.50), (.17,.13,.035)), .03).both(lambda s: ball((s*.155,.48,4.76), (.11,.08,.065)), .06, cut=True)
    F.clay(H, shade(DK, OB, 4.3, 5.0, VI, (0,.5,4.6), (.3,.2,.2)), hd, SATIN, h=.032, ratio=.6)
    eyes(F, H, .150, 4.765, .092, .058, hd, tilt=.5, lift=.008, col=0xffc23a, core=0xffffff)
    F.decal(H, [(0,5.06),(.045,4.97),(0,4.86),(-.045,4.97)], HOT, hd, .012, back=1.2, mat=GLOW)
    F.decal(H, [(-.15,4.51),(0,4.525),(.15,4.51),(.10,4.475),(0,4.465),(-.10,4.475)], 0xff7a1a, hd, .008, back=1.2, mat=GLOW)
    for s in (-1, 1):
        for x in (.05,.11): fang(F, (s*x,.50-.4*x,4.525), (s*x,.53-.4*x,4.425), .026, hd)
        # crescent horns close towards each other like the last sliver of a sun
        horn(F, [(s*.28,.06,4.98),(s*.66,.0,5.12),(s*.92,-.02,5.56),(s*.74,.04,6.02),(s*.34,.08,6.24)], .15, hd, n=10, rings=6, col=0x2a1836, tip=0xffc040)
        F.lock([(s*.32,.08,4.72),(s*.54,-.02,4.82),(s*.76,-.14,4.98)], .12, OB, hd, SATIN, face=A(0,1,0), flat=.3, tip=DK, taper=lambda u: np.interp(u,[0,.35,1],[.6,1,.03]))
        F.tube(circle_v((s*.46,.02,4.60), .085, (.2,1,0)), .017, SUN, hd, closed=True)
    n = 32; ring = lambda z, r, dz=0: [A(math.sin(tau*j/n)*r, .10+math.cos(tau*j/n)*r*.96, z + dz*(1 if j % 4 == 0 else .1)*(1.7 if j == 0 else 1)) for j in range(n)]
    F.sheet([ring(5.02,.33),ring(5.02,.37),ring(5.13,.375),ring(5.16,.39,.30)], GOLD, hd, METAL, wrap=True)
    for z, r in ((5.025,.378),(5.135,.385)): F.tube(ring(z, r), .018, SUN, hd, closed=True, n=6)
    F.gem((0,.50,5.09), (.07,.09,.05), 0xff3a2a, hd, mat=GLOW, n=6)
    # the black sun and its corona ride behind the head
    c = A(0,-.30,5.0); disc = lambda r, y=0, k=48: [c + A(math.cos(tau*j/k)*r, y, math.sin(tau*j/k)*r) for j in range(k)]
    F.sheet([[c+A(0,.05,0)]*48, disc(1.02,.05), disc(1.08,0), disc(1.02,-.05), [c-A(0,.05,0)]*48], 0x07040c, hd, MATTE, wrap=True)
    F.sheet([disc(1.09,.0), disc(1.17,.03), disc(1.21,0), disc(1.17,-.03), disc(1.09,.0)], HOT, hd, GLOW, wrap=True)
    for j in range(24):
        a = tau*j/24; d = A(math.sin(a),0,math.cos(a)); L = [.62,.24,.40,.24][j%4]
        F.lock([c+d*1.18, c+d*(1.2+L*.5), c+d*(1.2+L)], .085 if j%4==0 else .055, 0xffd45a, hd, GLOW, face=A(0,1,0), flat=.4, n=5, seg=3, tip=0xff7a1a, taper=lambda u: 1-u*.98)
    B = Clay().add(ball((0,.02,3.70), (.72,.44,.56))).add(ball((0,.04,3.08), (.46,.34,.42)), .2).add(ball((0,0,2.62), (.44,.34,.26)), .16).both(lambda s: ball((s*.30,.28,3.80), (.31,.18,.22)), .1)
    B.both(lambda s: ball((s*.76,-.02,4.02), (.27,.25,.24)), .18).both(lambda s: ball((s*.60,.0,3.46), (.24,.22,.20)), .16).add(cone((0,.02,3.98), (0,.10,4.45), .32, .21), .18)
    F.clay(B, shade(DK, OB, 2.5, 4.0, VI, (0,.4,3.2), (.25,.3,.4)), ('hips','spine','chest','neck'), SATIN, h=.055, ratio=.6)
    rnd = np.random.default_rng(5)  # cracks of trapped daylight
    for p in ([(.0,3.55),(.10,3.38),(.03,3.22),(.14,3.02),(.06,2.86)],[(.0,3.55),(-.12,3.70),(-.20,3.92),(-.40,3.98)],[(.0,3.55),(.16,3.68),(.34,3.66),(.50,3.84)],[(.0,3.55),(-.14,3.42),(-.16,3.18),(-.30,3.02)],[(.34,3.66),(.40,3.50),(.52,3.44)]):
        P = B.hit([A(x,1.4,z) for x, z in p], np.broadcast_to(A(0,-1,0), (len(p),3))) + A(0,.012,0)
        F.tube(P, [.036,.030,.022,.012][:4], CR, ('hips','spine','chest'), GLOW, n=5, seg=2)
    core = B.hit([A(0,1.4,3.55)], [A(0,-1,0)])[0]
    F.tube(circle_v(core+A(0,.02,0), .17, (0,1,0)), .035, GOLD, 'chest', closed=True); F.gem(core, (.15,.15,.10), HOT, 'chest', mat=GLOW, n=12)
    for i in range(10): a = tau*i/10; F.gem(core+A(math.sin(a)*.25,-.01,math.cos(a)*.25), (.03,.05,.025), SUN, 'chest', mat=METAL, n=4)
    for pair, sc in (('',1.0),('2',.82)):
        for s, S in ((-1,'L'), (1,'R')):
            m = lambda q: A(J[q+pair][0]*s, J[q+pair][1], J[q+pair][2]); sh, el, wr = map(m, ('shoulder','elbow','wrist')); fd, ud = unit(wr-el), unit(el-sh); AR, FO, HA = 'arm'+pair+S, 'fore'+pair+S, 'hand'+pair+S
            limbs = Clay().add(limb((*sh,.25*sc),(*mix(sh,el,.45),.225*sc),(*el,.16*sc),(*mix(el,wr,.35),.195*sc),(*wr,.12*sc)))
            F.clay(limbs, shade(DK, OB, 2.6, 4.0), ('chest',AR,FO,HA), SATIN, h=.052, ratio=.55)
            for u0, u1, o in ((.25,.7,.9),(.1,.55,2.2)):
                base = [mix(el,wr,u0+(u1-u0)*t) for t in (0,.35,.65,1)]; side = np.cross(fd, A(0,1,0)); pts = []
                for i, q in enumerate(base): d = unit(A(0,1,0)*math.cos(o+.3*(i%2)) + unit(side)*math.sin(o+.3*(i%2))); pts.append(limbs.hit([q+d*.6], [-d])[0]+d*.01)
                F.tube(pts, [.024,.018,.008], CR, FO, GLOW, n=5, seg=2)
            hand(F, 'R' if pair == '' and S == 'R' else pair+S, s, wr, fd, pair == '' and S == 'R', 2.7*sc, 0x1c1230, 0xffc86a, h=.0095)
            for u, r in ((.40,.200),(.80,.158)): F.tube(ring_on(mix(el,wr,u), fd, r*sc+.012, 20), .028*sc, GOLD, FO, closed=True, n=6)
            F.sheet([ring_on(mix(el,wr,u), fd, r*sc, 20) for u, r in ((.44,.17),(.46,.212),(.60,.200),(.76,.178),(.78,.15))], 0x3a1c50, FO, SATIN, wrap=True)
            F.tube(ring_on(mix(sh,el,.60), ud, .225*sc, 20), .030*sc, GOLD, AR, closed=True, n=6)
            if pair: continue
            up = unit(A(s*.62,0,.78)); q0 = sh + A(s*.03,0,.05)
            for (o, r, col) in ((.18,.36,BRONZE),(.0,.41,GOLD)):
                z = q0 + ud*o; D = Clay().add(ball(z, (r,r,r*.86))).keep(lambda p, z=z: -((p-z)@up)+.05, .03).cut(ball(z-up*.09, r*.80), .015); F.clay(D, col, ('chest',AR), METAL, h=.042, ratio=.6, power=3)
                e1 = A(0,1,0); e2 = np.cross(up, e1); F.tube([z+up*.055+(math.cos(tau*j/26)*e1+math.sin(tau*j/26)*e2*.95)*r*.985 for j in range(26)], .026, SUN, ('chest',AR), closed=True, n=6); F.parts[-1]['power'] = 3
            for a, l in ((-.6,.42),(0,.70),(.6,.42)): d = unit(up + A(s*.1,a*1.2,0)); F.lock([q0+d*.34,q0+d*(.34+l*.5)+A(0,0,.05),q0+d*(.34+l)+A(-s*.10,0,.20)], .11, 0x2a1836, ('chest',AR), SATIN, flat=1, n=8, seg=4, face=A(0,1,0), tip=0xffc040, taper=lambda u: 1-u*.97); F.parts[-1]['power'] = 3
    capes = tuple(e[0] for e in ex if e[0][:4] == 'cape'); rows, cols = 14, 56; g = []  # robe torn into shadow
    for i in range(rows):
        u = i/(rows-1); row = []
        for j in range(cols):
            a = tau*j/cols; zig = abs(((a/tau*14) % 1)*2-1); r = mix(.46,.98,u**.8)*(1+.10*u*math.cos(a*7)); row.append(A(math.sin(a)*r, math.cos(a)*r*.82, mix(2.72,.18,u) + .75*u**3*zig))
        g.append(row)
    F.sheet(g, lambda V: mix(mix(rgb(0xff7a1a), rgb(DK), smooth(.25,1.0,V[:,2])[:,None]), rgb(0x3a1c58), smooth(1.1,2.6,V[:,2])[:,None]), ('hips','thighL','thighR','shinL','shinR'), wrap=True, power=3)
    for i in range(7):
        a = tau*i/7+.45*0; d = A(math.sin(a),math.cos(a)*.86,0); G = [[A(0,0,2.70-.16*q-.02*abs(w))+d*(.50+.035*q)+np.cross(unit(d),A(0,0,1))*w*(.15 if q < 6 else .0) for w in (-1,0,1)] for q in range(8)]
        F.sheet(G, lambda V: mix(rgb(0x180c28), rgb(0x4a2468), smooth(1.6,2.6,V[:,2])[:,None]), ('hips','thighL','thighR'), SATIN, power=3); F.tube([q[0] for q in G]+[G[-1][1]]+[q[2] for q in G[::-1]], .019, GOLD, ('hips','thighL','thighR'), n=5); F.parts[-1]['power'] = 3
    F.tube([A(math.sin(tau*j/30)*.50, math.cos(tau*j/30)*.42, 2.72) for j in range(30)], .075, 0x3a2030, 'hips', SATIN, closed=True, n=8)
    F.gem((0,.48,2.72), (.22,.20,.07), GOLD, 'hips', mat=METAL, n=12); F.gem((0,.55,2.72), (.10,.12,.06), HOT, 'hips', mat=GLOW, n=6)
    g = []; rows, cols = 13, 21
    for i in range(rows):
        u = i/(rows-1); w = mix(.72,1.35,u**.8); g.append([A(q*w, -.52-.45*u + .24*q*q*(1-u*.4) + .06*math.cos(q*9)*u, mix(4.12,.75,u) + .55*(abs(((q+1)*4) % 1 - .5)*2)*u**4) for q in np.linspace(-1,1,cols)])
    F.sheet(g, lambda V: mix(rgb(0xc8401a), rgb(0x1c0e2e), smooth(.9,2.0,V[:,2])[:,None]), ('chest',)+capes, power=3)
    # crescent glaive
    at = grip(J, 2.6); b = 'handR'; Y = A(0,1,0); Z = A(0,0,1)
    F.tube([at(-1.3), at(0), at(1.55)], [.045,.055,.050], 0x2a1836, b, SATIN, n=8, seg=3)
    for y in (-1.28,-.35,.35,1.0,1.5): F.tube(ring_on(at(y), Y, .066, 14), .022, GOLD, b, closed=True, n=5)
    F.lock([at(-1.3),at(-1.5),at(-1.75)], .07, SUN, b, METAL, flat=1, n=6, face=Z, taper=lambda u: 1-u*.97)
    N = 22; mid = at(2.05); rows = []
    for i in range(N):
        a = mix(-2.35, 2.35, i/(N-1)); w = .30*math.cos(a/2.35*pi/2)**.8+.004; d = Y*math.cos(a) + Z*math.sin(a); r = .62; t = .035*math.cos(a/2.35*pi/2)+.002
        rows.append([mid+d*(r+w*.55), mid+d*(r+w*.1)+A(t,0,0), mid+d*(r-w*.45), mid+d*(r+w*.1)-A(t,0,0)])
    rows = np.array(rows)
    for cols, col, mt in (([0,1],HOT,(.4,.85)),([3,0],HOT,(.4,.85)),([1,2],0x8a5ad8,(.8,.3)),([2,3],0x8a5ad8,(.8,.3))): F.sheet(rows[:, cols], col, b, mt)
    F.clay(Clay().add(ball(at(1.52), .12)), GOLD, b, METAL, h=.03, ratio=.6)
    for q in (-1, 1): F.gem(at(1.52)+A(q*.10,0,0), (.06,.08,.04), CR, b, facing=(q,0,0), mat=GLOW, n=6)
    return R, F

def noisy(c, r, seed, amp=.22):
    rnd = np.random.default_rng(seed); K = [(unit(rnd.normal(size=3))*rnd.uniform(1.2,3.4), rnd.uniform(0,6), rnd.uniform(.4,1)) for _ in range(9)]; f = ball(c, r); c = np.asarray(c, float)
    def g(p):
        q = (p-c)/np.max(r); return (f(p) + np.max(r)*amp*sum(w*np.sin(q@k*2+o) for k, o, w in K)/5)*.7
    m = np.max(r)*1.35; g.box = (c-m, c+m); return g
def props():
    """Scenery for the temple gate and the realm behind it."""
    out = []; ST, SH, LT = 0xb87a4a, 0x6e4030, 0xe0a870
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
