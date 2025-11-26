"use client";

import { motion } from "motion/react";

export function ZohoLogo() {
    return (
        <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative z-10"
        >
            <motion.img
                src="https://cdn.brandpnglogo.com/uploads/Zoho-Logo-2x-PNG-brandpnglogo.com.png"
                alt="Zoho Logo"
                className="h-16 md:h-20 object-contain drop-shadow-lg"
                animate={{
                    y: [0, -5, 0],
                    filter: ["brightness(1)", "brightness(1.1)", "brightness(1)"]
                }}
                transition={{
                    duration: 4,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
            />
        </motion.div>
    );
}
