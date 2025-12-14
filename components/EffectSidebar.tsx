
import React, { useMemo } from 'react';
import { AUDIO_EFFECTS } from '../constants';
import { EffectCategory } from '../types';
import clsx from 'clsx';
import { Sliders, Zap, Activity, Waves, Speaker, Mic } from 'lucide-react';
import Tooltip from './Tooltip';

interface Props {
  activeEffectId: string | null;
  onSelectEffect: (id: string) => void;
  onApplyEffect: () => void;
}

const CategoryIcon = ({ category }: { category: EffectCategory }) => {
    switch (category) {
        case EffectCategory.SPATIAL: return <Waves size={16} />;
        case EffectCategory.DYNAMICS: return <Activity size={16} />;
        case EffectCategory.DISTORTION: return <Zap size={16} />;
        case EffectCategory.FILTER_EQ: return <Sliders size={16} />;
        case EffectCategory.MODULATION: return <Speaker size={16} />;
        default: return <Mic size={16} />;
    }
}

const EffectSidebar: React.FC<Props> = ({ activeEffectId, onSelectEffect, onApplyEffect }) => {
  const groupedEffects = useMemo(() => {
    const groups: Partial<Record<EffectCategory, typeof AUDIO_EFFECTS>> = {};
    AUDIO_EFFECTS.forEach(eff => {
      if (!groups[eff.category]) groups[eff.category] = [];
      groups[eff.category]!.push(eff);
    });
    return groups;
  }, []);

  return (
    <div className="flex flex-col h-full bg-gray-900 border-l border-gray-800 w-80">
      <div className="p-4 border-b border-gray-800 bg-gray-850">
        <h2 className="font-bold text-gray-100 flex items-center gap-2">
            <Sliders size={18} className="text-primary-500" />
            Effect Library ({AUDIO_EFFECTS.length})
        </h2>
        <p className="text-xs text-gray-400 mt-1">Select an effect to preview</p>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-4 custom-scrollbar">
        {(Object.keys(groupedEffects) as EffectCategory[]).map(cat => (
          <div key={cat} className="space-y-1">
            <h3 className="text-xs font-bold text-gray-500 uppercase px-2 py-1 flex items-center gap-2">
                <CategoryIcon category={cat} />
                {cat}
            </h3>
            {groupedEffects[cat]?.map(eff => (
              <Tooltip key={eff.id} content={eff.description} position="left" delay={500} className="w-full">
                <button
                  onClick={() => onSelectEffect(eff.id)}
                  className={clsx(
                    "w-full text-left px-3 py-2 rounded-md text-sm transition-all border",
                    activeEffectId === eff.id
                      ? "bg-primary-900/30 border-primary-500 text-primary-400"
                      : "bg-transparent border-transparent text-gray-300 hover:bg-gray-800"
                  )}
                >
                  <div className="font-medium">{eff.name}</div>
                  <div className="text-[10px] opacity-60 truncate">{eff.description}</div>
                </button>
              </Tooltip>
            ))}
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-gray-800 bg-gray-850">
          <Tooltip content="Process the selected track with this effect (Destructive)" position="top" className="w-full">
            <button 
              disabled={!activeEffectId}
              onClick={onApplyEffect}
              className="w-full bg-primary-600 hover:bg-primary-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded shadow-lg transition-colors flex justify-center items-center gap-2"
            >
              <Zap size={16} />
              Apply to Track
            </button>
          </Tooltip>
      </div>
    </div>
  );
};

export default EffectSidebar;
