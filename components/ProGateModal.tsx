import React from 'react';
import { Crown, Check, X, Sparkles } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
  featureName: string;
}

const ProGateModal: React.FC<Props> = ({ isOpen, onClose, onUpgrade, featureName }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-gradient-to-b from-gray-900 to-gray-950 border border-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden relative scale-100">
        
        {/* Decorative Background Elements */}
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-purple-900/20 to-transparent pointer-events-none"></div>
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-primary-500/20 rounded-full blur-3xl pointer-events-none"></div>

        <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors z-10"
        >
            <X size={20} />
        </button>

        <div className="p-8 flex flex-col items-center text-center relative z-0">
            <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/20 mb-6 transform rotate-3">
                <Crown size={32} className="text-white" />
            </div>

            <h2 className="text-2xl font-bold text-white mb-2">Upgrade to Pro</h2>
            <p className="text-gray-400 text-sm mb-6 max-w-xs leading-relaxed">
                Unlock {featureName} and take your audio production to the next level.
            </p>

            <div className="w-full bg-gray-800/50 rounded-xl p-4 mb-6 border border-gray-700/50">
                <div className="space-y-3 text-left">
                    <div className="flex items-center gap-3 text-sm text-gray-300">
                        <div className="bg-green-500/20 p-1 rounded-full text-green-400 shrink-0"><Check size={12} /></div>
                        <span>Unlimited AI Generations</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-300">
                        <div className="bg-green-500/20 p-1 rounded-full text-green-400 shrink-0"><Check size={12} /></div>
                        <span>Full Sound Library Access (1000+)</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-300">
                        <div className="bg-green-500/20 p-1 rounded-full text-green-400 shrink-0"><Check size={12} /></div>
                        <span>Advanced AI Mastering Tools</span>
                    </div>
                     <div className="flex items-center gap-3 text-sm text-gray-300">
                        <div className="bg-green-500/20 p-1 rounded-full text-green-400 shrink-0"><Check size={12} /></div>
                        <span>High-Quality Lossless Export</span>
                    </div>
                </div>
            </div>

            <button 
                onClick={onUpgrade}
                className="w-full py-3 bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-400 hover:to-orange-500 text-white font-bold rounded-xl shadow-lg shadow-orange-900/20 flex items-center justify-center gap-2 transition-all transform active:scale-[0.98]"
            >
                <Sparkles size={18} />
                Unlock Pro - $9.99/mo
            </button>
            <p className="text-[10px] text-gray-500 mt-4">
                7-day free trial. No commitment. Cancel anytime.
            </p>
        </div>
      </div>
    </div>
  );
};

export default ProGateModal;