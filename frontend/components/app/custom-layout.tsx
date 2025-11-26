import React, { useMemo, useState, useEffect } from 'react';
import { Track, RoomEvent } from 'livekit-client';
import { AnimatePresence, motion } from 'motion/react';
import {
    type TrackReference,
    VideoTrack,
    useLocalParticipant,
    useTracks,
    useVoiceAssistant,
    useRoomContext,
} from '@livekit/components-react';
import { cn } from '@/lib/utils';
import { CustomLogo } from './custom-logo';
import { CustomVisualizer } from './custom-visualizer';
import { LeadForm } from './lead-form';
import { UserLiveTranscript } from './user-live-transcript';
import { AgentLiveTranscript } from './agent-live-transcript';
import { CentralConsole } from './central-console';

export function useLocalTrackRef(source: Track.Source) {
    const { localParticipant } = useLocalParticipant();
    const publication = localParticipant.getTrackPublication(source);
    const trackRef = useMemo<TrackReference | undefined>(
        () => (publication ? { source, participant: localParticipant, publication } : undefined),
        [source, publication, localParticipant]
    );
    return trackRef;
}

interface CustomLayoutProps {
    chatOpen: boolean;
}

type LayoutState = 'IDLE' | 'CONVERSATION' | 'LEAD_SUMMARY';

export function CustomLayout({ chatOpen }: CustomLayoutProps) {
    const {
        state: agentState,
        audioTrack: agentAudioTrack,
        videoTrack: agentVideoTrack,
    } = useVoiceAssistant();
    const [screenShareTrack] = useTracks([Track.Source.ScreenShare]);
    const cameraTrack: TrackReference | undefined = useLocalTrackRef(Track.Source.Camera);
    const { localParticipant } = useLocalParticipant();
    const room = useRoomContext();
    const [layoutState, setLayoutState] = useState<LayoutState>('IDLE');

    const isCameraEnabled = cameraTrack && !cameraTrack.publication.isMuted;
    const isScreenShareEnabled = screenShareTrack && !screenShareTrack.publication.isMuted;
    const isAvatar = agentVideoTrack !== undefined;

    const [leadData, setLeadData] = useState<any>(null);

    // State Machine Logic
    useEffect(() => {
        // Only switch to CONVERSATION if we are IDLE. 
        // If we are already in LEAD_SUMMARY, stay there so the user can see the form while the agent summarizes.
        if (agentState === 'speaking' && layoutState !== 'LEAD_SUMMARY') {
            setLayoutState('CONVERSATION');
        }

        const handleDataReceived = (payload: Uint8Array, participant?: any) => {
            try {
                const str = new TextDecoder().decode(payload);
                const json = JSON.parse(str);

                // Capture lead data whenever it comes in
                if (json.type === 'LEAD_UPDATE' || json.type === 'LEAD_SUBMITTED') {
                    setLeadData(json.data);
                }

                // When lead is submitted, show the summary sidebar
                if (json.type === 'LEAD_SUBMITTED') {
                    setLayoutState('LEAD_SUMMARY');
                }
            } catch (e) { }
        };

        if (room) {
            room.on(RoomEvent.DataReceived, handleDataReceived);
        }
        return () => {
            if (room) room.off(RoomEvent.DataReceived, handleDataReceived);
        }

    }, [agentState, room, layoutState]);


    return (
        <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 text-slate-900 font-sans">
            <header className="absolute top-0 left-0 w-full p-6 z-50 flex items-center justify-between">
                <CustomLogo />
            </header>

            {/* Main Content Area */}
            <main
                className={cn(
                    "relative z-10 w-full h-screen flex flex-col items-center justify-center gap-12 transition-all duration-500 ease-in-out",
                    layoutState === 'CONVERSATION' ? "pr-[450px]" : "",
                    layoutState === 'LEAD_SUMMARY' ? "pr-[40%]" : ""
                )}
            >

                {/* Central Console Card */}
                <CentralConsole />

                {/* RIGHT SIDEBAR: Live Agent Conversation */}
                <AnimatePresence>
                    {layoutState === 'CONVERSATION' && (
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: '0%', opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: "spring", stiffness: 40, damping: 20 }}
                            className="absolute right-0 top-0 bottom-24 w-[400px] bg-white/30 backdrop-blur-xl border-l border-white/40 shadow-2xl z-20 flex items-center justify-center rounded-bl-3xl"
                        >
                            <AgentLiveTranscript />
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* RIGHT SIDEBAR: Lead Summary (Appears at end) */}
                <AnimatePresence>
                    {layoutState === 'LEAD_SUMMARY' && (
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: '0%', opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: "spring", stiffness: 40, damping: 20 }}
                            className="absolute right-0 top-20 bottom-24 w-[40%] z-20 flex items-center justify-center rounded-bl-3xl overflow-hidden"
                        >
                            <LeadForm initialData={leadData} />
                        </motion.div>
                    )}
                </AnimatePresence>

            </main>

            {/* User Camera (Floating) */}
            <AnimatePresence>
                {(isCameraEnabled || isScreenShareEnabled) && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="fixed bottom-24 right-8 h-32 w-48 rounded-2xl overflow-hidden border-4 border-white/50 shadow-2xl z-40"
                    >
                        <VideoTrack
                            trackRef={cameraTrack || screenShareTrack}
                            className="h-full w-full object-cover bg-slate-900"
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
