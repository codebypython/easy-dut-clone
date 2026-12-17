import type { AmbientChannelId } from './types';

export const AMBIENT_CHANNEL_META: ReadonlyArray<{
  id: AmbientChannelId;
  label: string;
  description: string;
}> = [
  {
    id: 'rain',
    label: 'Mưa rơi',
    description: 'Tiếng mưa nhẹ và đều, giúp tập trung khi học tập.',
  },
  {
    id: 'ocean',
    label: 'Sóng biển',
    description: 'Tiếng sóng biển nhấp nhô theo nhịp tự nhiên.',
  },
  {
    id: 'brown',
    label: 'Brown Noise',
    description: 'Âm nhiễu trầm, ấm và sâu, giúp giảm tiếng ồn xung quanh.',
  },
  {
    id: 'pink',
    label: 'Pink Noise',
    description: 'Âm nhiễu hồng cân bằng, nhẹ nhàng và dễ chịu.',
  },
  {
    id: 'cafe',
    label: 'Quán cà phê',
    description: 'Tiếng rì rầm ấm áp cùng âm thanh ly tách nhẹ nhàng.',
  },
];

type AmbientVolumes = Record<AmbientChannelId, number>;
type NoiseColor = 'white' | 'pink' | 'brown';

type ChannelGraph = {
  output: GainNode;
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
};

const SILENT_VOLUMES: AmbientVolumes = {
  rain: 0,
  ocean: 0,
  brown: 0,
  pink: 0,
  cafe: 0,
};

function clampVolume(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function smoothGain(param: AudioParam, value: number, time: number): void {
  param.cancelScheduledValues(time);
  param.setTargetAtTime(value, time, 0.035);
}

function createNoiseBuffer(
  context: AudioContext,
  color: NoiseColor,
  duration: number,
): AudioBuffer {
  const length = Math.ceil(context.sampleRate * duration);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let brown = 0;

  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    let sample = white;

    if (color === 'pink') {
      // Paul Kellet's refined pink-noise filter.
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    } else if (color === 'brown') {
      // Leaky integration prevents unbounded drift and excessive DC offset.
      brown = (brown + 0.02 * white) / 1.02;
      sample = brown * 3.5;
    }

    samples[i] = sample;
  }

  // Crossfade the loop boundary to avoid discontinuities in colored noise.
  const fadeLength = Math.min(Math.floor(context.sampleRate * 0.04), Math.floor(length / 4));
  for (let i = 0; i < fadeLength; i += 1) {
    const mix = (i + 1) / fadeLength;
    const endIndex = length - fadeLength + i;
    samples[endIndex] = (samples[endIndex] ?? 0) * (1 - mix) + (samples[i] ?? 0) * mix;
  }

  return buffer;
}

function createCafeClinks(context: AudioContext): AudioBuffer {
  const duration = 23;
  const sampleRate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
  const samples = buffer.getChannelData(0);

  let time = 0.8;
  while (time < duration - 0.6) {
    const start = Math.floor(time * sampleRate);
    const frequency = 1050 + Math.random() * 850;
    const amplitude = 0.018 + Math.random() * 0.025;
    const length = Math.floor(sampleRate * 0.45);

    for (let i = 0; i < length && start + i < samples.length; i += 1) {
      const t = i / sampleRate;
      const envelope = (1 - Math.exp(-t * 1000)) * Math.exp(-t * 17);
      const fundamental = Math.sin(2 * Math.PI * frequency * t);
      const overtone = Math.sin(2 * Math.PI * frequency * 1.47 * t);
      samples[start + i] = (samples[start + i] ?? 0)
        + amplitude * envelope * (fundamental + 0.32 * overtone);
    }

    time += 1.4 + Math.random() * 3.8;
  }

  return buffer;
}

function trackNode<T extends AudioNode>(graph: ChannelGraph, node: T): T {
  graph.nodes.push(node);
  return node;
}

function addFilter(
  context: AudioContext,
  graph: ChannelGraph,
  input: AudioNode,
  type: BiquadFilterType,
  frequency: number,
  q: number,
): BiquadFilterNode {
  const filter = trackNode(graph, context.createBiquadFilter());
  filter.type = type;
  filter.frequency.value = Math.min(frequency, context.sampleRate * 0.48);
  filter.Q.value = q;
  input.connect(filter);
  return filter;
}

function addGain(
  context: AudioContext,
  graph: ChannelGraph,
  input: AudioNode,
  value: number,
): GainNode {
  const gain = trackNode(graph, context.createGain());
  gain.gain.value = value;
  input.connect(gain);
  return gain;
}

function addLoop(
  context: AudioContext,
  graph: ChannelGraph,
  buffer: AudioBuffer,
  crossfaded = false,
): AudioBufferSourceNode {
  const source = trackNode(graph, context.createBufferSource());
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = crossfaded ? Math.floor(context.sampleRate * 0.04) / context.sampleRate : 0;
  source.loopEnd = buffer.duration;
  graph.sources.push(source);
  source.start(0, source.loopStart);
  return source;
}

function addLfo(
  context: AudioContext,
  graph: ChannelGraph,
  target: AudioParam,
  frequency: number,
  depth: number,
): void {
  const oscillator = trackNode(graph, context.createOscillator());
  const modulation = trackNode(graph, context.createGain());
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  modulation.gain.value = depth;
  oscillator.connect(modulation);
  modulation.connect(target);
  graph.sources.push(oscillator);
  oscillator.start();
}

function disconnectGraph(graph: ChannelGraph): void {
  for (const source of graph.sources) {
    try {
      source.stop();
    } catch {
      // A partially initialized or already stopped source needs no further action.
    }
  }

  for (const node of graph.nodes) {
    node.disconnect();
  }

  graph.sources.length = 0;
  graph.nodes.length = 0;
}

function createChannelGraph(
  context: AudioContext,
  master: GainNode,
  channel: AmbientChannelId,
): ChannelGraph {
  const output = context.createGain();
  output.gain.value = 0;
  const graph: ChannelGraph = { output, nodes: [output], sources: [] };
  output.connect(master);

  const noise = (color: NoiseColor, duration: number): AudioBufferSourceNode =>
    addLoop(context, graph, createNoiseBuffer(context, color, duration), true);

  try {
    switch (channel) {
      case 'rain': {
        const rainfall = noise('white', 7.3);
        const texture = addFilter(context, graph, rainfall, 'bandpass', 2600, 0.55);
        const softened = addFilter(context, graph, texture, 'lowpass', 5900, 0.65);
        addGain(context, graph, softened, 0.32).connect(output);

        const distant = noise('pink', 9.7);
        const background = addFilter(context, graph, distant, 'lowpass', 1200, 0.7);
        addGain(context, graph, background, 0.29).connect(output);
        break;
      }

      case 'ocean': {
        const swell = noise('pink', 12.7);
        const body = addFilter(context, graph, swell, 'lowpass', 720, 0.7);
        const waves = addGain(context, graph, body, 0.48);
        waves.connect(output);
        addLfo(context, graph, waves.gain, 0.105, 0.23);
        addLfo(context, graph, waves.gain, 0.039, 0.07);
        addLfo(context, graph, body.frequency, 0.105, 310);

        const foam = noise('white', 8.9);
        const foamBand = addFilter(context, graph, foam, 'bandpass', 1650, 0.65);
        const foamGain = addGain(context, graph, foamBand, 0.085);
        foamGain.connect(output);
        addLfo(context, graph, foamGain.gain, 0.105, 0.06);
        break;
      }

      case 'brown': {
        const source = noise('brown', 10.1);
        const low = addFilter(context, graph, source, 'lowpass', 950, 0.7);
        const balanced = addFilter(context, graph, low, 'highpass', 24, 0.7);
        addGain(context, graph, balanced, 0.68).connect(output);
        break;
      }

      case 'pink': {
        const source = noise('pink', 10.7);
        const soft = addFilter(context, graph, source, 'lowpass', 10000, 0.65);
        addGain(context, graph, soft, 0.58).connect(output);
        break;
      }

      case 'cafe': {
        const room = noise('brown', 13.1);
        const warmth = addFilter(context, graph, room, 'lowpass', 480, 0.7);
        addGain(context, graph, warmth, 0.26).connect(output);

        const voices = noise('pink', 11.3);
        const murmur = addFilter(context, graph, voices, 'bandpass', 520, 0.72);
        const murmurGain = addGain(context, graph, murmur, 0.46);
        murmurGain.connect(output);
        addLfo(context, graph, murmurGain.gain, 0.19, 0.08);
        addLfo(context, graph, murmurGain.gain, 0.067, 0.05);
        addLfo(context, graph, murmur.frequency, 0.13, 90);

        const chatter = noise('pink', 8.3);
        const chatterBand = addFilter(context, graph, chatter, 'bandpass', 1350, 1.1);
        const chatterGain = addGain(context, graph, chatterBand, 0.17);
        chatterGain.connect(output);
        addLfo(context, graph, chatterGain.gain, 0.31, 0.045);
        addLfo(context, graph, chatterBand.frequency, 0.17, 180);

        const clinks = addLoop(context, graph, createCafeClinks(context));
        const clinkGain = addGain(context, graph, clinks, 0.65);
        clinkGain.connect(output);
        addLfo(context, graph, clinkGain.gain, 0.083, 0.1);
        break;
      }
    }

    return graph;
  } catch (error: unknown) {
    disconnectGraph(graph);
    throw error;
  }
}

export class AmbientAudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly channels = new Map<AmbientChannelId, ChannelGraph>();
  private volumes: AmbientVolumes = { ...SILENT_VOLUMES };
  private muted = false;
  private disposed = false;

  private hasAudibleVolume(): boolean {
    return !this.muted && AMBIENT_CHANNEL_META.some(({ id }) => this.volumes[id] > 0);
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined' || !this.hasAudibleVolume()) {
      return null;
    }

    if (this.context) {
      return this.context;
    }

    const browser = window as Window & {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioContextConstructor = browser.AudioContext ?? browser.webkitAudioContext;
    if (!AudioContextConstructor) {
      return null;
    }

    let context: AudioContext | null = null;
    try {
      context = new AudioContextConstructor();
      const master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      this.context = context;
      this.master = master;
      return context;
    } catch {
      if (context && context.state !== 'closed') {
        void context.close().catch(() => undefined);
      }
      return null;
    }
  }

  private applyVolumes(): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master || context.state === 'closed' || this.disposed) {
      return;
    }

    const time = context.currentTime;
    smoothGain(master.gain, this.muted ? 0 : 0.72, time);

    for (const { id } of AMBIENT_CHANNEL_META) {
      const volume = this.volumes[id];
      let graph = this.channels.get(id);

      if (!graph && volume > 0 && !this.muted) {
        graph = createChannelGraph(context, master, id);
        this.channels.set(id, graph);
      }

      if (graph) {
        smoothGain(graph.output.gain, volume, context.currentTime);
      }
    }
  }

  public setVolumes(volumes: AmbientVolumes): void {
    if (this.disposed) {
      return;
    }

    for (const { id } of AMBIENT_CHANNEL_META) {
      this.volumes[id] = clampVolume(volumes[id]);
    }

    if (this.hasAudibleVolume()) {
      void this.resume().catch(() => undefined);
    } else {
      this.applyVolumes();
    }
  }

  public setChannelVolume(channel: AmbientChannelId, volume: number): void {
    this.setVolumes({ ...this.volumes, [channel]: clampVolume(volume) });
  }

  public setMasterMuted(muted: boolean): void {
    if (this.disposed) {
      return;
    }

    this.muted = muted;
    this.setVolumes(this.volumes);
  }

  public sync(volumes: AmbientVolumes, muted: boolean): void {
    if (this.disposed) {
      return;
    }

    this.muted = muted;
    this.setVolumes(volumes);
  }

  /** Call from a user gesture if the browser blocks automatic playback. */
  public async resume(): Promise<void> {
    if (!this.hasAudibleVolume() || this.disposed) {
      return;
    }

    const context = this.ensureContext();
    if (!context || context.state === 'closed') {
      return;
    }

    const resuming = context.state === 'running' ? null : context.resume();
    this.applyVolumes();
    if (resuming) {
      await resuming;
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    for (const graph of this.channels.values()) {
      disconnectGraph(graph);
    }
    this.channels.clear();
    this.master?.disconnect();

    const context = this.context;
    this.context = null;
    this.master = null;
    this.volumes = { ...SILENT_VOLUMES };

    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined);
    }
  }
}
