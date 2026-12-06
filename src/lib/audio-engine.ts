import type { TrackManifest } from "@/config/tracks";

/**
 * Zero-dependency Web Audio synthesizer + optional user-owned local audio file mixer
 * for IG Story & 30s Promo video export. Always unlocked inside user click gesture.
 */
class BoothAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public unlock(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playBarAccompaniment(
    track: TrackManifest,
    frameIndex: 0 | 1 | 2 | 3,
    extraDest?: AudioNode,
  ): void {
    if (this.muted && !extraDest) return;
    if (track.silent) return;
    const ctx = this.unlock();
    if (!ctx) return;

    const cue = track.cues[frameIndex];
    const now = ctx.currentTime + 0.02;
    const barSec = track.barDurationMs / 1000;

    const connectOut = (node: AudioNode) => {
      if (!this.muted) node.connect(ctx.destination);
      if (extraDest) node.connect(extraDest);
    };

    cue.chordHz.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = track.id === "across-the-miles" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.025);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1450, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.036, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + barSec * 0.94);

      osc.connect(filter);
      filter.connect(gain);
      connectOut(gain);

      osc.start(now + idx * 0.025);
      osc.stop(now + barSec);
    });

    const stepSec = (barSec * 0.78) / Math.max(1, cue.melodyHz.length);
    cue.melodyHz.forEach((freq, i) => {
      const t = now + i * stepSec + 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = track.id === "like-you-much" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.044, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + stepSec * 0.92);

      osc.connect(gain);
      connectOut(gain);

      osc.start(t);
      osc.stop(t + stepSec);
    });
  }

  /**
   * Builds a recordable audio MediaStream for client-side video export.
   * Supports EITHER a user-selected local MP3/M4A/WAV file (100% on-device, never uploaded!)
   * OR the built-in royalty-free Web Audio accompaniment for the chosen track vibe.
   */
  public async startExportSoundtrack(
    track: TrackManifest,
    durationSec: number,
    customAudioFile?: File | null,
    audioUrl?: string | null,
  ): Promise<{ stream: MediaStream; stop: () => void } | null> {
    const ctx = this.unlock();
    if (!ctx || typeof ctx.createMediaStreamDestination !== "function") return null;

    const dest = ctx.createMediaStreamDestination();
    const resolvedUrl = audioUrl || track.customAudioUrl;

    // Option 1: User-owned local audio file OR real studio preview URL (/api/music/preview/[id])
    if (customAudioFile || resolvedUrl) {
      try {
        const arrayBuffer = customAudioFile
          ? await customAudioFile.arrayBuffer()
          : await (await fetch(resolvedUrl!)).arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = audioBuffer;
        source.loop = true;

        const now = ctx.currentTime;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.85, now + 0.45);
        gain.gain.setValueAtTime(0.85, Math.max(now + 0.5, now + durationSec - 0.8));
        gain.gain.linearRampToValueAtTime(0.001, now + durationSec);

        source.connect(gain);
        gain.connect(dest);
        if (!this.muted) gain.connect(ctx.destination);
        source.start(now);

        return {
          stream: dest.stream,
          stop: () => {
            try {
              source.stop();
            } catch {
              // Already stopped
            }
            dest.disconnect();
          },
        };
      } catch {
        // Fall through cleanly to built-in synth if file couldn't be decoded
      }
    }

    // Option 2: Built-in royalty-free Web Audio synthesizer
    const timers: number[] = [];
    const barSec = Math.max(2.2, track.barDurationMs / 1000);
    const totalBars = Math.ceil(durationSec / barSec);

    for (let b = 0; b < totalBars; b++) {
      const frameIdx = (b % 4) as 0 | 1 | 2 | 3;
      const id = window.setTimeout(() => {
        this.playBarAccompaniment(track, frameIdx, dest);
      }, b * barSec * 1000);
      timers.push(id);
    }

    return {
      stream: dest.stream,
      stop: () => {
        timers.forEach((id) => window.clearTimeout(id));
        dest.disconnect();
      },
    };
  }

  public playCountdownTick(digit: 3 | 2 | 1): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(digit === 1 ? 740 : 580, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playShutterClick(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.095;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);

    for (let i = 0; i < sampleCount; i++) {
      const env = Math.exp(-i / (sampleCount * 0.22));
      channel[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(1900, now);
    bandpass.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playPrinterDispense(): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;

    const now = ctx.currentTime;
    [0, 0.48, 0.96].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(148, now + offset);
      osc.frequency.linearRampToValueAtTime(118, now + offset + 0.34);

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.045, now + offset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.38);
    });
  }
}

export const boothAudio = new BoothAudioEngine();
