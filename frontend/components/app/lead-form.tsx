"use client";

import { useEffect, useState } from "react";
import { useRoomContext } from "@livekit/components-react";
import { RoomEvent } from "livekit-client";
import { motion } from "motion/react";
import { User, Building2, Mail, Briefcase, Target, Users, Clock } from "lucide-react";

interface LeadState {
    name: string | null;
    company: string | null;
    email: string | null;
    role: string | null;
    use_case: string | null;
    team_size: string | null;
    timeline: string | null;
}

interface LeadFormProps {
    initialData?: LeadState | null;
}

export function LeadForm({ initialData }: LeadFormProps) {
    const room = useRoomContext();
    const [leadState, setLeadState] = useState<LeadState>(initialData || {
        name: null,
        company: null,
        email: null,
        role: null,
        use_case: null,
        team_size: null,
        timeline: null,
    });
    const [isSubmitted, setIsSubmitted] = useState(false);

    useEffect(() => {
        console.log("LeadForm MOUNTED"); // DEBUG
    }, []);

    useEffect(() => {
        if (!room) return;

        const onDataReceived = (payload: Uint8Array, participant: any, kind: any) => {
            const strData = new TextDecoder().decode(payload);
            console.log("RAW DATA RECEIVED:", strData); // DEBUG LOG
            try {
                const msg = JSON.parse(strData);
                if (msg.type === "LEAD_UPDATE") {
                    console.log("LEAD_UPDATE received:", msg.data); // DEBUG LOG
                    setLeadState((prev) => ({ ...prev, ...msg.data }));
                } else if (msg.type === "LEAD_SUBMITTED") {
                    console.log("LEAD_SUBMITTED received:", msg.data); // DEBUG LOG
                    setLeadState(msg.data);
                    setIsSubmitted(true);
                }
            } catch (e) {
                console.error("Failed to parse data message:", e);
            }
        };

        room.on(RoomEvent.DataReceived, onDataReceived);
        return () => {
            room.off(RoomEvent.DataReceived, onDataReceived);
        };
    }, [room]);

    const fields = [
        { key: "name", label: "Name", icon: User },
        { key: "company", label: "Company", icon: Building2 },
        { key: "email", label: "Email", icon: Mail },
        { key: "role", label: "Role", icon: Briefcase },
        { key: "use_case", label: "Use Case", icon: Target },
        { key: "team_size", label: "Team Size", icon: Users },
        { key: "timeline", label: "Timeline", icon: Clock },
    ];

    return (
        <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-full h-full bg-white/60 backdrop-blur-xl border-l border-white/40 p-8 shadow-2xl text-slate-800 overflow-y-auto"
        >
            <div className="mb-8">
                <h2 className="text-2xl font-bold text-slate-900 mb-2">
                    Qualified lead snapshot
                </h2>
                <p className="text-slate-600 text-sm leading-relaxed">
                    Auto-saved to CRM and shared with the sales pod.
                </p>
            </div>

            <div className="space-y-6">
                {fields.map(({ key, label }) => {
                    const value = leadState[key as keyof LeadState];
                    return (
                        <div key={key} className="group">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold mb-1">{label}</p>
                            <div className="min-h-[24px] flex items-center">
                                <motion.p
                                    key={value || "pending"}
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`text-lg ${value ? "text-slate-900 font-medium" : "text-slate-400 italic"}`}
                                >
                                    {value || "Pending..."}
                                </motion.p>
                            </div>
                            <div className="h-px w-full bg-slate-200 mt-3 group-last:hidden" />
                        </div>
                    );
                })}
            </div>
        </motion.div>
    );
}
