// soft synthesized cluck (WebAudio), no audio file needed
let actx = null;
export function cluck(soft = 1) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = actx || new AC(); if (actx.state === "suspended") actx.resume();
    const t0 = actx.currentTime + 0.01, master = actx.createGain(); master.gain.value = 0.55 * soft; master.connect(actx.destination);
    [0, 0.12, 0.27].forEach((o, i) => {
      const osc = actx.createOscillator(); osc.type = "sawtooth";
      const f = actx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 3.2;
      const g = actx.createGain(), base = 470 + Math.random() * 70 - i * 28, t = t0 + o;
      osc.frequency.setValueAtTime(base * 1.55, t); osc.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.085);
      f.frequency.setValueAtTime(1150, t); f.frequency.exponentialRampToValueAtTime(680, t + 0.085);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.17, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
      osc.connect(f); f.connect(g); g.connect(master); osc.start(t); osc.stop(t + 0.13);
    });
  } catch (e) { /* audio is optional */ }
}
