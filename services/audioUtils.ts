import { AUDIO_EFFECTS } from '../constants';
import { Track } from '../types';

interface TrackNodes {
  source: AudioBufferSourceNode | null;
  gain: GainNode;
  panner: StereoPannerNode;
}

export class AudioEngine {
  public ctx: AudioContext;
  public masterGain: GainNode;
  public analyser: AnalyserNode;
  
  // Master Chain
  public masterCompressor: DynamicsCompressorNode;
  public masterLowEQ: BiquadFilterNode;
  public masterMidEQ: BiquadFilterNode;
  public masterHighEQ: BiquadFilterNode;

  // Track Management
  private trackNodes: Map<string, TrackNodes> = new Map();
  private trackBuffers: Map<string, AudioBuffer> = new Map();
  
  private startTime: number = 0;
  private pauseTime: number = 0;
  private isPlaying: boolean = false;

  constructor() {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Master Bus Setup
    this.masterGain = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    
    // Mastering Chain
    this.masterCompressor = this.ctx.createDynamicsCompressor();
    this.masterCompressor.threshold.value = -24; // Default safe
    this.masterCompressor.ratio.value = 12;

    this.masterLowEQ = this.ctx.createBiquadFilter();
    this.masterLowEQ.type = 'lowshelf';
    this.masterLowEQ.frequency.value = 200;

    this.masterMidEQ = this.ctx.createBiquadFilter();
    this.masterMidEQ.type = 'peaking';
    this.masterMidEQ.frequency.value = 1000;
    this.masterMidEQ.Q.value = 1;

    this.masterHighEQ = this.ctx.createBiquadFilter();
    this.masterHighEQ.type = 'highshelf';
    this.masterHighEQ.frequency.value = 3000;

    // Connect Master Chain
    // Inputs -> MasterGain -> LowEQ -> MidEQ -> HighEQ -> Compressor -> Analyser -> Dest
    this.masterGain.connect(this.masterLowEQ);
    this.masterLowEQ.connect(this.masterMidEQ);
    this.masterMidEQ.connect(this.masterHighEQ);
    this.masterHighEQ.connect(this.masterCompressor);
    this.masterCompressor.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  // --- Track Management ---

  addTrack(id: string): void {
    if (this.trackNodes.has(id)) return;

    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    
    // Default routing: Source(created on play) -> Panner -> Gain -> MasterGain
    panner.connect(gain);
    gain.connect(this.masterGain);

    this.trackNodes.set(id, {
      source: null,
      gain,
      panner
    });
  }

  removeTrack(id: string): void {
    const nodes = this.trackNodes.get(id);
    if (nodes) {
      nodes.source?.stop();
      nodes.source?.disconnect();
      nodes.gain.disconnect();
      nodes.panner.disconnect();
      this.trackNodes.delete(id);
      this.trackBuffers.delete(id);
    }
  }

  hasTrack(id: string): boolean {
    return this.trackNodes.has(id);
  }

  getTrackIds(): string[] {
    return Array.from(this.trackNodes.keys());
  }

  async loadTrackBuffer(id: string, buffer: ArrayBuffer | AudioBuffer): Promise<AudioBuffer> {
    let audioBuffer: AudioBuffer;
    if (buffer instanceof AudioBuffer) {
        audioBuffer = buffer;
    } else {
        audioBuffer = await this.ctx.decodeAudioData(buffer);
    }
    this.trackBuffers.set(id, audioBuffer);
    
    // Ensure nodes exist
    if (!this.trackNodes.has(id)) {
        this.addTrack(id);
    }
    
    return audioBuffer;
  }
  
  getTrackBuffer(id: string): AudioBuffer | undefined {
      return this.trackBuffers.get(id);
  }

  updateTrackVolume(id: string, val: number) {
    const nodes = this.trackNodes.get(id);
    if (nodes) nodes.gain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.05);
  }

  updateTrackPan(id: string, val: number) {
    const nodes = this.trackNodes.get(id);
    if (nodes) nodes.panner.pan.setTargetAtTime(val, this.ctx.currentTime, 0.05);
  }

  setSoloMute(solos: string[], mutes: string[]) {
    // Logic handled by App state pushing volumes to updateTrackVolume
  }

  // --- Playback ---

  play(startOffset: number = 0) {
    // Clamp offset to prevent negative start time errors
    const offset = Math.max(0, startOffset);
    
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.stop();

    this.trackNodes.forEach((nodes, id) => {
      const buffer = this.trackBuffers.get(id);
      if (!buffer) return;

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(nodes.panner); // Connect to track chain
      
      nodes.source = source;
      // AudioBufferSourceNode cannot start with a negative offset
      source.start(0, offset);
    });

    this.startTime = this.ctx.currentTime - offset;
    this.isPlaying = true;
  }

  stop() {
    this.trackNodes.forEach(nodes => {
      if (nodes.source) {
        try { nodes.source.stop(); } catch(e) {}
        nodes.source.disconnect();
        nodes.source = null;
      }
    });
    this.isPlaying = false;
    this.pauseTime = this.ctx.currentTime - this.startTime;
  }

  seek(time: number) {
    if (this.isPlaying) {
      this.play(time);
    } else {
      this.pauseTime = time;
    }
  }

  // --- Effects & Editing ---

  // Apply effect DESTRUCTIVELY to a specific track
  async applyEffectToTrack(trackId: string, effectId: string): Promise<void> {
    const buffer = this.trackBuffers.get(trackId);
    if (!buffer || !effectId) return;

    const effectDef = AUDIO_EFFECTS.find(e => e.id === effectId);
    if (!effectDef) return;

    const offlineCtx = new OfflineAudioContext(
      buffer.numberOfChannels,
      buffer.length,
      buffer.sampleRate
    );

    const source = offlineCtx.createBufferSource();
    source.buffer = buffer;
    
    effectDef.apply(offlineCtx, source, offlineCtx.destination);
    
    source.start(0);
    const renderedBuffer = await offlineCtx.startRendering();
    
    this.trackBuffers.set(trackId, renderedBuffer);
  }

  // Crop to selection (Remove everything outside)
  trimTrack(trackId: string, start: number, end: number) {
    const buffer = this.trackBuffers.get(trackId);
    if (!buffer) return;
    
    const sampleRate = buffer.sampleRate;
    // Clamp bounds
    const startFrame = Math.max(0, Math.floor(start * sampleRate));
    const endFrame = Math.min(buffer.length, Math.floor(end * sampleRate));
    const frameCount = endFrame - startFrame;

    if (frameCount <= 0) return;

    const newBuffer = this.ctx.createBuffer(
      buffer.numberOfChannels,
      frameCount,
      sampleRate
    );

    for (let i = 0; i < buffer.numberOfChannels; i++) {
      const oldData = buffer.getChannelData(i);
      const newData = newBuffer.getChannelData(i);
      // Copy subarray for speed
      newData.set(oldData.subarray(startFrame, endFrame));
    }

    this.trackBuffers.set(trackId, newBuffer);
  }

  // Replace range with silence (Leave a gap)
  silenceTrack(trackId: string, start: number, end: number) {
      const buffer = this.trackBuffers.get(trackId);
      if (!buffer) return;

      const sampleRate = buffer.sampleRate;
      const startFrame = Math.max(0, Math.floor(start * sampleRate));
      const endFrame = Math.min(buffer.length, Math.floor(end * sampleRate));
      
      if (startFrame >= endFrame) return;

      const newBuffer = this.ctx.createBuffer(
          buffer.numberOfChannels,
          buffer.length,
          sampleRate
      );

      for (let i = 0; i < buffer.numberOfChannels; i++) {
          const oldData = buffer.getChannelData(i);
          const newData = newBuffer.getChannelData(i);
          newData.set(oldData); 
          // Optimized fill
          newData.fill(0, startFrame, endFrame);
      }
      
      this.trackBuffers.set(trackId, newBuffer);
  }

  // --- Mastering ---
  
  applyMastering(eq: { low: number, mid: number, high: number }, comp: { threshold: number, ratio: number }) {
      this.masterLowEQ.gain.setTargetAtTime(eq.low, this.ctx.currentTime, 0.1);
      this.masterMidEQ.gain.setTargetAtTime(eq.mid, this.ctx.currentTime, 0.1);
      this.masterHighEQ.gain.setTargetAtTime(eq.high, this.ctx.currentTime, 0.1);
      
      this.masterCompressor.threshold.setTargetAtTime(comp.threshold, this.ctx.currentTime, 0.1);
      this.masterCompressor.ratio.setTargetAtTime(comp.ratio, this.ctx.currentTime, 0.1);
  }

  getCurrentTime(): number {
    if (!this.isPlaying) return this.pauseTime;
    return this.ctx.currentTime - this.startTime; 
  }
}