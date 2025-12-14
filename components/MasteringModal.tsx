import React, { useState } from 'react';
import { getMasteringSettings } from '../services/geminiService';
import { AudioEngine } from '../services/audioUtils';
import { Wand2, Loader, CheckCircle, Sliders } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  audioEngine: AudioEngine;
}

const GENRES = ["Podcast", "Voiceover", "Rock", "Pop", "Electronic", "Jazz", "Hip Hop", "Classical"];

const MasteringModal: React.FC<Props> = ({ isOpen, onClose, audioEngine }) => {
  const [genre, setGenre] = useState('Podcast');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<any>(null);

  if (!isOpen) return null;

  const handleMaster = async () => {
      setProcessing(true);
      try {
          const settings = await getMasteringSettings(genre);
          setResult(settings);
          audioEngine.applyMastering(settings.eq, settings.compressor);
      } catch (e) {
          console.error(e);
      } finally {
          setProcessing(false);
      }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
        <div className="bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-gray-800 bg-gray-950 flex justify-between items-center">
                 <h3 className="font-bold text-white flex items-center gap-2">
                     <Wand2 className="text-purple-500" size={20} />
                     AI Mastering Assistant
                 </h3>
                 <button onClick={onClose} className="text-gray-500 hover:text-white">&times;</button>
            </div>

            <div className="p-6 space-y-6">
                {!result ? (
                    <>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-400 font-semibold uppercase">Target Genre / Style</label>
                            <div className="grid grid-cols-2 gap-2">
                                {GENRES.map(g => (
                                    <button 
                                        key={g} 
                                        onClick={() => setGenre(g)}
                                        className={`px-3 py-2 text-sm rounded-lg border text-left transition-all ${genre === g ? 'bg-purple-900/40 border-purple-500 text-purple-300' : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750'}`}
                                    >
                                        {g}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button 
                            onClick={handleMaster}
                            disabled={processing}
                            className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-lg text-white font-bold shadow-lg shadow-purple-900/50 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                        >
                            {processing ? <Loader className="animate-spin" size={18} /> : <Wand2 size={18} />}
                            {processing ? "Analyzing & Generating..." : "Master Audio"}
                        </button>
                    </>
                ) : (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
                        <div className="bg-green-900/20 border border-green-800 p-4 rounded-lg flex items-center gap-3 text-green-400">
                            <CheckCircle size={24} />
                            <div>
                                <div className="font-bold">Mastering Applied</div>
                                <div className="text-xs opacity-80">Settings have been applied to the master bus.</div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 uppercase flex items-center gap-2"><Sliders size={12}/> Applied Settings</h4>
                            <div className="bg-gray-800 rounded p-3 text-xs space-y-2 font-mono text-gray-300">
                                <div className="flex justify-between">
                                    <span>Low EQ ({audioEngine.masterLowEQ.frequency.value}Hz)</span>
                                    <span className="text-purple-400">{result.eq.low > 0 ? '+' : ''}{result.eq.low} dB</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Mid EQ ({audioEngine.masterMidEQ.frequency.value}Hz)</span>
                                    <span className="text-purple-400">{result.eq.mid > 0 ? '+' : ''}{result.eq.mid} dB</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>High EQ ({audioEngine.masterHighEQ.frequency.value}Hz)</span>
                                    <span className="text-purple-400">{result.eq.high > 0 ? '+' : ''}{result.eq.high} dB</span>
                                </div>
                                <div className="border-t border-gray-700 my-2 pt-2"></div>
                                <div className="flex justify-between">
                                    <span>Comp Threshold</span>
                                    <span className="text-blue-400">{result.compressor.threshold} dB</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Comp Ratio</span>
                                    <span className="text-blue-400">{result.compressor.ratio}:1</span>
                                </div>
                            </div>
                        </div>

                        <button onClick={onClose} className="w-full py-2 bg-gray-700 hover:bg-gray-600 text-white rounded font-medium">
                            Done
                        </button>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default MasteringModal;