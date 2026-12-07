// Senja Cup — every sound is synthesized with WebAudio: no audio files, no
// network. Kicks are filtered noise bursts, whistles are two detuned square
// waves, the crowd is looped brown noise swelled on a goal.
export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdSrc = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      startCrowdBed();
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  // A quiet looped crowd bed: brown noise through a low-pass, always on once
  // audio is unlocked, so the stadium never sounds empty.
  function startCrowdBed() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = buf;
    crowdSrc.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.035;
    crowdSrc.connect(filter).connect(crowdGain).connect(master);
    crowdSrc.start();
  }

  function noiseBurst({ dur, freq, type = 'lowpass', gain = 0.3, when = 0 }) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function tone({ freq, freqEnd, dur, type = 'sine', gain = 0.2, when = 0 }) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function whistle(blasts) {
    if (!ctx || muted) return;
    // A referee whistle: two detuned squares at ~2.2 kHz, warbled.
    let when = 0;
    for (const dur of blasts) {
      for (const detune of [0, 38]) {
        const t = ctx.currentTime + when;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 2180 + detune;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.055, t + 0.02);
        g.gain.setValueAtTime(0.055, t + dur - 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 34;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 26;
        lfo.connect(lfoGain).connect(osc.frequency);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.02);
        lfo.start(t);
        lfo.stop(t + dur + 0.02);
      }
      when += dur + 0.12;
    }
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    click() { tone({ freq: 660, freqEnd: 520, dur: 0.07, type: 'triangle', gain: 0.16 }); },
    kick(power = 0.5) {
      noiseBurst({ dur: 0.09, freq: 900, gain: 0.22 + power * 0.35 });
      tone({ freq: 150, freqEnd: 70, dur: 0.1, gain: 0.22 + power * 0.2 });
    },
    bounce() { noiseBurst({ dur: 0.05, freq: 500, gain: 0.1 }); },
    tackle() { noiseBurst({ dur: 0.12, freq: 700, type: 'bandpass', gain: 0.2 }); },
    whistleStart() { whistle([0.35]); },
    whistleEnd() { whistle([0.4, 0.4, 0.9]); },
    whistleFoul() { whistle([0.55]); },
    goalCheer() {
      // The crowd roars: swell the bed, then a wash of noise, then settle.
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
      crowdGain.gain.linearRampToValueAtTime(0.22, t + 0.25);
      crowdGain.gain.linearRampToValueAtTime(0.05, t + 2.6);
      noiseBurst({ dur: 1.6, freq: 1400, type: 'bandpass', gain: 0.28 });
      tone({ freq: 523, dur: 0.5, type: 'triangle', gain: 0.1, when: 0.05 });
      tone({ freq: 659, dur: 0.5, type: 'triangle', gain: 0.1, when: 0.15 });
      tone({ freq: 784, dur: 0.7, type: 'triangle', gain: 0.12, when: 0.25 });
    },
    saveCheer() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
      crowdGain.gain.linearRampToValueAtTime(0.14, t + 0.15);
      crowdGain.gain.linearRampToValueAtTime(0.035, t + 1.4);
      tone({ freq: 880, freqEnd: 660, dur: 0.25, type: 'sine', gain: 0.1 });
    },
  };
}
