import React from 'react';
import { useVoiceAssistant } from '@livekit/components-react';
import { CustomVisualizer } from './custom-visualizer';
import { cn } from '@/lib/utils';
import { UserLiveTranscript } from './user-live-transcript';

export function CentralConsole() {
    const {
        state: agentState,
        audioTrack: agentAudioTrack,
    } = useVoiceAssistant();

    return (
        <div className="relative z-20 flex flex-col items-center justify-center p-8 rounded-3xl bg-white/40 backdrop-blur-xl border border-white/60 shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] w-full max-w-2xl transition-all duration-500">

            {/* Agent Visualizer (Circular with Bars) */}
            <div className="w-full h-48 flex items-center justify-center mb-6 relative">
                <CustomVisualizer
                    state={agentState}
                    trackRef={agentAudioTrack}
                />
            </div>

            {/* User Transcript */}
            <UserLiveTranscript />
        </div>
    );
}
