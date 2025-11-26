"use client";

import { motion } from "motion/react";

export function CustomLogo() {
    return (
        <div className="flex items-center gap-2">
            <div className="relative w-10 h-10 flex flex-wrap gap-1">
                {/* Red Square */}
                <motion.div
                    className="w-4 h-4 bg-red-500 rounded-sm"
                    animate={{ scale: [1, 1.1, 1], rotate: [0, 5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 0 }}
                />
                {/* Green Square */}
                <motion.div
                    className="w-4 h-4 bg-green-500 rounded-sm"
                    animate={{ scale: [1, 1.1, 1], rotate: [0, -5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                />
                {/* Blue Square */}
                <motion.div
                    className="w-4 h-4 bg-blue-500 rounded-sm"
                    animate={{ scale: [1, 1.1, 1], rotate: [0, 5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 1 }}
                />
                {/* Yellow Square */}
                <motion.div
                    className="w-4 h-4 bg-yellow-500 rounded-sm"
                    animate={{ scale: [1, 1.1, 1], rotate: [0, -5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 1.5 }}
                />
            </div>
            <span className="text-2xl font-bold text-slate-700 tracking-tight">
                Zoho<span className="font-light text-slate-500">SDR</span>
            </span>
        </div>
    );
}
