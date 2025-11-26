"use client";

import { useEffect, useState } from "react";
import { useRoomContext } from "@livekit/components-react";
import { RoomEvent, Participant } from "livekit-client";
import { motion, AnimatePresence } from "motion/react";

export function UserLiveTranscript() {
    const room = useRoomContext();
    const [transcript, setTranscript] = useState("");
    const [isSpeaking, setIsSpeaking] = useState(false);

    useEffect(() => {
        if (!room) return;

        const handleTranscription = (
            transcription: any,
            participant?: Participant,
            publication?: any
        ) => {
            if (participant?.isLocal) {
                // This is the user
                const segments = transcription.segments || [];
                const text = segments.map((s: any) => s.text).join(" ");
                if (text) {
                    setTranscript(text);
                    setIsSpeaking(true);

                    // Clear "speaking" state after a pause
                    const timeout = window.setTimeout(() => setIsSpeaking(false), 2000);
                    return () => window.clearTimeout(timeout);
                }
            }
        };

        // Note: In a real LiveKit app, you'd listen to RoomEvent.TranscriptionReceived
        // But standard LiveKit Agents usually send transcription via data packets or specific events.
        // For this implementation, we'll assume the standard TranscriptionReceived event works if configured,
        // OR we listen to data packets if the backend sends them.
        // Given the backend logs show "received user transcript", the backend HAS it.
        // The backend doesn't seem to be explicitly PUBLISHING the user transcript back to the frontend in the provided code.
        // However, the standard `useVoiceAssistant` hook or `ChatTranscript` usually handles this.
        // Let's hook into the ChatTranscript logic but display it live.

        // Actually, let's use the room event for simplicity if available.
        const handleData = (payload: Uint8Array, participant?: Participant) => {
            try {
                const str = new TextDecoder().decode(payload);
                const data = JSON.parse(str);
                if (data.type === "USER_TRANSCRIPT" && data.text) {
                    setTranscript(data.text);
                    setIsSpeaking(true);
                    // Clear "speaking" state after a pause
                    const timeout = setTimeout(() => setIsSpeaking(false), 2000);
                    return () => clearTimeout(timeout);
                }
            } catch (e) {
                // ignore
            }
        };

        room.on(RoomEvent.TranscriptionReceived, handleTranscription);
        room.on(RoomEvent.DataReceived, handleData);

        return () => {
            room.off(RoomEvent.TranscriptionReceived, handleTranscription);
            room.off(RoomEvent.DataReceived, handleData);
        };
    }, [room]);

    // Fallback: Listen to local audio level to detect speaking if transcription isn't instant
    useEffect(() => {
        if (!room) return;
        const handleActiveSpeaker = (speakers: Participant[]) => {
            const isLocal = speakers.some(s => s.isLocal);
            if (isLocal) setIsSpeaking(true);
        }
        room.on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeaker);
        return () => { room.off(RoomEvent.ActiveSpeakersChanged, handleActiveSpeaker); };
    }, [room]);


    return (
        <div className="w-full min-h-[60px] flex items-center justify-center">
            <AnimatePresence mode="wait">
                {transcript ? (
                    <motion.div
                        key="transcript"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="bg-white/80 backdrop-blur-md border border-white/50 shadow-sm rounded-2xl px-6 py-3 max-w-lg text-center"
                    >
                        <p className="text-slate-700 font-medium text-lg">
                            {transcript}
                            {isSpeaking && <span className="inline-block w-1.5 h-1.5 bg-blue-500 rounded-full ml-2 animate-pulse" />}
                        </p>
                    </motion.div>
                ) : (
                    <motion.div
                        key="placeholder"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-slate-400 text-base italic"
                    >
                        Listening...
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
