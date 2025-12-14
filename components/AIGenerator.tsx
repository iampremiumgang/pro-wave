import React, { useState } from 'react';
import { generateSpeech } from '../services/geminiService';
import { Wand2, Loader, X } from 'lucide-react';
import clsx from 'clsx';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAudioGenerated: (buffer: ArrayBuffer) => void;
}

const VOICES = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];

const AIGenerator: React.FC<Props> = ({ isOpen, onClose, onAudioGenerated }) => {
  const [prompt, setPrompt] = useState('');
  const [voice, setVoice] = useState('Puck');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const buffer = await generateSpeech(prompt, voice);
      onAudioGenerated(buffer);
      onClose();
    } catch (e: any) {
      setError(e.message || "Failed to generate audio.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-850 border border-gray-700 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-gray-900">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Wand2 className="text-purple-500" size={20} />
            AI Voice Generator
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">
              Text Prompt
            </label>
            <textarea
              className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm text-white focus:ring-2 focus:ring-purple-500 focus:outline-none resize-none"
              rows={4}
              placeholder="Enter text to generate speech..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>

          <div>
             <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">
              Voice Model
            </label>
            <div className="flex gap-2 flex-wrap">
                {VOICES.map(v => (
                    <button
                        key={v}
                        onClick={() => setVoice(v)}
                        className={clsx(
                            "px-3 py-1 rounded-full text-xs font-medium border transition-colors",
                            voice === v 
                                ? "bg-purple-600/20 border-purple-500 text-purple-300"
                                : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-500"
                        )}
                    >
                        {v}
                    </button>
                ))}
            </div>
          </div>

          {error && (
            <div className="text-red-400 text-xs bg-red-900/20 p-2 rounded border border-red-900">
              {error}
            </div>
          )}
        </div>

        <div className="p-4 bg-gray-900 flex justify-end gap-2">
            <button 
                onClick={onClose}
                className="px-4 py-2 text-sm text-gray-400 hover:text-white"
            >
                Cancel
            </button>
            <button
                onClick={handleGenerate}
                disabled={loading || !prompt.trim()}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-bold rounded flex items-center gap-2"
            >
                {loading ? <Loader className="animate-spin" size={16} /> : <Wand2 size={16} />}
                Generate
            </button>
        </div>
      </div>
    </div>
  );
};

export default AIGenerator;
