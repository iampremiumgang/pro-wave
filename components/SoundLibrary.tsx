import React, { useState } from 'react';
import { Search, Download, Music, X, Play, Volume2 } from 'lucide-react';
import { AudioEngine } from '../services/audioUtils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImport: (buffer: AudioBuffer, name: string) => void;
  audioEngine: AudioEngine;
}

// Mock Library Data
const MOCK_CATEGORIES = ["Cinematic", "Foley", "Electronic", "Ambience", "Vocals", "Drums"];
const MOCK_SOUNDS = Array.from({ length: 50 }).map((_, i) => ({
  id: `snd-${i}`,
  name: `${MOCK_CATEGORIES[i % MOCK_CATEGORIES.length]} Sound FX ${i + 1}`,
  category: MOCK_CATEGORIES[i % MOCK_CATEGORIES.length],
  duration: (Math.random() * 5 + 1).toFixed(1)
}));

const SoundLibrary: React.FC<Props> = ({ isOpen, onClose, onImport, audioEngine }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredSounds = MOCK_SOUNDS.filter(s => 
    (category === 'All' || s.category === category) &&
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handlePreview = async (id: string) => {
     // Generate a simple beep/noise for preview
     const ctx = audioEngine.ctx;
     const osc = ctx.createOscillator();
     const gain = ctx.createGain();
     osc.type = 'sine';
     osc.frequency.setValueAtTime(220 + Math.random()*400, ctx.currentTime);
     osc.connect(gain);
     gain.connect(ctx.destination);
     osc.start();
     gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
     osc.stop(ctx.currentTime + 0.5);
  };

  const handleImport = async (item: typeof MOCK_SOUNDS[0]) => {
      setLoadingId(item.id);
      
      // Generate a dummy buffer to simulate download
      const ctx = audioEngine.ctx;
      const sr = ctx.sampleRate;
      const len = sr * parseFloat(item.duration);
      const buffer = ctx.createBuffer(2, len, sr);
      
      // Fill with noise/sine
      for (let c = 0; c < 2; c++) {
          const data = buffer.getChannelData(c);
          for (let i = 0; i < len; i++) {
             // Simple FM synth texture
             data[i] = Math.sin(i * 0.01 + Math.sin(i * 0.05)) * 0.5 * Math.exp(-3 * i / len);
          }
      }
      
      // Simulate network delay
      await new Promise(r => setTimeout(r, 500));
      
      onImport(buffer, item.name);
      setLoadingId(null);
      onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-gray-800 flex justify-between items-center bg-gray-950">
           <div className="flex items-center gap-3">
               <div className="bg-blue-600 p-2 rounded-lg"><Music size={20} className="text-white"/></div>
               <div>
                   <h2 className="text-xl font-bold text-white">Sound Library</h2>
                   <p className="text-xs text-gray-400">1000+ Royalty-Free Assets</p>
               </div>
           </div>
           <button onClick={onClose} className="text-gray-400 hover:text-white"><X size={24}/></button>
        </div>

        {/* Controls */}
        <div className="p-4 border-b border-gray-800 bg-gray-900 flex gap-4">
            <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 text-gray-500" size={18} />
                <input 
                    type="text" 
                    placeholder="Search sounds..." 
                    className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-10 pr-4 py-2 text-sm text-gray-200 focus:border-blue-500 focus:outline-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
            <select 
                className="bg-gray-950 border border-gray-700 rounded-lg px-4 py-2 text-sm text-gray-200 focus:border-blue-500 outline-none"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
            >
                <option value="All">All Categories</option>
                {MOCK_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 gap-2">
            {filteredSounds.map(item => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-gray-800/50 hover:bg-gray-800 rounded-lg border border-transparent hover:border-gray-700 transition-all group">
                    <div className="flex items-center gap-4">
                        <button onClick={() => handlePreview(item.id)} className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-blue-400 hover:bg-blue-600 hover:text-white transition-colors">
                            <Play size={18} fill="currentColor" className="ml-0.5" />
                        </button>
                        <div>
                            <div className="font-medium text-gray-200">{item.name}</div>
                            <div className="text-xs text-gray-500 flex items-center gap-2">
                                <span className="px-2 py-0.5 bg-gray-700 rounded-full">{item.category}</span>
                                <span>{item.duration}s</span>
                            </div>
                        </div>
                    </div>
                    
                    <button 
                        onClick={() => handleImport(item)}
                        disabled={loadingId === item.id}
                        className="px-4 py-2 bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white rounded-lg text-sm font-semibold transition-all flex items-center gap-2"
                    >
                        {loadingId === item.id ? (
                            "Downloading..."
                        ) : (
                            <>
                                <Download size={16} />
                                Import
                            </>
                        )}
                    </button>
                </div>
            ))}
            
            {filteredSounds.length === 0 && (
                <div className="text-center py-20 text-gray-500">
                    No sounds found matching your search.
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default SoundLibrary;