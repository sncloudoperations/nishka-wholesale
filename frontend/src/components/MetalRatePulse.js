import { motion, AnimatePresence } from 'framer-motion';
import { FiTrendingUp } from 'react-icons/fi';

export default function MetalRatePulse({ rates }) {
    if (!rates || rates.length === 0) return null;

    return (
        <div className="flex items-center gap-4 bg-slate-900/5 backdrop-blur-md px-4 py-1.5 rounded-full border border-slate-200/50">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-tighter">
                <motion.div
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                />
                Live Rates
            </div>
            <div className="h-4 w-px bg-slate-300" />
            <div className="flex gap-4 overflow-hidden">
                <AnimatePresence mode="wait">
                    <div className="flex gap-4 animate-scroll whitespace-nowrap">
                        {rates.map((rate, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    {rate.metalType} {rate.purity}:
                                </span>
                                <span className="text-sm font-black text-slate-800 tabular-nums">
                                    ₹{Number(rate.rate).toLocaleString()}
                                </span>
                            </div>
                        ))}
                    </div>
                </AnimatePresence>
            </div>
        </div>
    );
}
