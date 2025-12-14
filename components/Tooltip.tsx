
import React from 'react';
import clsx from 'clsx';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  delay?: number;
}

const Tooltip: React.FC<TooltipProps> = ({ content, children, position = 'top', className, delay = 200 }) => {
  return (
    <div className={clsx("group relative inline-flex", className)}>
      {children}
      <div 
        className={clsx(
          "absolute pointer-events-none z-50 px-2 py-1 text-[10px] leading-tight font-medium text-white bg-gray-800 border border-gray-700 rounded shadow-xl opacity-0 transition-opacity duration-200 group-hover:opacity-100 whitespace-nowrap",
          {
            'bottom-full left-1/2 -translate-x-1/2 mb-2': position === 'top',
            'top-full left-1/2 -translate-x-1/2 mt-2': position === 'bottom',
            'right-full top-1/2 -translate-y-1/2 mr-2': position === 'left',
            'left-full top-1/2 -translate-y-1/2 ml-2': position === 'right',
          }
        )}
        style={{ transitionDelay: `${delay}ms` }}
      >
        {content}
        {/* Arrow */}
        <div 
          className={clsx("absolute w-2 h-2 bg-gray-800 border-gray-700 transform rotate-45", {
            'bottom-[-5px] left-1/2 -translate-x-1/2 border-b border-r': position === 'top',
            'top-[-5px] left-1/2 -translate-x-1/2 border-t border-l': position === 'bottom',
            'right-[-5px] top-1/2 -translate-y-1/2 border-t border-r': position === 'left',
            'left-[-5px] top-1/2 -translate-y-1/2 border-b border-l': position === 'right',
          })}
        ></div>
      </div>
    </div>
  );
};

export default Tooltip;
