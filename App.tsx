import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AudioEngine } from './services/audioUtils';
import { EditorState, Track } from './types';
import WaveformDisplay from './components/WaveformDisplay';
import EffectSidebar from './components/EffectSidebar';
import AIGenerator from './components/AIGenerator';
import SoundLibrary from './components/SoundLibrary';
import MasteringModal from './components/MasteringModal';
import Tooltip from './components/Tooltip';
import ProGateModal from './components/ProGateModal';
import { Play, Pause, Square, Scissors, Upload, Wand2, Mic, Activity, Plus, Trash2, Volume2, Music, Layers, Settings, Headphones, Undo2, Redo2, Sliders, Crown, Search, ZoomIn, ZoomOut, Maximize, Crop } from 'lucide-react';
import clsx from 'clsx';

// Instantiate engine once
const engine = new AudioEngine();

const App: React.FC = () => {
  const [state, setState] = useState<EditorState>({
    isPlaying: false,
    currentTime: 0,
    maxDuration: 30, // Default to 30s view if empty
    zoom: 1,
    viewStartTime: 0,
    viewDuration: 30,
    selectionRange: null,
    activeTrackId: null,
    activeEffectId: null,
    masterVolume: 1,
    tracks: []
  });

  // History State
  const [history, setHistory] = useState<EditorState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isMasteringOpen, setIsMasteringOpen] = useState(false);
  const [isEffectsOpen, setIsEffectsOpen] = useState(false);
  
  // Pro Gate State
  const [isProModalOpen, setIsProModalOpen] = useState(false);
  const [pendingFeature, setPendingFeature] = useState<'library' | 'ai' | null>(null);
  const [isProUser, setIsProUser] = useState(false); // Simulated User State

  // Drag State for Selection
  const timelineRef = useRef<HTMLDivElement>(null);
  const [isDraggingSelection, setIsDraggingSelection] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [resizeMode, setResizeMode] = useState<'start' | 'end' | null>(null);

  // Drag State for Scrollbar
  const scrollbarRef = useRef<HTMLDivElement>(null);
  const [isDraggingScrollbar, setIsDraggingScrollbar] = useState(false);
  const [scrollStartX, setScrollStartX] = useState(0);
  const [initialViewStart, setInitialViewStart] = useState(0);


  // Initialize History
  useEffect(() => {
    if (history.length === 0) {
        const initialState = { ...state };
        setHistory([initialState]);
        setHistoryIndex(0);
    }
  }, []);

  // Animation Loop
  useEffect(() => {
    let animId: number;
    const update = () => {
      if (state.isPlaying) {
        setState(s => {
            const time = Math.max(0, engine.getCurrentTime());
            // Auto-scroll if playing past view
            let newViewStart = s.viewStartTime;
            if (time > s.viewStartTime + s.viewDuration) {
                newViewStart = time - (s.viewDuration * 0.1); // Keep playhead near left
            }
            return { ...s, currentTime: time, viewStartTime: Math.max(0, newViewStart) };
        });
        animId = requestAnimationFrame(update);
      }
    };
    if (state.isPlaying) {
      animId = requestAnimationFrame(update);
    }
    return () => cancelAnimationFrame(animId);
  }, [state.isPlaying]);

  // --- History Management ---

  const synchronizeEngine = useCallback((targetState: EditorState) => {
    const targetIds = new Set(targetState.tracks.map(t => t.id));
    const currentIds = engine.getTrackIds();
    
    // Remove deleted tracks
    currentIds.forEach(id => {
        if (!targetIds.has(id)) engine.removeTrack(id);
    });
    
    // Add or Update tracks
    targetState.tracks.forEach(track => {
        if (!engine.hasTrack(track.id)) {
            engine.addTrack(track.id);
            if (track.buffer) engine.loadTrackBuffer(track.id, track.buffer);
        } else {
            // Check buffer diff (pointer check)
            const currentBuffer = engine.getTrackBuffer(track.id);
            if (currentBuffer !== track.buffer && track.buffer) {
                 engine.loadTrackBuffer(track.id, track.buffer);
            }
        }
        // Update params
        engine.updateTrackVolume(track.id, track.isMuted ? 0 : track.volume);
        engine.updateTrackPan(track.id, track.pan);
    });
    
    // Sync Master
    if(engine.masterGain) engine.masterGain.gain.value = targetState.masterVolume;
  }, []);

  const pushToHistory = (newState: EditorState) => {
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push(newState);
      if (newHistory.length > 50) newHistory.shift();
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
      setState(newState);
  };

  const handleUndo = () => {
      if (historyIndex > 0) {
          const newIndex = historyIndex - 1;
          const targetState = history[newIndex];
          engine.stop();
          const stateToRestore = { ...targetState, isPlaying: false };
          setHistoryIndex(newIndex);
          setState(stateToRestore);
          synchronizeEngine(stateToRestore);
      }
  };

  const handleRedo = () => {
      if (historyIndex < history.length - 1) {
          const newIndex = historyIndex + 1;
          const targetState = history[newIndex];
          engine.stop();
          const stateToRestore = { ...targetState, isPlaying: false };
          setHistoryIndex(newIndex);
          setState(stateToRestore);
          synchronizeEngine(stateToRestore);
      }
  };

  const commitCurrentState = () => {
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push(state);
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
  };

  // --- Track Actions ---

  const addTrack = (name: string, buffer: AudioBuffer | null = null) => {
      const id = `track-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const newTrack: Track = {
          id, name, volume: 1, pan: 0, isMuted: false, isSoloed: false,
          buffer: buffer, duration: buffer ? buffer.duration : 0,
          color: `hsl(${Math.random() * 360}, 70%, 60%)`
      };

      const newMaxDuration = Math.max(state.maxDuration, newTrack.duration);
      
      const newState = {
          ...state,
          tracks: [...state.tracks, newTrack],
          maxDuration: newMaxDuration,
          viewDuration: state.tracks.length === 0 ? Math.max(10, newMaxDuration) : state.viewDuration, // Auto-fit first track
          activeTrackId: id
      };

      engine.addTrack(id);
      if (buffer) engine.loadTrackBuffer(id, buffer);
      pushToHistory(newState);
  };

  const removeTrack = (id: string) => {
      const newState = {
          ...state,
          tracks: state.tracks.filter(t => t.id !== id),
          activeTrackId: state.activeTrackId === id ? null : state.activeTrackId
      };
      engine.removeTrack(id);
      pushToHistory(newState);
      if (state.activeTrackId === id) setIsEffectsOpen(false);
  };

  const updateTrack = (id: string, updates: Partial<Track>, commit: boolean = true) => {
      const newTracks = state.tracks.map(t => {
          if (t.id !== id) return t;
          return { ...t, ...updates };
      });
      const newState = { ...state, tracks: newTracks };
      
      const track = newTracks.find(t => t.id === id);
      if (track) {
        if (updates.volume !== undefined || updates.isMuted !== undefined) {
             engine.updateTrackVolume(id, track.isMuted ? 0 : track.volume);
        }
        if (updates.pan !== undefined) {
             engine.updateTrackPan(id, track.pan);
        }
      }
      if (commit) pushToHistory(newState);
      else setState(newState);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const decoded = await engine.ctx.decodeAudioData(arrayBuffer);
            addTrack(file.name, decoded);
        } catch (err) {
            console.error("Error loading file:", err);
        }
    }
  };

  const handlePlayPause = () => {
    if (state.isPlaying) {
      engine.stop();
      setState(s => ({ ...s, isPlaying: false }));
    } else {
      engine.play(Math.max(0, state.currentTime)); // Ensure positive start time
      setState(s => ({ ...s, isPlaying: true }));
    }
  };

  const handleStop = () => {
    engine.stop();
    setState(s => ({ ...s, isPlaying: false, currentTime: 0 })); // Reset to 0 or start marker
  };

  // --- Editing Functions (Trim, Cut) ---

  const handleTrim = () => {
      if (!state.activeTrackId || !state.selectionRange) return;
      
      const track = state.tracks.find(t => t.id === state.activeTrackId);
      if (!track || !track.buffer) return;

      const { start, end } = state.selectionRange;
      if (start >= end) return;
      
      handleStop();
      
      engine.trimTrack(track.id, start, end);
      
      const newBuffer = engine.getTrackBuffer(track.id);
      if (newBuffer) {
          updateTrack(track.id, { buffer: newBuffer, duration: newBuffer.duration });
          setState(s => ({ 
              ...s, 
              selectionRange: null, 
              currentTime: 0 
          }));
      }
  };

  const handleCut = () => {
      if (!state.activeTrackId || !state.selectionRange) return;

      const track = state.tracks.find(t => t.id === state.activeTrackId);
      if (!track || !track.buffer) return;

      const { start, end } = state.selectionRange;
      if (start >= end) return;

      handleStop();

      engine.silenceTrack(track.id, start, end);

      const newBuffer = engine.getTrackBuffer(track.id);
      if (newBuffer) {
          updateTrack(track.id, { buffer: newBuffer });
          setState(s => ({ ...s, selectionRange: null }));
      }
  };


  const handleApplyEffect = async () => {
      if (state.activeTrackId && state.activeEffectId) {
          const track = state.tracks.find(t => t.id === state.activeTrackId);
          if (track) {
              handleStop();
              await engine.applyEffectToTrack(state.activeTrackId, state.activeEffectId);
              const newBuf = engine.getTrackBuffer(state.activeTrackId);
              if (newBuf) updateTrack(state.activeTrackId, { buffer: newBuf }); 
              setState(s => ({ ...s, activeEffectId: null }));
          }
      }
  };

  // --- Zoom & Navigation Logic ---

  const handleZoomSlider = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      const minDur = 0.5;
      const maxDur = state.maxDuration;
      const pct = (val - 1) / 99;
      const newDuration = maxDur * Math.pow(minDur/maxDur, pct);
      
      setState(s => ({
          ...s,
          viewDuration: newDuration,
          viewStartTime: Math.max(0, s.currentTime - (newDuration / 2))
      }));
  };

  const handleZoomIn = () => {
      setState(s => ({
          ...s,
          viewDuration: Math.max(0.5, s.viewDuration * 0.8),
          viewStartTime: Math.max(0, s.currentTime - (s.viewDuration * 0.8 / 2))
      }));
  };

  const handleZoomOut = () => {
      setState(s => ({
          ...s,
          viewDuration: Math.min(s.maxDuration * 1.5, s.viewDuration * 1.25),
          viewStartTime: Math.max(0, s.viewStartTime)
      }));
  };

  const handleZoomToFit = () => {
      setState(s => ({
          ...s,
          viewStartTime: 0,
          viewDuration: Math.max(s.maxDuration, 10)
      }));
  };

  const handleZoomToSelection = () => {
      if (state.selectionRange) {
          const len = state.selectionRange.end - state.selectionRange.start;
          setState(s => ({
              ...s,
              viewStartTime: Math.max(0, state.selectionRange!.start),
              viewDuration: Math.max(len, 0.5)
          }));
      } else if (state.activeTrackId) {
          const track = state.tracks.find(t => t.id === state.activeTrackId);
          if (track && track.duration > 0) {
              setState(s => ({
                  ...s,
                  viewStartTime: 0,
                  viewDuration: track.duration
              }));
          }
      } else {
          handleZoomToFit();
      }
  };

  // --- Scrollbar Logic ---
  
  const handleScrollbarMouseDown = (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDraggingScrollbar(true);
      setScrollStartX(e.clientX);
      setInitialViewStart(state.viewStartTime);
  };

  // --- Selection Resize Logic ---

  const handleSelectionResizeStart = (e: React.MouseEvent, edge: 'start' | 'end') => {
      e.stopPropagation();
      e.preventDefault();
      setResizeMode(edge);
  };

  const handleGlobalMouseMove = (e: MouseEvent) => {
      // 1. Resize Selection
      if (resizeMode && state.selectionRange && timelineRef.current) {
         const rect = timelineRef.current.getBoundingClientRect();
         const x = e.clientX - rect.left;
         const ratio = Math.max(0, Math.min(1, x / rect.width));
         const time = Math.max(0, state.viewStartTime + (ratio * state.viewDuration));
         
         setState(s => {
             if (!s.selectionRange) return s;
             const { start, end } = s.selectionRange;
             let newRange = { start, end };
             
             if (resizeMode === 'start') {
                 newRange.start = Math.min(time, end - 0.05);
             } else {
                 newRange.end = Math.max(time, start + 0.05);
             }
             return { ...s, selectionRange: newRange };
         });
      }

      // 2. Timeline Drag Creation (New Selection)
      else if (isDraggingSelection && timelineRef.current) {
        const rect = timelineRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const ratio = Math.max(0, Math.min(1, x / rect.width));
        const time = Math.max(0, state.viewStartTime + (ratio * state.viewDuration));
        
        setState(s => ({
            ...s,
            selectionRange: {
                start: Math.min(dragStartX, time),
                end: Math.max(dragStartX, time)
            }
        }));
      }

      // 3. Scrollbar Drag
      if (isDraggingScrollbar && scrollbarRef.current) {
          const rect = scrollbarRef.current.getBoundingClientRect();
          const deltaX = e.clientX - scrollStartX;
          const ratioDelta = deltaX / rect.width;
          const timeDelta = ratioDelta * state.maxDuration;
          
          setState(s => ({
              ...s,
              viewStartTime: Math.max(0, Math.min(s.maxDuration - s.viewDuration, initialViewStart + timeDelta))
          }));
      }
  };

  const handleGlobalMouseUp = () => {
      if (isDraggingSelection) setIsDraggingSelection(false);
      if (resizeMode) setResizeMode(null);
      if (isDraggingScrollbar) setIsDraggingScrollbar(false);
  };

  useEffect(() => {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
      return () => {
          window.removeEventListener('mousemove', handleGlobalMouseMove);
          window.removeEventListener('mouseup', handleGlobalMouseUp);
      };
  }, [isDraggingSelection, isDraggingScrollbar, resizeMode, dragStartX, scrollStartX, initialViewStart, state.viewStartTime, state.viewDuration, state.maxDuration]);

  // --- Timeline Interactions ---

  const getTimelineTime = (e: React.MouseEvent | React.TouchEvent) => {
      if (!timelineRef.current) return 0;
      const rect = timelineRef.current.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
      const x = clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, x / rect.width));
      return Math.max(0, state.viewStartTime + (ratio * state.viewDuration));
  };

  const handleTimelineMouseDown = (e: React.MouseEvent) => {
      const time = getTimelineTime(e);
      setDragStartX(time);
      setIsDraggingSelection(true);
      setState(s => ({ ...s, selectionRange: { start: time, end: time } }));
  };

  const handleTimelineMouseUpLocal = (e: React.MouseEvent) => {
      if (isDraggingSelection && !resizeMode) {
          const time = getTimelineTime(e);
          if (Math.abs(time - dragStartX) < (state.viewDuration * 0.01)) {
              const wasPlaying = state.isPlaying;
              if (wasPlaying) engine.stop();
              setState(s => ({ ...s, currentTime: time, selectionRange: null, isPlaying: wasPlaying }));
              if (wasPlaying) engine.play(time);
          }
      }
  };

  const handleFeatureAccess = (feature: 'library' | 'ai') => {
      if (isProUser) {
          if (feature === 'library') setIsLibraryOpen(true);
          if (feature === 'ai') setIsAIModalOpen(true);
      } else {
          setPendingFeature(feature);
          setIsProModalOpen(true);
      }
  };
  
  const handleProUpgrade = () => {
      setIsProModalOpen(false);
      setPendingFeature(null);
  };

  const zoomSliderValue = 100 * (1 - Math.min(1, state.viewDuration / state.maxDuration));

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-gray-100 font-sans selection:bg-primary-500/30 overflow-hidden">
      
      {/* Top Bar */}
      <header className="h-14 border-b border-gray-800 bg-gray-900 flex items-center justify-between px-4 shrink-0 z-20">
        <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-primary-500 to-purple-600 w-8 h-8 rounded-lg flex items-center justify-center shadow-lg shadow-primary-500/20">
                <Layers className="text-white" size={20} />
            </div>
            <div>
                <h1 className="font-bold text-base tracking-tight leading-none">ProWave <span className="text-primary-400 font-light">DAW</span></h1>
                <span className="text-[10px] text-gray-500 font-mono tracking-wider">MULTI-TRACK EDITOR</span>
            </div>
            {isProUser && <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-yellow-500 to-orange-500 text-[10px] font-bold text-white shadow-sm ml-2">PRO</span>}
        </div>

        <div className="flex items-center gap-3">
             <div className="flex items-center gap-1 bg-gray-800 rounded p-1 mr-2">
                <Tooltip content="Undo last action">
                    <button onClick={handleUndo} disabled={historyIndex <= 0} className="p-1.5 hover:bg-gray-700 rounded text-gray-400 disabled:opacity-30">
                        <Undo2 size={16} />
                    </button>
                </Tooltip>
                <Tooltip content="Redo last action">
                    <button onClick={handleRedo} disabled={historyIndex >= history.length - 1} className="p-1.5 hover:bg-gray-700 rounded text-gray-400 disabled:opacity-30">
                        <Redo2 size={16} />
                    </button>
                </Tooltip>
             </div>

             {/* Precise Selection Inputs & Edit Tools */}
             {state.selectionRange && (
                 <div className="flex items-center gap-2 bg-gray-800/50 border border-gray-700 rounded px-2 py-1 mr-2 animate-in fade-in slide-in-from-top-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase">Selection</span>
                    <input 
                        type="number" 
                        value={state.selectionRange.start.toFixed(2)}
                        onChange={(e) => setState(s => ({...s, selectionRange: { ...s.selectionRange!, start: parseFloat(e.target.value) }}))}
                        className="w-14 bg-gray-900 border border-gray-600 rounded px-1 py-0.5 text-xs text-center focus:border-primary-500 outline-none"
                        step="0.1"
                    />
                    <span className="text-gray-500">-</span>
                    <input 
                        type="number" 
                        value={state.selectionRange.end.toFixed(2)}
                        onChange={(e) => setState(s => ({...s, selectionRange: { ...s.selectionRange!, end: parseFloat(e.target.value) }}))}
                        className="w-14 bg-gray-900 border border-gray-600 rounded px-1 py-0.5 text-xs text-center focus:border-primary-500 outline-none"
                        step="0.1"
                    />
                    <div className="w-px h-4 bg-gray-600 mx-1"></div>
                    
                    <Tooltip content="Trim (Crop) to Selection">
                        <button onClick={handleTrim} className="p-1 hover:bg-primary-600 hover:text-white rounded text-primary-400 transition-colors">
                            <Crop size={14} />
                        </button>
                    </Tooltip>
                    <Tooltip content="Cut (Silence) Selection">
                        <button onClick={handleCut} className="p-1 hover:bg-red-600 hover:text-white rounded text-red-400 transition-colors">
                            <Scissors size={14} />
                        </button>
                    </Tooltip>
                 </div>
             )}

             {/* Zoom Controls */}
             <div className="flex items-center gap-2 bg-gray-800 rounded px-2 py-1 mr-2">
                <ZoomOut size={14} className="text-gray-500" />
                <input 
                    type="range" min="1" max="100" step="1"
                    value={zoomSliderValue}
                    onChange={handleZoomSlider}
                    className="w-24 h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-gray-300 [&::-webkit-slider-thumb]:rounded-full hover:[&::-webkit-slider-thumb]:bg-white"
                />
                <ZoomIn size={14} className="text-gray-500" />
                
                <div className="w-px h-4 bg-gray-700 mx-1"></div>

                <Tooltip content="Zoom to Selection / Active Track">
                    <button onClick={handleZoomToSelection} className="p-1 hover:bg-gray-700 rounded text-primary-400">
                        <Search size={16} />
                    </button>
                </Tooltip>
                <Tooltip content="Fit Project to Screen">
                    <button onClick={handleZoomToFit} className="p-1 hover:bg-gray-700 rounded text-gray-400">
                        <Maximize size={16} />
                    </button>
                </Tooltip>
             </div>

             {state.activeTrackId && (
                 <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                     <Tooltip content="Toggle Effect Library for selected track">
                        <button 
                            onClick={() => setIsEffectsOpen(!isEffectsOpen)}
                            className={clsx(
                                "flex items-center gap-2 px-3 py-1.5 border rounded text-xs font-bold transition-all shadow-md",
                                isEffectsOpen ? "bg-primary-600 border-primary-500 text-white" : "bg-gray-800 border-gray-700 text-gray-300"
                            )}
                        >
                            <Sliders size={14} />
                            Effect Library
                        </button>
                    </Tooltip>
                 </div>
             )}
            <div className="h-6 w-px bg-gray-700 mx-1"></div>
            <Tooltip content="Browse 1000+ sound effects">
                 <button onClick={() => handleFeatureAccess('library')} className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded text-xs font-medium transition-all group">
                    <Music size={14} className="text-blue-400 group-hover:text-blue-300" />
                    Sound Library {!isProUser && <Crown size={10} className="text-yellow-500" />}
                </button>
            </Tooltip>
             <Tooltip content="Automatically master your audio with AI">
                 <button onClick={() => setIsMasteringOpen(true)} className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 rounded text-xs font-bold transition-all shadow-lg text-white">
                    <Settings size={14} /> AI Mastering
                </button>
             </Tooltip>
            <Tooltip content="Generate speech or sound with Gemini AI">
                <button onClick={() => handleFeatureAccess('ai')} className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 rounded text-xs font-bold transition-all shadow-lg text-white">
                    <Wand2 size={14} /> AI Generator {!isProUser && <div className="bg-black/20 rounded p-0.5"><Crown size={10} className="text-yellow-300" /></div>}
                </button>
            </Tooltip>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Left: Track Controls + Timeline */}
        <div className="flex-1 flex flex-col min-w-0 bg-gray-950 relative">
            
            {/* Transport Toolbar */}
            <div className="h-12 border-b border-gray-800 bg-gray-900/80 backdrop-blur flex items-center px-4 gap-4 shrink-0 justify-between">
                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-1">
                        <Tooltip content={state.isPlaying ? "Pause" : "Play"}>
                            <button onClick={handlePlayPause} className={clsx("p-2 rounded hover:bg-gray-700 transition-colors", state.isPlaying ? "text-primary-400" : "text-gray-300")}>
                                {state.isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                            </button>
                        </Tooltip>
                        <Tooltip content="Stop">
                            <button onClick={handleStop} className="p-2 rounded hover:bg-gray-700 text-gray-300 transition-colors">
                                <Square size={16} fill="currentColor" />
                            </button>
                        </Tooltip>
                    </div>
                    <div className="font-mono text-xl text-primary-400 tabular-nums px-3">
                        {state.currentTime.toFixed(3)}<span className="text-gray-600 text-sm">s</span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Tooltip content="Create a new empty track">
                        <button onClick={() => addTrack(`Audio ${state.tracks.length + 1}`)} className="flex items-center gap-2 px-3 py-1.5 bg-primary-600/20 text-primary-400 hover:bg-primary-600/30 border border-primary-600/50 rounded text-xs font-bold">
                            <Plus size={14} /> Add Track
                        </button>
                    </Tooltip>
                    <Tooltip content="Import audio file from computer">
                        <label className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded text-xs text-gray-300 cursor-pointer border border-gray-700">
                            <Upload size={14} /> Import File
                            <input type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
                        </label>
                    </Tooltip>
                </div>
            </div>

            {/* Timeline View */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gray-950 flex flex-col relative custom-scrollbar">
                
                {/* Timeline Header (Ruler) */}
                <div className="h-6 bg-gray-900 border-b border-gray-800 flex sticky top-0 z-30">
                    <div className="w-64 border-r border-gray-800 shrink-0 bg-gray-900"></div> {/* Sidebar Spacer */}
                    <div 
                        ref={timelineRef}
                        className="flex-1 relative cursor-crosshair overflow-hidden" 
                        onMouseDown={handleTimelineMouseDown}
                        onMouseUp={handleTimelineMouseUpLocal}
                    >
                        {/* Ruler Ticks */}
                        {[...Array(11)].map((_, i) => {
                            const time = state.viewStartTime + (i * (state.viewDuration / 10));
                            return (
                                <div key={i} className="absolute top-0 bottom-0 border-l border-gray-700/30 text-[10px] text-gray-500 pl-1 pt-1 select-none pointer-events-none" style={{ left: `${i * 10}%` }}>
                                    {time.toFixed(1)}s
                                </div>
                            );
                        })}
                        
                        {/* Selection Overlay on Ruler */}
                        {state.selectionRange && (
                            <div 
                                className="absolute top-0 h-full bg-blue-500/30 border-x border-blue-400 z-10 pointer-events-none"
                                style={{
                                    left: `${((state.selectionRange.start - state.viewStartTime) / state.viewDuration) * 100}%`,
                                    width: `${((state.selectionRange.end - state.selectionRange.start) / state.viewDuration) * 100}%`
                                }}
                            />
                        )}

                        {/* Playhead Handle */}
                         <div 
                            className="absolute top-0 w-px bg-red-500 h-full pointer-events-none z-20"
                            style={{ left: `${((state.currentTime - state.viewStartTime) / state.viewDuration) * 100}%` }}
                        >
                            <div className="w-3 h-3 bg-red-500 transform -translate-x-1/2 rotate-45 -mt-1.5 shadow"></div>
                        </div>
                    </div>
                </div>

                {/* Tracks Area */}
                <div className="flex-1 pb-20 relative min-h-[300px]" 
                     onMouseDown={handleTimelineMouseDown}
                     onMouseUp={handleTimelineMouseUpLocal}
                >
                    {/* Background Grid - mapped to ruler */}
                    <div className="absolute inset-0 left-64 pointer-events-none">
                         {[...Array(11)].map((_, i) => (
                            <div key={i} className="absolute top-0 bottom-0 border-l border-gray-800/30" style={{ left: `${i * 10}%` }}></div>
                         ))}
                         
                         {/* Selection Overlay with Handles */}
                         {state.selectionRange && (
                            <div className="absolute inset-0 pointer-events-auto">
                                {/* Body */}
                                <div 
                                    className="absolute top-0 bottom-0 bg-blue-500/10 border-x border-blue-500/20"
                                    style={{
                                        left: `${((state.selectionRange.start - state.viewStartTime) / state.viewDuration) * 100}%`,
                                        width: `${((state.selectionRange.end - state.selectionRange.start) / state.viewDuration) * 100}%`
                                    }}
                                />
                                {/* Left Handle */}
                                <div 
                                    className="absolute top-0 bottom-0 w-3 -ml-1.5 cursor-ew-resize hover:bg-blue-500/20 z-30 group flex justify-center"
                                    style={{ left: `${((state.selectionRange.start - state.viewStartTime) / state.viewDuration) * 100}%` }}
                                    onMouseDown={(e) => handleSelectionResizeStart(e, 'start')}
                                >
                                    <div className="h-full w-px bg-blue-400 group-hover:bg-blue-300 shadow-[0_0_5px_rgba(59,130,246,0.5)]"></div>
                                </div>
                                {/* Right Handle */}
                                <div 
                                    className="absolute top-0 bottom-0 w-3 -ml-1.5 cursor-ew-resize hover:bg-blue-500/20 z-30 group flex justify-center"
                                    style={{ left: `${((state.selectionRange.end - state.viewStartTime) / state.viewDuration) * 100}%` }}
                                    onMouseDown={(e) => handleSelectionResizeStart(e, 'end')}
                                >
                                    <div className="h-full w-px bg-blue-400 group-hover:bg-blue-300 shadow-[0_0_5px_rgba(59,130,246,0.5)]"></div>
                                </div>
                            </div>
                        )}
                        
                        {/* Playhead Line Body */}
                        <div 
                            className="absolute top-0 bottom-0 w-px bg-red-500/80 z-20 shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                            style={{ left: `${((state.currentTime - state.viewStartTime) / state.viewDuration) * 100}%` }}
                        ></div>
                    </div>

                    {state.tracks.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-500 gap-4 pointer-events-none">
                            <Headphones size={48} className="opacity-20" />
                            <p>No tracks. Add a track or import audio to begin.</p>
                        </div>
                    )}

                    {state.tracks.map(track => (
                        <div key={track.id} className={clsx("flex h-32 border-b border-gray-800 group relative z-0", state.activeTrackId === track.id ? "bg-gray-900" : "bg-gray-950")}>
                            
                            {/* Track Controls (Sidebar) */}
                            <div className="w-64 bg-gray-900 border-r border-gray-800 shrink-0 p-3 flex flex-col gap-2 relative z-20" 
                                 onClick={(e) => { e.stopPropagation(); setState(s => ({...s, activeTrackId: track.id})); }}>
                                <div className={clsx("absolute left-0 top-0 bottom-0 w-1", state.activeTrackId === track.id ? "bg-primary-500" : "bg-transparent")}></div>
                                
                                <div className="flex justify-between items-start">
                                    <input 
                                        className="bg-transparent text-sm font-bold text-gray-200 w-32 focus:outline-none focus:border-b border-gray-600 truncate"
                                        value={track.name}
                                        onChange={(e) => updateTrack(track.id, { name: e.target.value }, false)}
                                        onBlur={() => commitCurrentState()}
                                    />
                                    <button onClick={(e) => { e.stopPropagation(); removeTrack(track.id); }} className="text-gray-600 hover:text-red-400 p-1">
                                        <Trash2 size={14} />
                                    </button>
                                </div>

                                <div className="flex gap-2 mt-1">
                                    <button onClick={(e) => { e.stopPropagation(); updateTrack(track.id, { isMuted: !track.isMuted })}}
                                            className={clsx("px-2 py-0.5 text-[10px] font-bold rounded border uppercase", track.isMuted ? "bg-red-900/50 text-red-400 border-red-800" : "bg-gray-800 text-gray-400 border-gray-700")}>M</button>
                                    <button onClick={(e) => { e.stopPropagation(); updateTrack(track.id, { isSoloed: !track.isSoloed })}}
                                            className={clsx("px-2 py-0.5 text-[10px] font-bold rounded border uppercase", track.isSoloed ? "bg-yellow-900/50 text-yellow-400 border-yellow-800" : "bg-gray-800 text-gray-400 border-gray-700")}>S</button>
                                </div>

                                <div className="space-y-1 mt-auto">
                                    <div className="flex items-center gap-2">
                                        <Volume2 size={12} className="text-gray-500" />
                                        <input type="range" min="0" max="1.5" step="0.01" value={track.volume}
                                                onChange={(e) => updateTrack(track.id, { volume: parseFloat(e.target.value) }, false)}
                                                onMouseUp={(e) => {e.stopPropagation(); commitCurrentState();}}
                                                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:bg-gray-400 [&::-webkit-slider-thumb]:rounded-full" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-gray-500 w-3">L</span>
                                        <input type="range" min="-1" max="1" step="0.1" value={track.pan}
                                                onChange={(e) => updateTrack(track.id, { pan: parseFloat(e.target.value) }, false)}
                                                onMouseUp={(e) => {e.stopPropagation(); commitCurrentState();}}
                                                className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:bg-gray-400 [&::-webkit-slider-thumb]:rounded-full" />
                                        <span className="text-[10px] text-gray-500 w-3">R</span>
                                    </div>
                                </div>
                            </div>

                            {/* Track Waveform */}
                            <div className="flex-1 relative cursor-crosshair">
                                <div className="absolute inset-0" 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!isDraggingSelection && !resizeMode) {
                                            setState(s => ({...s, activeTrackId: track.id}));
                                            const t = getTimelineTime(e);
                                            setState(s => ({...s, currentTime: t, selectionRange: null}));
                                            if (state.isPlaying) engine.play(t);
                                        }
                                    }}
                                >
                                    <WaveformDisplay 
                                        trackId={track.id}
                                        buffer={track.buffer}
                                        color={track.color}
                                        height={128}
                                        viewStart={state.viewStartTime}
                                        viewDuration={state.viewDuration}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bottom Scrollbar / Navigator */}
            <div className="h-4 bg-gray-900 border-t border-gray-800 flex">
                <div className="w-64 border-r border-gray-800 shrink-0"></div>
                <div className="flex-1 relative bg-gray-950" ref={scrollbarRef} onMouseDown={handleScrollbarMouseDown}>
                     {/* The Track (Total Duration) */}
                     {/* The Thumb (Current View) */}
                     <div 
                        className="absolute top-1 bottom-1 bg-gray-600 rounded-full hover:bg-gray-500 cursor-grab active:cursor-grabbing"
                        style={{
                            left: `${(state.viewStartTime / Math.max(state.maxDuration, 1)) * 100}%`,
                            width: `${Math.min(100, (state.viewDuration / Math.max(state.maxDuration, 1)) * 100)}%`
                        }}
                     ></div>
                </div>
            </div>
        </div>

        {/* Sidebar */}
        {isEffectsOpen && (
            <EffectSidebar 
                activeEffectId={state.activeTrackId ? (state.activeEffectId || null) : null}
                onSelectEffect={(id) => setState(s => ({ ...s, activeEffectId: id }))}
                onApplyEffect={handleApplyEffect}
            />
        )}
      </div>
      
      {/* Modals */}
      <ProGateModal isOpen={isProModalOpen} onClose={() => { setIsProModalOpen(false); setPendingFeature(null); }} onUpgrade={handleProUpgrade} featureName={pendingFeature === 'library' ? 'Sound Library' : 'AI Generation'} />
      <AIGenerator isOpen={isAIModalOpen} onClose={() => setIsAIModalOpen(false)} onAudioGenerated={(buffer) => { engine.ctx.decodeAudioData(buffer).then(decoded => addTrack("AI Generated Voice", decoded)); }} />
      <SoundLibrary isOpen={isLibraryOpen} onClose={() => setIsLibraryOpen(false)} audioEngine={engine} onImport={(buffer, name) => addTrack(name, buffer)} />
      <MasteringModal isOpen={isMasteringOpen} onClose={() => setIsMasteringOpen(false)} audioEngine={engine} />
    </div>
  );
};

export default App;