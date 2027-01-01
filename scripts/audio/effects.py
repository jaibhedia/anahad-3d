"""New sound effects, layered with the CC0 recordings. uv run --with numpy --with scipy scripts/audio/effects.py"""
import numpy as np, wave, sys
from pathlib import Path
import synth; synth.SR = 32000
from synth import *
from synth import t_ as _t
SR = 32000
t_ = lambda d: _t(d, SR)
def bp(x, lo=None, hi=None, order=2): return band(x, lo, hi, order, SR)
def sweep(d, freqs, q=1.4, kind='band', src=None): return sweepfilter(src if src is not None else noise(d*SR), freqs, q, SR, 64, kind)
def tone(d, f0, f1, k=0, shape=1): t = t_(d); f = f0*(f1/f0)**(t/d)**shape if False else f0*(f1/f0)**((t/d)**shape); return np.sin(np.cumsum(f)/SR*TAU)*np.exp(-t*k)
def e(d, a, r): return env(int(d*SR), a, r, SR)
def growl(d, f0, f1, formants, rough=.6, breath=.3, grit=3, seed=0):
    """A voice: a jittery reed through gliding mouth shapes."""
    r = np.random.default_rng(seed); n = int(d*SR); t = t_(d); jit = np.interp(t, np.linspace(0, d, int(d*38)+2), r.normal(0, .045, int(d*38)+2)); f = np.interp(t, np.linspace(0, d, len(f1)), np.array(f1)*f0)*(1+jit)
    s = saw(f, n, SR)+.7*saw(f*.5, n, SR); s *= 1-rough*.5*(1+np.sin(np.cumsum(f*.25)/SR*TAU)); s += breath*r.uniform(-1, 1, n)*(.5+.5*np.abs(s)); y = 0
    for k, path in enumerate(formants): y = y+sweepfilter(s, path, 5 if k else 3.5, SR, 64)*[1,.8,.45][k]
    return np.tanh(y*grit/np.abs(y).max())
def room(y, d=.9, mix=.3, lo=200, hi=5000): n = int(d*SR); ir = bp(noise(n), lo, hi, 1)*np.exp(-np.arange(n)/SR*6.9/d); ir /= np.sqrt((ir**2).sum()); return np.r_[y, np.zeros(n)] + mix*fftconvolve(np.r_[y, np.zeros(1)], ir)[:len(y)+n]
def pad(*ys): n = max(map(len, ys)); return sum(np.r_[y, np.zeros(n-len(y))] for y in ys)
def late(y, s): return np.r_[np.zeros(int(s*SR)), y]
def loopable(y, x=.25): k = int(x*SR); w = np.linspace(0, 1, k); y[:k] = y[:k]*np.sqrt(w)+y[-k:]*np.sqrt(1-w); return y[:-k]
S = {}
S['stepA'] = bp(noise(.09*SR), 250, 2600, 1)*np.exp(-t_(.09)*52)+tone(.09, 120, 60, 45)*.7
S['stepB'] = bp(noise(.10*SR), 180, 1900, 1)*np.exp(-t_(.10)*44)+tone(.10, 100, 52, 40)*.8
S['cutA'] = sweep(.26, [500,2600,5200,1800], 1.6)*e(.26, .06, .14); S['cutB'] = sweep(.26, [900,4200,3000,900], 1.6)*e(.26, .05, .15)
S['cutC'] = sweep(.44, [300,1400,3600,4200,1600,500], 1.3)*e(.44, .12, .2)*(1+.4*np.sin(TAU*13*t_(.44)))
S['smack'] = pad(bp(noise(.16*SR), 400, 5200, 1)*np.exp(-t_(.16)*42), tone(.2, 210, 70, 22)*1.1, late(bp(noise(.05*SR), 1800, 7000)*np.exp(-t_(.05)*70)*.6, .012))
S['crunch'] = pad(bp(noise(.4*SR), 90, 3600, 1)*np.exp(-t_(.4)*14), tone(.5, 150, 38, 8)*1.5, late(bp(noise(.16*SR), 900, 6500)*np.exp(-t_(.16)*30)*.7, .03))
S['shoot'] = pad(tone(.34, 1500, 160, 9, .6)*.7, saw(700*np.exp(-t_(.3)*9)+90, int(.3*SR), SR)*np.exp(-t_(.3)*12)*.3, sweep(.3, [5200,900], 1.2)*np.exp(-t_(.3)*12))
boomy = lambda d, k: pad(sweep(d, [3800,900,260,120], .9, 'low')*np.exp(-t_(d)*k)*1.6, tone(d, 120, 30, k*.8)*1.5, bp(noise(d*SR), 1500, 7000)*np.exp(-t_(d)*k*4)*.6)
S['explode'] = np.tanh(1.6*boomy(1.0, 5)); S['quake'] = np.tanh(1.8*pad(boomy(1.6, 3.2), late(boomy(1.0, 5)*.6, .09)))
t = t_(1.7); S['thunder'] = np.tanh(1.7*pad(bp(noise(.09*SR), 1200, 9000, 1)*np.exp(-t_(.09)*26)*1.5, late(bp(noise(.06*SR), 2000, 9000, 1)*np.exp(-t_(.06)*40), .07), sweep(1.7, [2600,700,300,150,90], .8, 'low')*np.exp(-t*2.6)*(.7+.5*np.interp(t, np.linspace(0,1.7,40), np.random.default_rng(3).random(40)))*2))
def humming(d, f, rich): t = t_(d); return sum(saw(f*r*(1+.004*np.sin(TAU*k*t)), len(t), SR)*a for r, a, k in ((1,.5,5),(1.5,.3,7),(2.01,.35,9),(3.02,.2*rich,11)))
S['beamloop'] = loopable(np.tanh(1.4*(sweep(1.5, [900,2200,1300,2600,900], 1.2, 'band', humming(1.5, 110, 1.6))+sweep(1.5, [3000,4600,3000], 1.4)*.35+np.sin(TAU*55*t_(1.5))*.7)))
S['chargeup'] = pad(sweep(1.0, [300,900,2600,5600], 2.2)*np.linspace(0,1,SR)**1.4, tone(1.0, 110, 660, 0, 1.4)*np.linspace(0,1,SR)**1.2*.5, saw(np.linspace(55,220,SR), SR, SR)*np.linspace(0,1,SR)**2*.16)*e(1.0, .02, .04)
S['ready'] = pad(bell(880, 1.0), late(bell(1320, 1.0), .05), tone(.3, 1800, 3600, 9)*.25)
g = t_(1.25); S['gate'] = pad(sweep(1.25, [150,400,1100,500,180], 1.8)*np.sin(np.pi*np.clip(g/1.25,0,1))**.8*1.2, np.sin(np.cumsum(92-40*g+9*np.sin(TAU*6*g))/SR*TAU)*np.sin(np.pi*g/1.25)*.8, growl(1.2, 60, [1,.8,.7], ([300,500,250],[900,700,600]), .8, .6, 2, 5)*np.sin(np.pi*t_(1.2)/1.2)*.35)
S['impA'] = growl(.34, 260, [1,1.9,1.3], ([600,1100,500],[1700,2600,1500],[3200,3600,3000]), .5, .4, 3, 1)*e(.34, .02, .14); S['impB'] = growl(.28, 310, [1.3,1.8,.9], ([500,1300,700],[2200,2800,1600],[3400,3800,3000]), .5, .4, 3, 2)*e(.28, .02, .12)
S['impDie'] = growl(.6, 330, [1.7,1.2,.5], ([1100,800,400],[2700,1900,1200],[3600,3200,2600]), .6, .5, 3, 3)*e(.6, .02, .35)
S['bruteA'] = growl(.75, 82, [1,1.35,.8], ([350,720,380],[900,1300,800],[2300,2500,2200]), .8, .5, 4, 4)*e(.75, .04, .3); S['bruteDie'] = growl(1.1, 88, [1.4,1,.45], ([750,520,280],[1250,950,650],[2400,2200,2000]), .85, .6, 4, 5)*e(1.1, .03, .6)
S['casterA'] = pad(growl(.7, 150, [1,1.2,1], ([400,650,350],[1800,1500,2000],[3000,3300,3000]), .3, 1.6, 1.6, 6)*e(.7, .15, .35)*.8, sweep(.7, [2500,4200,2600], 2)*e(.7, .2, .35)*.4)
S['kingRoar'] = room(growl(1.5, 62, [1,1.5,1.3,.75], ([350,800,640,300],[900,1350,1150,700],[2300,2600,2400,2100]), .85, .55, 5, 7)*e(1.5, .08, .6), 1.3, .5)
S['grahanRoar'] = room(pad(growl(2.0, 46, [1,1.6,1.4,1.1,.6], ([300,760,700,500,260],[850,1300,1200,900,600],[2200,2700,2500,2200,2000]), .9, .6, 6, 8), growl(2.0, 93, [1,1.5,1.45,1.0,.6], ([500,1100,900,600,400],[1500,2100,1900,1500,1100]), .7, .5, 3, 9)*.5)*e(2.0, .12, .8), 2.0, .7)
S['orbfire'] = pad(tone(.4, 260, 700, 6)*.6, tone(.4, 390, 1050, 7)*.35, sweep(.4, [600,2600,900], 3)*np.exp(-t_(.4)*7)); S['orbpop'] = pad(tone(.3, 900, 180, 12)*.7, sweep(.3, [3800,700], 1.4)*np.exp(-t_(.3)*14))
S['parry'] = pad(sum(np.sin(TAU*f*t_(.9)+f)*np.exp(-t_(.9)*k)*a for f, k, a in ((2093,7,.6),(3322,9,.5),(4711,13,.35),(6240,18,.2),(1410,6,.3))), bp(noise(.05*SR), 3000)*np.exp(-t_(.05)*90))
D5 = 587.33; S['heal'] = room(pad(*[late(bell(D5*2**(s/12), .9)*.8, .07*i) for i, s in enumerate((0,4,7,12,16,19,24))], sweep(1.1, [600,2600,5200], 2)*np.sin(np.pi*t_(1.1)/1.1)*.25), 1.1, .5)
S['stone'] = pad(sweep(.8, [180,420,260], 1.2)*e(.8, .05, .4)*(1+.6*np.sin(TAU*27*t_(.8))), tone(.9, 95, 48, 5)*1.3, late(bell(196, 1.3)*.9, .12))
S['sunburst'] = np.tanh(1.4*room(pad(late(boomy(1.4, 3.6), .10)*1.0, sweep(.5, [400,5200], 2)*np.linspace(0,1,int(.5*SR))**2, *[late(bell(D5*2**(s/12)/2, 1.8)*.7, .1) for s in (0,7,12,16)]), 1.5, .5))
p = t_(3.0); S['portalopen'] = np.tanh(1.3*room(pad(sweep(3.0, [90,300,900,2600,700], 1.6)*np.interp(p,[0,2.0,2.2,3],[0,1,.7,0])*1.3, humming(3.0, 36.7, .8)*np.interp(p,[0,2,3],[0,.7,0]), late(boomy(1.0, 4), 2.0)*1.2, late(bell(146.83, 2.6), 2.0)), 1.8, .5))
S['portalloop'] = loopable(sweep(4.5, [300,700,420,900,300], 2.2)*.7+humming(4.5, 73.4, .5)*.28*(.7+.3*np.sin(TAU*.444*t_(4.5)))+np.sin(TAU*36.7*t_(4.5))*.5, .5)
w = t_(2.3); S['warp'] = np.tanh(1.3*pad(sweep(2.3, [200,900,4200,5400,600,150], 1.6)*np.interp(w,[0,1.5,1.7,2.3],[0,1,1,0])*1.4, tone(2.3, 60, 900, 0, 2.2)*np.interp(w,[0,1.6,1.75,2.3],[0,.5,0,0]), late(boomy(.7, 6), 1.6)))
S['uimove'] = tone(.05, 1500, 1150, 60)*.5; S['uiok'] = pad(bell(D5, .5)*.7, late(bell(D5*1.5, .6)*.7, .06), tone(.05, 420, 260, 50)*.6); S['uiback'] = pad(tone(.12, 620, 380, 24)*.5, bell(D5*.75, .35)*.3)
S['right'] = room(pad(*[late(bell(D5*2**(s/12), 1.0)*.8, .09*i) for i, s in enumerate((0,4,7,12))]), .8, .4); S['wrong'] = pad(tone(.35, 230, 150, 9), tone(.35, 236, 148, 9)*.6)
S['heart'] = pad(tone(.16, 72, 44, 20), late(tone(.2, 62, 40, 20)*.8, .17)); S['gong'] = room(pad(bell(73.4, 4.0), bell(110, 3.4)*.5), 2.0, .6)
S['hurtA'] = growl(.24, 300, [1.1,1.4,.9], ([700,900,600],[1300,1500,1100],[2700,2900,2600]), .1, .25, 1.6, 11)*e(.24, .01, .12); S['effortA'] = growl(.2, 270, [1,1.3,1], ([650,850,600],[1200,1400,1100],[2700,2900,2600]), .08, .35, 1.4, 12)*e(.2, .02, .12); S['effortB'] = growl(.34, 255, [1,1.5,1.1], ([600,950,700],[1150,1500,1150],[2700,2900,2600]), .08, .3, 1.5, 13)*e(.34, .03, .18)
if __name__ == '__main__':
    # Legacy sound experiments must never overwrite the mastered ElevenLabs bank.
    out = Path('dist/legacy-sounds'); out.mkdir(parents=True, exist_ok=True); total = 0
    for name, y in S.items():
        assert np.isfinite(y).all(), name
        y = y-np.mean(y); y = y/np.abs(y).max()*.92; k = int(.004*SR)
        if not name.endswith('loop'): y[-k*3:] *= np.linspace(1, 0, k*3)
        f = wave.open(str(out/f'{name}.wav'), 'wb'); f.setparams((1, 2, SR, 0, 'NONE', '')); f.writeframes((y*32000).astype('<i2').tobytes()); f.close(); total += len(y)*2
    print(len(S), 'effects', total, 'bytes')
