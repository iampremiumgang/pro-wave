import React, { useRef, useEffect, useCallback } from 'react';

interface Props {
  trackId: string;
  buffer: AudioBuffer | null;
  color?: string;
  height?: number;
  viewStart: number;
  viewDuration: number;
}

const WaveformDisplay: React.FC<Props> = React.memo(({ 
  trackId, buffer, color = '#60a5fa', height = 120, viewStart, viewDuration
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // Handle high DPI displays
    const dpr = window.devicePixelRatio || 1;
    const width = container.offsetWidth;
    
    // Resize canvas if needed
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    
    // Background
    ctx.fillStyle = '#111827'; 
    ctx.fillRect(0, 0, width, height);

    if (!buffer) {
        ctx.fillStyle = '#374151';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Empty Track', width / 2, height / 2 + 4);
        return;
    }

    const sampleRate = buffer.sampleRate;
    const numChannels = buffer.numberOfChannels;
    
    // Calculate indices based on viewStart and viewDuration
    const startSample = Math.floor(Math.max(0, viewStart) * sampleRate);
    const endSample = Math.floor(Math.min(buffer.duration, viewStart + viewDuration) * sampleRate);
    const visibleSamples = endSample - startSample;

    if (visibleSamples <= 0 || startSample >= buffer.length) return;

    // Samples per pixel
    const step = Math.ceil(visibleSamples / width);
    
    // Draw logic helper
    const drawChannel = (channelIndex: number, topOffset: number, drawHeight: number) => {
        const data = buffer.getChannelData(channelIndex);
        const amp = drawHeight / 2;
        const centerY = topOffset + amp;

        // Optimized striding
        const stride = Math.max(1, Math.floor(step / 20));

        ctx.lineWidth = 1;
        ctx.strokeStyle = color;
        ctx.beginPath();

        for (let i = 0; i < width; i++) {
            let min = 1.0;
            let max = -1.0;
            
            const currentSampleIdx = startSample + (i * step);
            
            if (currentSampleIdx >= data.length) break;

            for (let j = 0; j < step; j += stride) {
                const index = currentSampleIdx + j;
                if (index < data.length) {
                    const datum = data[index];
                    if (datum < min) min = datum;
                    if (datum > max) max = datum;
                }
            }
            
            if (min > max) { min = 0; max = 0; }

            const x = i;
            // Center is 0, -1 goes up, 1 goes down (canvas y increases down)
            // But visually we want inverted for waveform phase usually, but symmetric is fine.
            const yMin = centerY + (min * amp);
            const yMax = centerY + (max * amp);
            
            ctx.moveTo(x, yMin);
            ctx.lineTo(x, yMax);
        }
        ctx.stroke();
    };

    if (numChannels === 2) {
        // Stereo: Split view
        const channelHeight = height / 2;
        
        // Channel 0 (Left) - Top
        drawChannel(0, 0, channelHeight);
        
        // Channel Label
        ctx.fillStyle = '#9ca3af';
        ctx.font = '9px sans-serif';
        ctx.fillText('L', 4, 12);
        
        // Separator Line
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, channelHeight - 0.5, width, 1);

        // Channel 1 (Right) - Bottom
        drawChannel(1, channelHeight, channelHeight);
        
        // Channel Label
        ctx.fillStyle = '#9ca3af';
        ctx.fillText('R', 4, channelHeight + 12);
    } else {
        // Mono: Full height
        drawChannel(0, 0, height);
        // Mono Label
        ctx.fillStyle = '#9ca3af';
        ctx.font = '9px sans-serif';
        ctx.fillText('Mono', 4, 12);
    }

  }, [buffer, color, height, viewStart, viewDuration]);

  // Use ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const resizeObserver = new ResizeObserver(() => requestAnimationFrame(draw));
    resizeObserver.observe(container);
    requestAnimationFrame(draw);
    return () => resizeObserver.disconnect();
  }, [draw]);

  return (
    <div ref={containerRef} className="w-full h-full">
      <canvas ref={canvasRef} className="block" />
    </div>
  );
}, (prev, next) => {
    return (
        prev.trackId === next.trackId &&
        prev.buffer === next.buffer &&
        prev.color === next.color &&
        prev.height === next.height &&
        prev.viewStart === next.viewStart &&
        prev.viewDuration === next.viewDuration
    );
});

export default WaveformDisplay;