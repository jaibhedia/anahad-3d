"""Archived prototype score. uv run --with numpy --with scipy scripts/audio/score.py   (needs ffmpeg)
One hero theme runs through every piece: on flute in the menu, on brass against the King
and with full choir against the Eclipse. The valley and battle tracks share bars and key,
so the game can fade between them mid phrase."""
import numpy as np, subprocess, sys, wave
from pathlib import Path
from synth import *
SA = 146.83  # D
YAMAN = [0,2,4,6,7,9,11]; BHAIRAV = [0,1,4,5,7,8,11]; BHUPALI = [0,2,4,7,9]
def hz(semi, octave=0): return SA*2**(octave+semi/12)
def deg(scale, k): return scale[k % len(scale)] + 12*(k//len(scale))
# (scale degree, beats). Degree 7 is the upper tonic.
THEME = [(4,2),(5,1),(6,1),(7,3),(6,1),(5,2),(4,1),(3,1),(4,4),(2,2),(3,1),(4,1),(5,3),(4,1),(3,2),(2,1),(1,1),(0,4)]
def theme(m, play, scale, start, beat, octave=1, repeat=1):
    t = start; last = None
    for k, b in THEME*repeat:
        f = hz(deg(scale, k), octave); play(m, last or f, f, t, b*beat); last = f; t += b*beat
def tanpura(m, length, beat, gain=.30, every=4):
    order = [(7,-1),(12,-1),(12,-1),(0,-1)]
    for i, at in enumerate(np.arange(0, length-1e-6, every*beat/4*2)): s, o = order[i % 4]; m.add(pluck(hz(s, o), 3.4, .35, .9985, .55), at, gain, [-.5,.2,.5,-.1][i % 4], .35)

def menu():
    beat = 60/76; L = 64*beat; m = Mix(L); tanpura(m, L, beat, .34)
    chords = [[0,4,7],[0,4,7],[2,6,9],[0,4,7],[-3,0,4],[2,6,9],[-5,-1,2],[0,4,7]]*2
    for i, c in enumerate(chords):
        for j, s in enumerate(c+[c[0]-12]): m.add(strings(hz(s, 0), 4*beat+.6, .7, .9, 1500 if i < 8 else 2300), i*4*beat, .15 if i < 8 else .20, (j-1.5)*.4, .5)
        if i >= 8:
            for j, s in enumerate(c): m.add(choir(hz(s, 1), 4*beat+.4, .8, .9, 0), i*4*beat, .11, (j-1)*.6, .7)
        for j in range(8): s = (c+[c[0]+12,c[1]+12])[[0,1,2,3,4,3,2,1][j]]; m.add(santoor(hz(s, 1), 1.6), (i*4+j*.5)*beat, .085 if i < 8 else .11, .55*np.sin(j), .5)
    theme(m, lambda m, a, f, t, d: m.add(flute(a, f, d+.08), t, .30, -.12, .55), YAMAN, 0, beat)
    theme(m, lambda m, a, f, t, d: (m.add(flute(a, f, d+.08), t, .26, -.2, .55), m.add(strings(f, d+.25, .12, .3, 3200), t, .17, .25, .5), m.add(brass(f/2, d+.05, .6), t, .13, 0, .45)), YAMAN, 32*beat, beat)
    for bar in range(8, 16):
        for b, v in ((0,1),(2.5,.5),(3,.7)): m.add(boom(55, 1.1, v), (bar*4+b)*beat, .42, 0, .3)
        for b in (1,2,3.5): m.add(tabla('na', .6), (bar*4+b)*beat, .16, .3, .3)
    m.add(cymbal(4*beat, 1, True), 28*beat, .16, 0, .6); m.add(bell(hz(0, 1), 6), 0, .22, 0, .8); m.add(bell(hz(0, 1), 6), 32*beat, .26, 0, .8)
    return m.render(3.2, .95, .125, .8, .5)

BEAT = 60/118; BARS = 16
def valley():
    beat = BEAT; L = BARS*4*beat; m = Mix(L); tanpura(m, L, beat, .28, 4)
    line = [0,2,4,2,3,2,1,2, 0,2,4,5,4,2,3,1]
    for bar in range(BARS):
        root = [0,0,3,0,1,3,4,0][bar % 8]
        for j in range(8):
            if (j+bar) % 5 == 4: continue
            m.add(santoor(hz(deg(BHUPALI, line[(j+bar*8) % 16]+[0,0,1,0,2,1,0,0][bar % 8]), 1), 1.4), (bar*4+j*.5)*beat, .15*(1 if j % 4 == 0 else .7), .5*np.sin(bar+j*1.3), .45)
        for s in (0, 7): m.add(strings(hz(deg(BHUPALI, root)+s, -1), 4*beat+.5, .5, .6, 1100), bar*4*beat, .13, .3 if s else -.3, .4)
        for b, k, v in ((0,'ge',.8),(1,'na',.5),(1.5,'te',.4),(2,'na',.7),(2.5,'ge',.5),(3,'na',.5),(3.5,'te',.45)): m.add(tabla(k, v), (bar*4+b)*beat, .24, .15 if k == 'ge' else -.2, .25)
    phrase = [(5,1.5),(4,.5),(2,2),(3,1),(4,1),(5,4),(7,1.5),(6,.5),(5,1),(4,1),(2,1),(3,1),(1,1),(0,3)]
    for start in (8, 40):
        t = start; last = None
        for k, b in phrase: f = hz(deg(BHUPALI, k), 1); m.add(flute(last or f, f, b*beat+.05), t*beat, .24, -.25, .6); last = f; t += b
    return m.render(2.6, .8, .10, 1, .4)
def battle():
    beat = BEAT; L = BARS*4*beat; m = Mix(L)
    ost = [0,0,3,0,2,0,3,4, 0,0,4,3,2,1,2,1]; roots = [0,0,3,0,5,3,4,0]
    for bar in range(BARS):
        r = deg(BHUPALI, 0) if bar % 8 in (0,1,3,7) else {2:7,4:9,5:5,6:7}[bar % 8]
        for j in range(16):
            s = deg(BHUPALI, ost[j]); ac = 1 if j % 4 == 0 else .62
            m.add(strings(hz(s, 0), beat*.23, .008, .06, 3400, 4), (bar*4+j*.25)*beat, .26*ac, -.35, .22)
            if j % 2 == 0: m.add(strings(hz(r, -1), beat*.42, .01, .08, 1500, 3), (bar*4+j*.25)*beat, .30*ac, .3, .2)
            m.add(shaker(ac), (bar*4+j*.25)*beat, .10, .5, .1)
        for b, v in ((0,1),(.75,.6),(1.5,.85),(2.5,.7),(3,.9)): m.add(dhol(v), (bar*4+b)*beat, .50, 0, .15)
        for b, v in ((1,.9),(1.75,.4),(2.25,.5),(3,.8),(3.5,.55),(3.75,.6)): m.add(dhol(v, False), (bar*4+b)*beat, .20, -.15, .2)
        if bar % 8 == 7:
            for j in range(8): m.add(boom(73.4*2**(j/12), .4, .5+j*.07), (bar*4+2+j*.25)*beat, .36, (j-4)*.12, .25)
        if bar % 4 == 0: m.add(cymbal(2.2), bar*4*beat, .13, .3, .5); m.add(boom(36.7, 1.5, 1), bar*4*beat, .5, 0, .4)
    for bar, k, b in ((0,0,3),(0,4,1),(2,4,4),(4,5,3),(4,4,1),(6,3,2),(6,2,2),(8,0,3),(8,4,1),(10,7,4),(12,5,3),(12,7,1),(14,4,4)):
        off = {(0,4):3,(4,4):3,(6,2):2,(8,4):3,(12,7):3}.get((bar,k), 0)
        for s, g in ((0,.24),(-12,.18)): m.add(brass(hz(deg(YAMAN, k)+s, 0), b*beat), (bar*4+off)*beat, g, .1, .35)
    return m.render(1.5, .6, .135, .36, .7)

def dark(bpm, bars, final):
    beat = 60/bpm; L = bars*4*beat; m = Mix(L); riff = [0,0,1,0,0,2,1,0,0,0,1,0,4,3,2,1]
    prog = [0,0,1,0,3,1,4,0]
    for bar in range(bars):
        hero = final and 16 <= bar % 32 < 32; sc = YAMAN if hero else BHAIRAV; r = deg(sc, prog[bar % 8]); big = bar % 16 >= 8
        for j in range(16):
            ac = 1 if j % 4 == 0 else .75 if j % 4 == 3 else .55
            m.add(strings(hz(deg(sc, riff[j])+(r if j % 8 < 4 else 0), 0), beat*.22, .006, .05, 3800, 4), (bar*4+j*.25)*beat, .24*ac, -.4, .2)
            m.add(strings(hz(r, -1), beat*.22, .006, .05, 1300, 3), (bar*4+j*.25)*beat, .30*ac, .3, .15)
            if big and j % 2 == 0: m.add(pluck(hz(deg(sc, riff[(j+3) % 16]+7), 0), .5, .8, .992, .8), (bar*4+j*.25)*beat, .26, .45, .3)
        for b, v in ((0,1),(.75,.7),(1.5,.8),(2,.95),(2.75,.65),(3.25,.75)): m.add(boom(55, .6, v, 1.8, .9), (bar*4+b)*beat, .52, 0, .22)
        for b, v in ((1,1),(2.5,.5),(3,1),(3.5,.6),(3.75,.7)): m.add(dhol(v, False), (bar*4+b)*beat, .24, .1, .25)
        for j in range(8): m.add(shaker(.9 if j % 2 else .5), (bar*4+j*.5)*beat, .12, -.5, .1)
        ch = [0,4,7] if hero and bar % 8 in (0,1,3,7) else [2,6,9] if hero and bar % 8 in (2,5) else [-3,0,4] if hero and bar % 8 == 4 else [-5,-1,2] if hero else [r,r+(4 if prog[bar % 8] in (0,3) else 3),r+7]
        if big or final:
            for j, s in enumerate(ch): m.add(choir(hz(s, 1), 4*beat+.2, .12, .35, 0 if hero else 1), bar*4*beat, .15 if big else .10, (j-1)*.6, .55)
        if bar % 4 == 0: m.add(cymbal(2.4), bar*4*beat, .15, -.3, .5); m.add(boom(36.7, 2, 1.1, 2.6, .8), bar*4*beat, .55, 0, .5)
        if bar % 8 == 7: m.add(cymbal(4*beat, 1, True), bar*4*beat, .16, 0, .4); [m.add(boom(73.4*2**(j/12), .35, .55+j*.05), (bar*4+2+j*.25)*beat, .38, (j-4)*.14, .25) for j in range(8)]
    horn = lambda m, a, f, t, d: (m.add(brass(f, d+.04), t, .26, .12, .4), m.add(brass(f/2, d+.04), t, .22, -.12, .35))
    if final:
        theme(m, horn, BHAIRAV, 32*beat, beat, 0)
        full = lambda m, a, f, t, d: (horn(m, a, f, t, d), m.add(strings(f*2, d+.2, .05, .25, 4200), t, .20, .3, .45), m.add(choir(f*2, d+.15, .06, .25, 0), t, .22, 0, .6), m.add(flute(a*2, f*2, d+.05), t, .12, -.4, .5))
        theme(m, full, YAMAN, 64*beat, beat, 0, 2 if bars >= 32 else 1)
    else: theme(m, horn, BHAIRAV, 32*beat, beat, 0)
    return m.render(2.0, .7, .145, .30, .8)
def sting(good):
    m = Mix(7 if good else 5.5, False); b = .42
    if good:
        for k, at, d in ((4,0,1),(5,1,.5),(6,1.5,.5),(7,2,6)):
            f = hz(deg(YAMAN, k), 0); m.add(brass(f, d*b+.1), at*b, .34, .1, .4); m.add(strings(f*2, d*b+.4, .04, 1), at*b, .26, -.2, .5); m.add(flute(f*2, f*2, d*b+.2), at*b, .16, .4, .6)
        for j, s in enumerate((0,4,7,12)): m.add(choir(hz(s, 1), 4, .1, 1.8), 2*b, .16, (j-1.5)*.4, .7); m.add(strings(hz(s, -1), 4, .05, 1.8), 2*b, .24, (j-1.5)*.4, .5)
        for at, v in ((0,.7),(1,.6),(1.5,.7),(2,1.2)): m.add(boom(55, 1.6, v), at*b, .55, 0, .4)
        m.add(cymbal(3.5), 2*b, .24, 0, .6); [m.add(santoor(hz(deg(BHUPALI, j), 1), 1.6), (2+j*.22)*b, .16, np.sin(j)*.6, .6) for j in range(12)]; m.add(bell(hz(0, 1), 4), 2*b, .3, 0, .7)
    else:
        for k, at in ((4,0),(3,1.2),(1,2.4),(0,3.8)): f = hz(deg(BHAIRAV, k), 0); m.add(strings(f, 2.2, .1, 1), at*b*1.2, .30, -.2, .6); m.add(flute(f*2, f*2, 1.1), at*b*1.2, .16, .2, .7); m.add(brass(f/2, 1.0, .6), at*b*1.2, .16, 0, .5)
        m.add(boom(36.7, 2.2, 1), 3.8*b*1.2, .6, 0, .5); m.add(bell(hz(0, 0), 4), 3.8*b*1.2, .25, 0, .7)
    return m.render(2.8, .8, .12, .5, .4)

PAD = .25  # decoders add silence, so loops carry a little of themselves on both ends
def save(name, y, loop, rate='112k'):
    Path('dist/legacy-music').mkdir(parents=True, exist_ok=True)
    if loop: k = int(PAD*SR); y = np.concatenate([y[:, -k:], y, y[:, :k]], 1)
    wav = Path('/tmp')/f'veer-{name}.wav'; w = wave.open(str(wav), 'wb'); w.setparams((2, 2, SR, 0, 'NONE', '')); w.writeframes((np.clip(y, -1, 1)*32000).astype('<i2').T.tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(wav),'-c:a','libmp3lame','-b:a',rate,f'dist/legacy-music/{name}.mp3'], check=True); wav.unlink()
    print(name, round(y.shape[1]/SR, 3), 's  peak', round(float(np.abs(y).max()), 3), ' rms', round(float(np.sqrt((y**2).mean())), 3), Path(f'dist/legacy-music/{name}.mp3').stat().st_size)
if __name__ == '__main__':
    pick = sys.argv[1:]
    for name, make, loop in (('menu',menu,1),('valley',valley,1),('battle',battle,1),('king',lambda: dark(146, 16, False),1),('eclipse',lambda: dark(158, 32, True),1),('victory',lambda: sting(True),0),('defeat',lambda: sting(False),0)):
        if not pick or name in pick: save(name, make(), loop)
