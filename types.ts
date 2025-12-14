
export enum EffectCategory {
  SPATIAL = 'Spatial',
  DYNAMICS = 'Dynamics',
  FILTER_EQ = 'Filter & EQ',
  DISTORTION = 'Distortion',
  MODULATION = 'Modulation',
  PITCH_TIME = 'Pitch & Time',
}

export interface AudioEffect {
  id: string;
  name: string;
  category: EffectCategory;
  description: string;
  apply: (ctx: BaseAudioContext, source: AudioNode, destination: AudioNode, params?: any) => AudioNode;
  params?: any; 
}

export interface Track {
  id: string;
  name: string;
  volume: number;
  pan: number;
  isMuted: boolean;
  isSoloed: boolean;
  buffer: AudioBuffer | null;
  duration: number;
  color: string;
}

export interface MasteringSettings {
  eq: {
    low: number;
    mid: number;
    high: number;
  };
  compressor: {
    threshold: number;
    ratio: number;
  };
}

export interface EditorState {
  isPlaying: boolean;
  currentTime: number;
  maxDuration: number;
  zoom: number;
  viewStartTime: number;
  viewDuration: number;
  selectionRange: { start: number; end: number } | null;
  activeTrackId: string | null;
  activeEffectId: string | null;
  masterVolume: number;
  tracks: Track[];
}

export type ProcessingStatus = 'idle' | 'processing' | 'generating' | 'mastering';
