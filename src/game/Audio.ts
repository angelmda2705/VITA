/**
 * Audio procedural con WebAudio: efectos sintetizados para cada acción y ambientes
 * contextuales (ciudad, playa, taller, cocina). No requiere archivos de sonido.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private ambGain!: GainNode;
  private ambNodes: AudioNode[] = [];
  private ambKind = '';
  volume = 0.7;
  ambienceVolume = 0.5;
  private noiseBuf: AudioBuffer | null = null;
  private birdTimer = 0;

  /** Debe llamarse tras un gesto del usuario (política de autoplay). */
  init(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = this.ambienceVolume * 0.5;
    this.ambGain.connect(this.master);
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolume(v: number, amb: number): void {
    this.volume = v;
    this.ambienceVolume = amb;
    if (this.ctx) {
      this.master.gain.value = v;
      this.ambGain.gain.value = amb * 0.5;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slide = 0, delay = 0): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, freq: number, q = 1, vol = 0.2, type: BiquadFilterType = 'bandpass', delay = 0): void {
    const c = this.ctx;
    if (!c || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  sfx(name: string): void {
    if (!this.ctx) return;
    switch (name) {
      case 'pickup':
        this.tone(520, 0.12, 'triangle', 0.15, 300);
        break;
      case 'place':
        this.tone(300, 0.1, 'triangle', 0.15, -120);
        this.noise(0.06, 900, 2, 0.08);
        break;
      case 'ratchet':
        for (let i = 0; i < 6; i++) this.noise(0.03, 3200, 6, 0.18, 'bandpass', i * 0.09);
        break;
      case 'unscrew':
        for (let i = 0; i < 4; i++) this.noise(0.04, 2400, 4, 0.1, 'bandpass', i * 0.08);
        break;
      case 'jack':
        for (let i = 0; i < 8; i++) this.tone(180 + (i % 2) * 40, 0.05, 'square', 0.04, 0, i * 0.1);
        break;
      case 'open':
      case 'door':
      case 'trunk':
      case 'fridge':
      case 'cabinet':
      case 'drawer':
      case 'oven':
        this.noise(0.25, 500, 1.5, 0.12, 'lowpass');
        this.tone(140, 0.2, 'sine', 0.06, -40);
        break;
      case 'close':
        this.noise(0.12, 300, 1, 0.18, 'lowpass');
        this.tone(90, 0.12, 'sine', 0.1);
        break;
      case 'brake':
        for (let i = 0; i < 5; i++) this.noise(0.03, 2000, 8, 0.1, 'bandpass', i * 0.05);
        break;
      case 'click':
      case 'unlock':
        this.tone(1200, 0.04, 'square', 0.05);
        break;
      case 'hiss':
        this.noise(0.5, 5000, 0.8, 0.08, 'highpass');
        break;
      case 'thud':
        this.tone(90, 0.25, 'sine', 0.3, -40);
        this.noise(0.15, 200, 1, 0.15, 'lowpass');
        break;
      case 'water':
        this.noise(1.2, 1800, 0.6, 0.1, 'bandpass');
        break;
      case 'scrub':
        for (let i = 0; i < 6; i++) this.noise(0.08, 2600, 2, 0.06, 'bandpass', i * 0.12);
        break;
      case 'chop':
        this.noise(0.05, 1500, 3, 0.25);
        this.tone(220, 0.05, 'triangle', 0.1, -100);
        break;
      case 'crack':
        this.noise(0.06, 2500, 5, 0.25);
        this.tone(700, 0.05, 'triangle', 0.08, -300, 0.05);
        break;
      case 'whisk':
      case 'stir':
        for (let i = 0; i < 5; i++) this.noise(0.06, 3500, 3, 0.05, 'bandpass', i * 0.1);
        break;
      case 'salt':
        for (let i = 0; i < 3; i++) this.noise(0.05, 6000, 2, 0.05, 'highpass', i * 0.07);
        break;
      case 'pour':
        this.noise(0.5, 900, 1.2, 0.08, 'bandpass');
        break;
      case 'sizzle':
        this.noise(1.0, 6000, 0.5, 0.12, 'highpass');
        break;
      case 'ignite':
        this.noise(0.2, 400, 1, 0.15, 'lowpass');
        this.tone(1200, 0.03, 'square', 0.04);
        break;
      case 'serve':
        this.tone(660, 0.1, 'triangle', 0.1);
        this.tone(880, 0.12, 'triangle', 0.08, 0, 0.08);
        break;
      case 'beep':
        this.tone(1400, 0.08, 'square', 0.05);
        break;
      case 'trash':
        this.noise(0.3, 300, 1, 0.15, 'lowpass');
        break;
      case 'step':
        this.noise(0.05, 600, 1.2, 0.05, 'lowpass');
        break;
      case 'success':
        [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12, 0, i * 0.09));
        break;
      case 'complete':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.14, 0, i * 0.12));
        break;
      case 'error':
        this.tone(220, 0.18, 'sawtooth', 0.06, -60);
        this.tone(180, 0.22, 'sawtooth', 0.05, -40, 0.1);
        break;
      case 'warning':
        for (let i = 0; i < 3; i++) this.tone(880, 0.1, 'square', 0.06, 0, i * 0.18);
        break;
      case 'ring':
        for (let i = 0; i < 8; i++) this.tone(1800, 0.05, 'square', 0.05, 0, i * 0.08);
        break;
      case 'ui':
        this.tone(900, 0.05, 'sine', 0.06);
        break;
      case 'talk':
        for (let i = 0; i < 3; i++) this.tone(260 + Math.random() * 120, 0.06, 'triangle', 0.05, 0, i * 0.07);
        break;
      default:
        this.tone(600, 0.06, 'sine', 0.05);
    }
  }

  /** Cambia el ambiente sonoro según el lugar (con desvanecido). */
  ambience(kind: string): void {
    if (!this.ctx || kind === this.ambKind) return;
    this.ambKind = kind;
    for (const n of this.ambNodes) {
      try {
        (n as AudioScheduledSourceNode).stop?.();
      } catch {
        /* ya detenido */
      }
      n.disconnect();
    }
    this.ambNodes = [];
    const c = this.ctx;
    const loop = (freq: number, q: number, vol: number, type: BiquadFilterType, lfoHz = 0) => {
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.value = vol;
      s.connect(f).connect(g).connect(this.ambGain);
      if (lfoHz) {
        const lfo = c.createOscillator();
        const lg = c.createGain();
        lfo.frequency.value = lfoHz;
        lg.gain.value = vol * 0.9;
        lfo.connect(lg).connect(g.gain);
        lfo.start();
        this.ambNodes.push(lfo);
      }
      s.start();
      this.ambNodes.push(s, f, g);
    };
    const hum = (freq: number, vol: number) => {
      const o = c.createOscillator();
      o.frequency.value = freq;
      const g = c.createGain();
      g.gain.value = vol;
      o.connect(g).connect(this.ambGain);
      o.start();
      this.ambNodes.push(o, g);
    };
    switch (kind) {
      case 'city':
        loop(400, 0.4, 0.12, 'lowpass');
        loop(1200, 0.5, 0.03, 'bandpass', 0.07);
        break;
      case 'beach':
        loop(500, 0.3, 0.35, 'lowpass', 0.12);
        loop(2500, 0.4, 0.04, 'highpass', 0.12);
        break;
      case 'workshop':
        hum(60, 0.03);
        loop(300, 0.5, 0.06, 'lowpass');
        break;
      case 'kitchen':
        hum(120, 0.008);
        loop(700, 0.4, 0.05, 'lowpass');
        break;
      case 'factory':
        hum(90, 0.025);
        loop(250, 0.6, 0.09, 'lowpass', 0.5);
        break;
      case 'store':
        hum(120, 0.006);
        loop(900, 0.4, 0.04, 'bandpass', 0.1);
        break;
      case 'lab':
        hum(50, 0.01);
        loop(500, 0.4, 0.03, 'lowpass');
        break;
      default:
        loop(400, 0.4, 0.05, 'lowpass');
    }
  }

  /** Pájaros ocasionales y gaviotas en la ciudad de día. */
  tick(dt: number, outdoor: boolean, night: number, nearBeach: boolean): void {
    if (!this.ctx || !outdoor) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 3 + Math.random() * 6;
      if (night > 0.5) {
        this.tone(4200, 0.04, 'sine', 0.015);
        this.tone(4300, 0.04, 'sine', 0.015, 0, 0.1);
      } else if (nearBeach) {
        this.tone(1300, 0.35, 'sawtooth', 0.025, -500);
        this.tone(1200, 0.3, 'sawtooth', 0.02, -500, 0.4);
      } else {
        const f = 2500 + Math.random() * 1500;
        for (let i = 0; i < 3; i++) this.tone(f + i * 200, 0.07, 'sine', 0.03, 400, i * 0.11);
      }
    }
  }
}
