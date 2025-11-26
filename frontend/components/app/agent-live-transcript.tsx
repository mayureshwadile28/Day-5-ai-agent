"use client";

import { useEffect, useState } from "react";
import { useChatMessages } from "@/hooks/useChatMessages";
import { motion, AnimatePresence } from "motion/react";

export function AgentLiveTranscript() {
    const messages = useChatMessages();
    const [lastAgentMessage, setLastAgentMessage] = useState<string | null>(null);

    useEffect(() => {
        const agentMessages = messages.filter((m) => !m.from?.isLocal);
        if (agentMessages.length > 0) {
            setLastAgentMessage(agentMessages[agentMessages.length - 1].message);
        }
    }, [messages]);

    if (!lastAgentMessage) return null;

    // Simple logic to "highlight" random words for the visual effect requested
    // In a real app, we'd use word-level timestamps from the STT/TTS engine.
    const words = lastAgentMessage.split(" ");

    return (
        <div className="h-full flex flex-col justify-center p-8 md:p-12">
            <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-xl md:text-2xl font-light leading-relaxed text-slate-800 max-w-4xl"
            >
                {lastAgentMessage}
            </motion.div>
        </div>
    );
}
