/* Klänge: alles live mit WebAudio erzeugt (keine Dateien). Stumm-Schalter wird gespeichert. */
(function (root) {
'use strict';
const Sfx = { on: true, ctx: null };
try { Sfx.on = localStorage.getItem('lignatherm.sim.mute') !== '1'; } catch (e) {}
function ac() {
  if (!Sfx.ctx) { const A = root.AudioContext || root.webkitAudioContext; if (!A) return null; try { Sfx.ctx = new A(); } catch (e) { return null; } }
  if (Sfx.ctx.state === 'suspended') Sfx.ctx.resume().catch(() => {});
  return Sfx.ctx;
}
let last = {};
function tone(name, f0, f1, dur, type, vol, delay, minGap) {
  if (!Sfx.on) return; const now = performance.now(); if (last[name] && now - last[name] < (minGap || 60)) return; last[name] = now;
  const c = ac(); if (!c) return; const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .08, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .02);
}
Sfx.coin = () => { tone('coin', 880, 1320, .12, 'triangle', .07, 0, 120); tone('coin2', 1320, 1760, .16, 'triangle', .05, .07, 120); };
Sfx.buy = () => { tone('buy', 330, 660, .14, 'square', .045, 0, 80); tone('buy2', 660, 990, .16, 'square', .035, .08, 80); };
Sfx.no = () => tone('no', 180, 120, .18, 'sawtooth', .05, 0, 150);
Sfx.alarm = () => { tone('al', 520, 380, .22, 'sawtooth', .06, 0, 500); tone('al2', 520, 380, .22, 'sawtooth', .06, .28, 500); };
Sfx.fix = () => { tone('fix', 440, 880, .12, 'triangle', .06, 0, 200); tone('fix2', 660, 1320, .16, 'triangle', .05, .1, 200); };
Sfx.turbo = () => tone('tb', 200, 900, .5, 'sawtooth', .05, 0, 300);
Sfx.horn = () => { tone('hn', 196, 0, .25, 'square', .03, 0, 2000); tone('hn2', 247, 0, .25, 'square', .025, 0, 2000); };
Sfx.win = () => [523, 659, 784, 1046].forEach((f, i) => tone('w' + i, f, 0, .2, 'triangle', .06, i * .1, 50));
Sfx.set = on => { Sfx.on = on; try { localStorage.setItem('lignatherm.sim.mute', on ? '0' : '1'); } catch (e) {} if (on) ac(); };
['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, () => { if (Sfx.on) ac(); }, { once: false, passive: true }));
root.Sfx = Sfx;
})(window);
