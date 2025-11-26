import React from 'react';
import { BarVisualizer, type TrackReference } from '@livekit/components-react';
import { cn } from '@/lib/utils';

interface CustomVisualizerProps {
    state: string;
    trackRef?: TrackReference;
}

export function CustomVisualizer({ state, trackRef }: CustomVisualizerProps) {
    return (
        <div className="relative flex flex-col items-center justify-center">
            {/* Circular Container - Large and White */}
            <div className="relative w-72 h-72 rounded-full bg-white shadow-2xl flex items-center justify-center overflow-hidden z-10 mb-8">
                {trackRef ? (
                    <BarVisualizer
                        state={state as any}
                        barCount={7}
                        trackRef={trackRef}
                        className="h-32 w-48 flex items-center justify-center gap-2 [&>div]:bg-gradient-to-t [&>div]:from-indigo-500 [&>div]:to-purple-500 [&>div]:rounded-full"
                        style={{ height: '128px' }}
                        options={{ minHeight: 20, maxHeight: 100 }}
                    />
                ) : (
                    // Loading/Connecting State - Simulated Bars
                    <div className="h-32 w-48 flex items-center justify-center gap-2">
                        {[...Array(7)].map((_, i) => (
                            <div
                                key={i}
                                className={cn(
                                    "w-4 rounded-full bg-slate-200 animate-pulse",
                                    "bg-gradient-to-t from-slate-300 to-slate-200"
                                )}
                                style={{
                                    height: `${30 + Math.sin(i) * 10}px`,
                                    animationDelay: `${i * 0.1}s`
                                }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Status Badge */}
            <div className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-md rounded-full shadow-sm border border-white/50">
                <div className={cn(
                    "w-2 h-2 rounded-full",
                    state === 'speaking' ? "bg-indigo-500 animate-pulse" :
                        state === 'listening' ? "bg-purple-500 animate-pulse" :
                            "bg-slate-400"
                )} />
                <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    {state === 'speaking' ? 'SPEAKING' :
                        state === 'listening' ? 'LISTENING' :
                            !trackRef ? 'CONNECTING' : 'IDLE'}
                </span>
            </div>
        </div>
    );
}
