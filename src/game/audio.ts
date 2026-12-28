/**
 * Procedural Web Audio synthesizer for HIGHWAY BIKE RUSH 3D.
 * Zero external files: generates superbike engine harmonics, gear shifts,
 * dual-tone horn, nitro turbine rush, coins, near-miss doppler, crash FX,
 * and a tempo-driven synthwave highway music loop.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;

  // Royal Enfield Bullet single-cylinder "dug-dug" engine state
  private engineActive = false;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private rumbleOsc: OscillatorNode | null = null;
  private rumbleGain: GainNode | null = null;
  private thumpTimer: number | null = null;
  private nextThumpTime = 0;
  private curRpmRatio = 0.25;
  private curSpeedRatio = 0;
  private curNitroActive = false;
  private curBraking = false;
  private curAccelerating = false;
  private lastRpmRatio = 0;
  private wasAccelerating = false;
  private popCooldown = 0;

  // Nitro jet nodes
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;

  // Horn nodes
  private hornGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornOn = false;

  // Reusable white noise buffer
  private noiseBuffer: AudioBuffer | null = null;

  // Custom coin collect audio buffer
  private coinAudioUrl = '/assets/aistudio/dry-fart_11c2bbd0.mp3';
  private coinBuffer: AudioBuffer | null = null;
  private coinLoading = false;

  // Custom race start audio buffer
  private startAudioUrl = '/assets/aistudio/chalo_2c7d73f0.mp3';
  private startBuffer: AudioBuffer | null = null;
  private startLoading = false;

  // Custom crash audio buffer
  private crashAudioUrl = '/assets/aistudio/are-baap-re-yaad-aya_c69626c2.mp3';
  private crashBuffer: AudioBuffer | null = null;
  private crashLoading = false;

  // Music scheduler
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;

  // Settings
  private sfxEnabled = true;
  private sfxVolume = 0.75;
  private musicEnabled = true;
  private musicVolume = 0.42;
  private paused = false;

  public configure(sfxEnabled: boolean, sfxVolume: number, musicEnabled: boolean, musicVolume: number): void {
    this.sfxEnabled = sfxEnabled;
    this.sfxVolume = sfxVolume;
    this.musicEnabled = musicEnabled;
    this.musicVolume = musicVolume;
    this.applyVolumes();
    if (!musicEnabled && this.musicPlaying) {
      this.stopMusic();
    } else if (musicEnabled && !this.paused && this.ctx && this.ctx.state === 'running' && !this.musicPlaying) {
      this.startMusic();
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.masterGain);

      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.masterGain);

      this.createNoiseBuffer();
      this.createEngineGraph();
      this.createHornGraph();
      this.applyVolumes();
      void this.loadCoinSound();
      void this.loadStartSound();
      void this.loadCrashSound();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.paused && !this.musicPlaying) {
      this.startMusic();
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxBus || !this.musicBus) return;
    const now = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.sfxEnabled ? this.sfxVolume : 0, now, 0.04);
    this.musicBus.gain.setTargetAtTime(this.musicEnabled && !this.paused ? this.musicVolume * 0.55 : 0, now, 0.08);
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private makeExhaustDriveCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  private createEngineGraph(): void {
    if (!this.ctx || !this.sfxBus) return;

    // Warm classic iron silencer tone shaping (heavy low-mid punch, zero shrill whine)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 620;
    this.engineFilter.Q.value = 1.6;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.makeExhaustDriveCurve(18);
    shaper.oversample = '2x';

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.85;

    shaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxBus);

    // Subtle deep crankcase undertone tying each "dug-dug" pulse together
    this.rumbleOsc = this.ctx.createOscillator();
    this.rumbleOsc.type = 'triangle';
    this.rumbleOsc.frequency.value = 46;
    const rumbleLp = this.ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.value = 140;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0;
    this.rumbleOsc.connect(rumbleLp);
    rumbleLp.connect(this.rumbleGain);
    this.rumbleGain.connect(this.sfxBus);
    this.rumbleOsc.start();

    // Nitro filtered air rush (subtle deep bass whoosh alongside rapid thumps)
    if (this.noiseBuffer) {
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      noiseSrc.loop = true;

      this.nitroFilter = this.ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 540;
      this.nitroFilter.Q.value = 0.8;

      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;

      noiseSrc.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.sfxBus);
      noiseSrc.start();
    }

    // Precision lookahead scheduler for steady single-cylinder "dug... dug... dug..." thumps
    this.nextThumpTime = this.ctx.currentTime + 0.05;
    this.thumpTimer = window.setInterval(() => {
      if (!this.ctx || !this.engineActive || this.paused || !this.sfxEnabled || this.ctx.state !== 'running') {
        if (this.ctx) this.nextThumpTime = this.ctx.currentTime + 0.04;
        return;
      }
      const lookahead = 0.09;
      while (this.nextThumpTime < this.ctx.currentTime + lookahead) {
        this.triggerBulletThump(this.nextThumpTime);
        // Classic long-stroke 4-stroke single-cylinder firing rate:
        // Slow heavy idle (~6.8 Hz) -> cruising (~15 Hz) -> full throttle / nitro (~25 Hz)
        const baseHz =
          6.8 +
          this.curRpmRatio * 10.5 +
          this.curSpeedRatio * 5.2 +
          (this.curNitroActive ? 4.2 : 0) +
          (this.curBraking ? -2.2 : 0);
        const clampedHz = Math.max(5.8, Math.min(26, baseHz));
        // Slight vintage carburetor lope/irregularity at lower RPM
        const lope = this.curRpmRatio < 0.55 ? 0.92 + Math.random() * 0.16 : 0.97 + Math.random() * 0.06;
        this.nextThumpTime += lope / clampedHz;
      }
    }, 25);
  }

  private triggerBulletThump(time: number): void {
    if (!this.ctx || !this.engineFilter) return;

    const load = this.curAccelerating || this.curNitroActive ? 1.0 : 0.72;
    const pitchBoost = this.curRpmRatio * 28 + this.curSpeedRatio * 14 + (this.curNitroActive ? 16 : 0);

    // 1. Deep heavy piston "DUG" body (sine punch dropping rapidly to chesty 44 Hz)
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'sine';
    const startF = 132 + pitchBoost;
    const endF = 43 + this.curRpmRatio * 12;
    bodyOsc.frequency.setValueAtTime(startF, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(endF, time + 0.062);

    const bodyAmp = (0.34 + this.curSpeedRatio * 0.1) * load;
    bodyGain.gain.setValueAtTime(0.001, time);
    bodyGain.gain.linearRampToValueAtTime(bodyAmp, time + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.095);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.engineFilter);
    bodyOsc.start(time);
    bodyOsc.stop(time + 0.105);

    // 2. Classic iron/sawtooth cylinder bark
    const barkOsc = this.ctx.createOscillator();
    const barkGain = this.ctx.createGain();
    barkOsc.type = 'sawtooth';
    barkOsc.frequency.setValueAtTime(98 + pitchBoost * 0.85, time);
    barkOsc.frequency.exponentialRampToValueAtTime(38 + this.curRpmRatio * 10, time + 0.055);

    const barkAmp = (0.14 + this.curRpmRatio * 0.06) * load;
    barkGain.gain.setValueAtTime(0.001, time);
    barkGain.gain.linearRampToValueAtTime(barkAmp, time + 0.005);
    barkGain.gain.exponentialRampToValueAtTime(0.001, time + 0.068);

    barkOsc.connect(barkGain);
    barkGain.connect(this.engineFilter);
    barkOsc.start(time);
    barkOsc.stop(time + 0.075);

    // 3. Hollow silencer exhaust air puff ("thup")
    if (this.noiseBuffer) {
      const puff = this.ctx.createBufferSource();
      puff.buffer = this.noiseBuffer;

      const puffFilter = this.ctx.createBiquadFilter();
      puffFilter.type = 'bandpass';
      puffFilter.frequency.setValueAtTime(290 + this.curRpmRatio * 210, time);
      puffFilter.Q.value = 1.9;

      const puffGain = this.ctx.createGain();
      puffGain.gain.setValueAtTime(0.001, time);
      puffGain.gain.linearRampToValueAtTime(0.18 * load, time + 0.004);
      puffGain.gain.exponentialRampToValueAtTime(0.001, time + 0.058);

      puff.connect(puffFilter);
      puffFilter.connect(puffGain);
      puffGain.connect(this.engineFilter);
      puff.start(time);
      puff.stop(time + 0.065);
    }
  }

  private createHornGraph(): void {
    if (!this.ctx || !this.sfxBus) return;
    this.hornGain = this.ctx.createGain();
    this.hornGain.gain.value = 0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1050;
    filter.Q.value = 1.4;

    this.hornOscA = this.ctx.createOscillator();
    this.hornOscA.type = 'sawtooth';
    this.hornOscA.frequency.value = 415;

    this.hornOscB = this.ctx.createOscillator();
    this.hornOscB.type = 'sawtooth';
    this.hornOscB.frequency.value = 515;

    this.hornOscA.connect(filter);
    this.hornOscB.connect(filter);
    filter.connect(this.hornGain);
    this.hornGain.connect(this.sfxBus);

    this.hornOscA.start();
    this.hornOscB.start();
  }

  public setEngineRunning(active: boolean): void {
    this.engineActive = active;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (active) {
      this.nextThumpTime = now + 0.02;
    } else {
      if (this.rumbleGain) this.rumbleGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.nitroGain) this.nitroGain.gain.setTargetAtTime(0, now, 0.08);
      this.setHorn(false);
    }
  }

  /**
   * Classic Bullet "Pataka" silencer pop on gear shift or throttle lift.
   */
  public playBulletPataka(intensity = 1): void {
    if (!this.ctx || !this.sfxBus || !this.sfxEnabled || this.paused) return;
    const now = this.ctx.currentTime;

    // Punchy low boom
    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(165, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.005);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    boom.connect(bGain);
    bGain.connect(this.sfxBus);
    boom.start(now);
    boom.stop(now + 0.12);

    this.playExhaustPop(0.95 * intensity);
  }

  public playExhaustPop(intensity = 0.7): void {
    if (!this.ctx || !this.sfxBus || !this.sfxEnabled || !this.noiseBuffer || this.paused) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340 + Math.random() * 200, now);
    bp.Q.value = 1.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24 * intensity, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.1);
  }

  public updateEngine(
    rpmRatio: number,
    speedRatio: number,
    nitroActive: boolean,
    braking: boolean,
    accelerating = true,
    dt = 0.016
  ): void {
    if (!this.ctx || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;

    this.curRpmRatio = rpmRatio;
    this.curSpeedRatio = speedRatio;
    this.curNitroActive = nitroActive;
    this.curBraking = braking;
    this.curAccelerating = accelerating;

    if (!this.engineActive || this.paused) {
      if (this.rumbleGain) this.rumbleGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.nitroGain) this.nitroGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    // Trigger Bullet exhaust pataka when lifting off throttle at speed
    if (this.wasAccelerating && !accelerating && this.lastRpmRatio > 0.65 && speedRatio > 0.35) {
      this.playBulletPataka(0.8);
    }
    this.wasAccelerating = accelerating || nitroActive;
    this.lastRpmRatio = rpmRatio;

    // Occasional deceleration silencer crackle pops when braking at speed
    this.popCooldown = Math.max(0, this.popCooldown - dt);
    if (braking && speedRatio > 0.28 && this.popCooldown <= 0) {
      this.playExhaustPop(0.65 + Math.random() * 0.35);
      this.popCooldown = 0.18 + Math.random() * 0.2;
    }

    // Keep silencer tone deep & chesty, opening moderately as speed climbs
    const cutoff = 480 + rpmRatio * 480 + speedRatio * 340 + (nitroActive ? 280 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);

    if (this.rumbleOsc && this.rumbleGain) {
      this.rumbleOsc.frequency.setTargetAtTime(42 + rpmRatio * 28 + speedRatio * 18, now, 0.06);
      this.rumbleGain.gain.setTargetAtTime(0.08 + speedRatio * 0.06 + (nitroActive ? 0.04 : 0), now, 0.06);
    }

    if (this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.18 : 0, now, 0.06);
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 720 + speedRatio * 320 : 480, now, 0.08);
    }
  }

  public setHorn(on: boolean): void {
    if (this.hornOn === on) return;
    this.hornOn = on;
    if (!this.ctx || !this.hornGain) return;
    const now = this.ctx.currentTime;
    this.hornGain.gain.setTargetAtTime(on && this.sfxEnabled && !this.paused ? 0.2 : 0, now, 0.015);
  }

  private async loadCoinSound(): Promise<void> {
    if (!this.ctx || this.coinBuffer || this.coinLoading) return;
    this.coinLoading = true;
    try {
      const res = await fetch(this.coinAudioUrl);
      if (!res.ok) return;
      const arrayBuf = await res.arrayBuffer();
      if (!this.ctx) return;
      this.coinBuffer = await this.ctx.decodeAudioData(arrayBuf);
    } catch {
      // Fallback to HTMLAudioElement handled inside playCoin
    } finally {
      this.coinLoading = false;
    }
  }

  private async loadStartSound(): Promise<void> {
    if (!this.ctx || this.startBuffer || this.startLoading) return;
    this.startLoading = true;
    try {
      const res = await fetch(this.startAudioUrl);
      if (!res.ok) return;
      const arrayBuf = await res.arrayBuffer();
      if (!this.ctx) return;
      this.startBuffer = await this.ctx.decodeAudioData(arrayBuf);
    } catch {
      // Fallback to HTMLAudioElement handled inside playStartSound
    } finally {
      this.startLoading = false;
    }
  }

  public playStartSound(): void {
    if (!this.sfxEnabled) return;

    if (this.ctx && this.sfxBus && this.startBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.startBuffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 1.1;
      src.connect(gain);
      gain.connect(this.sfxBus);
      src.start(0);
      return;
    }

    void this.loadStartSound();
    try {
      const fallback = new Audio(this.startAudioUrl);
      fallback.volume = Math.max(0, Math.min(1, this.sfxVolume));
      void fallback.play().catch(() => {});
    } catch {
      // Ignore playback restrictions
    }
  }

  public playCoin(_combo = 1): void {
    if (!this.sfxEnabled || this.paused) return;

    if (this.ctx && this.sfxBus && this.coinBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.coinBuffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 1.0;
      src.connect(gain);
      gain.connect(this.sfxBus);
      src.start(0);
      return;
    }

    // Ensure buffer starts loading if not ready yet, and play via HTMLAudio fallback
    void this.loadCoinSound();
    try {
      const fallback = new Audio(this.coinAudioUrl);
      fallback.volume = Math.max(0, Math.min(1, this.sfxVolume));
      void fallback.play().catch(() => {});
    } catch {
      // Ignore playback restrictions
    }
  }

  public playNearMiss(): void {
    if (!this.ctx || !this.sfxBus || !this.sfxEnabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.28);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.32);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxBus || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.04);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  private async loadCrashSound(): Promise<void> {
    if (!this.ctx || this.crashBuffer || this.crashLoading) return;
    this.crashLoading = true;
    try {
      const res = await fetch(this.crashAudioUrl);
      if (!res.ok) return;
      const arrayBuf = await res.arrayBuffer();
      if (!this.ctx) return;
      this.crashBuffer = await this.ctx.decodeAudioData(arrayBuf);
    } catch {
      // Fallback to HTMLAudioElement handled inside playCrash
    } finally {
      this.crashLoading = false;
    }
  }

  public playCrash(): void {
    this.setHorn(false);
    this.setEngineRunning(false);
    if (!this.sfxEnabled) return;

    if (this.ctx && this.sfxBus && this.crashBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.crashBuffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 1.15;
      src.connect(gain);
      gain.connect(this.sfxBus);
      src.start(0);
      return;
    }

    void this.loadCrashSound();
    try {
      const fallback = new Audio(this.crashAudioUrl);
      fallback.volume = Math.max(0, Math.min(1, this.sfxVolume));
      void fallback.play().catch(() => {});
    } catch {
      // Ignore playback restrictions
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.setHorn(false);
    }
    this.applyVolumes();
  }

  public startMusic(): void {
    if (this.musicPlaying || !this.musicEnabled || !this.ctx) return;
    this.musicPlaying = true;
    const stepMs = 125; // 120 BPM 16th notes
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicBus || !this.musicEnabled || this.paused || this.ctx.state !== 'running') {
        return;
      }
      this.triggerMusicStep(this.musicStep);
      this.musicStep = (this.musicStep + 1) % 32;
    }, stepMs);
  }

  private triggerMusicStep(step: number): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;

    // 4-on-the-floor punchy kick
    if (step % 4 === 0) {
      const kick = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(135, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      kGain.gain.setValueAtTime(0.38, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      kick.connect(kGain);
      kGain.connect(this.musicBus);
      kick.start(now);
      kick.stop(now + 0.17);
    }

    // Crisp offbeat hi-hat
    if (step % 2 === 1 && this.noiseBuffer) {
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;
      const hGain = this.ctx.createGain();
      hGain.gain.setValueAtTime(step % 4 === 2 ? 0.09 : 0.055, now);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      hat.connect(hp);
      hp.connect(hGain);
      hGain.connect(this.musicBus);
      hat.start(now);
      hat.stop(now + 0.06);
    }

    // Driving synthwave bassline (D minor -> Bb -> C -> A)
    const bassNotes = [73.42, 73.42, 58.27, 58.27, 65.41, 65.41, 55.0, 55.0];
    if (step % 2 === 0) {
      const barIndex = Math.floor(step / 4) % bassNotes.length;
      const freq = bassNotes[barIndex];
      const bass = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();

      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(freq, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.18);

      bGain.gain.setValueAtTime(0.16, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      bass.connect(lp);
      lp.connect(bGain);
      bGain.connect(this.musicBus);
      bass.start(now);
      bass.stop(now + 0.22);
    }

    // Arpeggiated highway synth lead
    const arp = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 293.66, 392.0];
    if (step % 2 === 0) {
      const note = arp[(step / 2) % arp.length] * (step >= 16 ? 1.122 : 1.0);
      const lead = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const lGain = this.ctx.createGain();

      lead.type = 'triangle';
      lead.frequency.setValueAtTime(note, now);
      lp.type = 'lowpass';
      lp.frequency.value = 1800;

      lGain.gain.setValueAtTime(0.055, now);
      lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      lead.connect(lp);
      lp.connect(lGain);
      lGain.connect(this.musicBus);
      lead.start(now);
      lead.stop(now + 0.2);
    }
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public dispose(): void {
    this.stopMusic();
    if (this.thumpTimer !== null) {
      window.clearInterval(this.thumpTimer);
      this.thumpTimer = null;
    }
    this.setHorn(false);
    this.setEngineRunning(false);
    try {
      this.rumbleOsc?.stop();
      this.hornOscA?.stop();
      this.hornOscB?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already stopped audio nodes
    }
    this.ctx = null;
  }
}
