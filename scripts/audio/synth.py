"""Instruments and rooms for the score and sound effects. Everything is synthesised."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR = 44100
rng = np.random.default_rng(7)
TAU = 2*np.pi
def t_(d, sr=None): sr = sr or SR; return np.arange(int(d*sr))/sr
def noise(n): return rng.uniform(-1, 1, int(n))
def band(x, lo=None, hi=None, order=2, sr=SR):
    if lo and hi: s = butter(order, [lo, min(hi, sr*.49)], 'band', fs=sr, output='sos')
    elif lo: s = butter(order, lo, 'high', fs=sr, output='sos')
    else: s = butter(order, min(hi, sr*.49), 'low', fs=sr, output='sos')
    return sosfilt(s, x)
def env(n, a, r, sr=SR, curve=1.0):
    e = np.ones(n); A, R = max(1, int(a*sr)), max(1, int(r*sr))
    A, R = min(A, n), min(R, n); e[:A] *= np.linspace(0, 1, A)**curve; e[-R:] *= np.linspace(1, 0, R)**1.5; return e
def saw(f, n, sr=SR, phase=0):
    """Band limited sawtooth. f may glide."""
    f = np.broadcast_to(f, n); ph = np.cumsum(f)/sr + phase; p = ph % 1; dt = f/sr; y = 2*p-1
    k = p < dt; u = p[k]/dt[k]; y[k] -= u+u-u*u-1
    k = p > 1-dt; u = (p[k]-1)/dt[k]; y[k] -= u*u+u+u+1
    return y
def sweepfilter(x, freqs, q=1.2, sr=SR, block=256, kind='band'):
    """Time varying two pole filter (Chamberlin), run block by block."""
    out = np.empty_like(x); lo = bd = 0.0; f = 2*np.sin(np.pi*np.minimum(np.interp(np.arange(0, len(x), block), np.linspace(0, len(x), len(freqs)), freqs), sr*.16)/sr)
    from math import isfinite
    for b, g in enumerate(f):
        seg = x[b*block:(b+1)*block]; o = np.empty(len(seg))
        for i, v in enumerate(seg):
            lo += g*bd; hi = v - lo - bd/q; bd += g*hi; o[i] = bd if kind == 'band' else lo if kind == 'low' else hi
        out[b*block:b*block+len(seg)] = o
    return out

# ---- instruments, each returns a mono note
def pluck(f, d, bright=.5, decay=.996, jawari=0.0):
    n = int(d*SR); N = SR/f; I = int(N-.5); fr = N-.5-I; ex = noise(I+2); ex = band(np.r_[ex, np.zeros(64)], hi=1500+9000*bright, order=1)
    x = np.zeros(n); m = min(n, len(ex)); x[:m] = ex[:m]
    a = np.zeros(I+3); a[0] = 1; g = decay; a[I] = -g*.5*(1-fr); a[I+1] = -g*.5; a[I+2] = -g*.5*fr
    y = lfilter([1], a, x)
    if jawari: y = y + jawari*band(np.tanh(6*y)*np.abs(y), lo=1800, hi=7000, order=1)
    return y*env(n, .001, min(.12, d*.3))*.55
def santoor(f, d, v=1):
    t = t_(d); y = sum(a*np.sin(TAU*f*r*t+p)*np.exp(-t*k) for r, a, k, p in ((1,1,3.2,0),(2.003,.55,4.6,1),(3.01,.30,6.5,2),(4.03,.18,9,.5),(5.4,.10,13,1),(8.2,.05,22,0)))
    s = np.sin(TAU*f*1.0025*t)*np.exp(-t*3.6)*.6; k = band(noise(len(t)), lo=2500, hi=8000)*np.exp(-t*160)*.5
    return (y+s+k*v)*env(len(t), .001, .05)*.38
def flute(f0, f1, d, v=1, glide=.07):
    n = int(d*SR); t = t_(d)[:n]; f = f0+(f1-f0)*np.clip(t/glide, 0, 1)**.6; vib = 1+.0085*np.sin(TAU*5.2*t+1)*np.clip((t-.28)/.4, 0, 1)
    ph = np.cumsum(f*vib)/SR*TAU; e = env(n, .055, .10)*(1+.10*np.sin(TAU*5.2*t)*np.clip((t-.3)/.4, 0, 1))
    y = np.sin(ph)+.32*np.sin(2*ph+.4)+.14*np.sin(3*ph)+.05*np.sin(4*ph); br = band(noise(n), lo=f1*.9, hi=min(9000, f1*4), order=1)*(.10+.25*np.exp(-t*18))
    return (y*.5+br)*e*v*.6
def strings(f, d, a=.25, r=.4, bright=2600, voices=5):
    n = int(d*SR); y = sum(saw(f*(1+c)*(1+.003*np.sin(TAU*(4.7+i*.3)*t_(d)[:n]+i)), n, phase=rng.random()) for i, c in enumerate(np.linspace(-.006, .006, voices)))/voices
    return band(band(y, hi=bright, order=2), lo=90, order=1)*env(n, a, r)*.55
def brass(f, d, v=1):
    n = int(d*SR); t = t_(d)[:n]; y = sum(saw(f*(1+c), n, phase=rng.random()) for c in (-.004, .003, 0))/3; e = np.clip(t/.05, 0, 1)*np.exp(-t*.5)
    dark, lit = band(y, hi=700, order=2), band(y, hi=2600, order=2); return (dark*(1-e*.75)+lit*e*.9)*env(n, .025, .12)*v*.75
def choir(f, d, a=.3, r=.5, vowel=0):
    n = int(d*SR); t = t_(d)[:n]; y = sum(saw(f*(1+c)*(1+.006*np.sin(TAU*(4.6+i*.4)*t+i*2)), n, phase=rng.random()) for i, c in enumerate((-.011, -.004, .003, .010)))/4
    F = ((730,1090,2440),(570,840,2410),(300,870,2240))[vowel]; return sum(band(y, lo=c*.86, hi=c*1.16, order=1)*g for c, g in zip(F, (1,.6,.28)))*env(n, a, r)*1.5+band(noise(n), lo=2500, hi=6000)*env(n, a, r)*.012
def boom(f=58, d=.9, v=1, drop=2.2, hard=.5):
    t = t_(d); ph = np.cumsum(f*(1+(drop-1)*np.exp(-t*26)))/SR*TAU; return (np.sin(ph)*np.exp(-t*(4.2/d))+.35*np.sin(1.59*ph)*np.exp(-t*9)+hard*band(noise(len(t)), lo=150, hi=2600, order=1)*np.exp(-t*48))*v*env(len(t), .001, .06)
def tabla(kind, v=1):
    if kind == 'ge': t = t_(.45); ph = np.cumsum(82+34*np.exp(-((t-.10)/.07)**2)+40*np.exp(-t*50))/SR*TAU; return (np.sin(ph)*np.exp(-t*7)+.2*band(noise(len(t)), hi=900)*np.exp(-t*70))*v
    if kind == 'na': t = t_(.30); f = 392; return (sum(a*np.sin(TAU*f*r*t)*np.exp(-t*k) for r, a, k in ((1,.25,26),(2,1,15),(3,.6,19),(4,.25,28)))*.6+band(noise(len(t)), lo=2500)*np.exp(-t*190)*.5)*v*.7
    if kind == 'tin': t = t_(.5); f = 294; return (sum(a*np.sin(TAU*f*r*t)*np.exp(-t*k) for r, a, k in ((1,1,8),(2,.4,12),(3,.2,18)))*.6+band(noise(len(t)), lo=2000)*np.exp(-t*220)*.3)*v*.7
    t = t_(.09); return band(noise(len(t)), lo=700, hi=4200, order=1)*np.exp(-t*62)*v*.9
def dhol(v=1, low=True):
    if low: return boom(74, .42, v, 1.8, .8)
    t = t_(.16); return (np.sin(TAU*330*t)*np.exp(-t*42)*.5+band(noise(len(t)), lo=900, hi=5200, order=1)*np.exp(-t*46))*v
def shaker(v=1, d=.07): t = t_(d); return band(noise(len(t)), lo=5200, order=2)*np.sin(np.pi*np.clip(t/d, 0, 1))**1.5*v*.4
def cymbal(d=2.2, v=1, swell=False): t = t_(d); y = band(noise(len(t)), lo=3600, order=1); return y*(np.clip(t/d, 0, 1)**3 if swell else np.exp(-t*2.4))*v*.5*env(len(t), .001, .03)
def bell(f, d, v=1): t = t_(d); return sum(a*np.sin(TAU*f*r*t+r)*np.exp(-t*k/d) for r, a, k in ((.5,.5,3),(1,1,4),(1.19,.5,5),(1.5,.35,6),(2,.55,6.5),(2.74,.3,9),(3.76,.2,12),(5.1,.1,18)))*v*.35*env(len(t), .002, .1)

class Mix:
    """A circular stereo buffer. Tails wrap round, so the loop point cannot be heard."""
    def __init__(self, seconds, loop=True, tail=0): self.n = int(round(seconds*SR)); self.loop = loop; self.dry = np.zeros((2, self.n+int(tail*SR))); self.wet = np.zeros_like(self.dry)
    def add(self, y, at, gain=1, pan=0, send=.25):
        i = int(round(at*SR)); L, R = np.cos((pan+1)*np.pi/4), np.sin((pan+1)*np.pi/4); N = self.dry.shape[1]
        idx = np.arange(i, i+len(y)); keep = slice(None) if self.loop else (idx < N) & (idx >= 0); idx = idx % N if self.loop else idx[keep]; y = y if self.loop else y[keep]
        for ch, g in ((0, L), (1, R)): np.add.at(self.dry[ch], idx, y*gain*g); np.add.at(self.wet[ch], idx, y*gain*g*send)
    def render(self, room=2.4, level=1.0, loud=.16, bass=1.0, air=0.0):
        n = int(room*SR); t = np.arange(n)/SR; out = self.dry.copy(); N = self.dry.shape[1]
        for ch in (0, 1):
            ir = band(noise(n), lo=180, hi=6500, order=1)*np.exp(-t*6.9/room)*np.clip(t/.012, 0, 1); ir /= np.sqrt((ir**2).sum())
            y = fftconvolve(self.wet[ch], ir); w = np.zeros(N)
            if self.loop:
                for k in range(0, len(y), N): s = y[k:k+N]; w[:len(s)] += s
            else: w = y[:N]
            out[ch] += w*level
        # Balance in the frequency domain, which keeps a loop perfectly circular.
        f = np.fft.rfftfreq(N, 1/SR); shelf = bass+(1-bass)/(1+(135/np.maximum(f, 1))**4); shelf *= 1/(1+(34/np.maximum(f, 1))**6); shelf *= 1+air/(1+(2200/np.maximum(f, 1))**2)
        out = np.fft.irfft(np.fft.rfft(out, axis=1)*shelf, N, axis=1)
        rms = np.sqrt((out**2).mean()); return np.tanh(out*loud/max(rms, 1e-6)*1.05)/1.02
