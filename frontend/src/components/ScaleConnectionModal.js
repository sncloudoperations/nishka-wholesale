import React, { useEffect } from 'react';
import { FiX, FiActivity, FiSettings, FiHelpCircle, FiZap, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const ScaleConnectionModal = ({
    isOpen,
    onClose,
    scale,
    settings
}) => {
    const { theme } = useTheme();

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 transform transition-all animate-in zoom-in-95 duration-300">
                {/* Header Accent */}
                <div className="h-2 w-full" style={{ backgroundColor: theme.primaryColor }} />

                <div className="p-8">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-8">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner ring-1"
                                style={{ backgroundColor: `${theme.primaryColor}15`, ringColor: `${theme.primaryColor}20` }}>
                                <FiActivity style={{ color: theme.primaryColor }} size={28} className={scale.isConnected && !scale.isStable ? 'animate-pulse' : ''} />
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-slate-800 tracking-tight">Machine Connection Center</h3>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Hardware Interface Hub</p>
                            </div>
                        </div>
                        <button onClick={onClose} className="p-2 text-slate-300 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                            <FiX size={24} />
                        </button>
                    </div>

                    {/* Status Card */}
                    <div className={`rounded-3xl p-6 mb-8 border transition-all duration-500 flex flex-col items-center justify-center relative overflow-hidden ${scale.isConnected ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-100'
                        }`}>
                        {/* Status Background Decoration */}
                        <div className={`absolute -right-8 -top-8 w-32 h-32 rounded-full opacity-10 ${scale.isConnected ? 'bg-emerald-500' : 'bg-slate-400'
                            }`} />

                        <div className="relative z-10 flex flex-col items-center">
                            <div className={`w-3 h-3 rounded-full mb-3 ${scale.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                                }`} />

                            <span className={`text-[10px] font-black uppercase tracking-[0.3em] mb-1 ${scale.isConnected ? 'text-emerald-500' : 'text-slate-400'
                                }`}>
                                {scale.isConnected ? 'Connection Active' : 'System Disconnected'}
                            </span>

                            <div className="flex items-baseline gap-2">
                                <span className={`text-5xl font-black tabular-nums tracking-tighter ${scale.isConnected ? 'text-slate-900' : 'text-slate-300'
                                    }`}>
                                    {scale.isConnected ? scale.currentWeight.toFixed(settings?.decimalPlaces || 3) : '0.000'}
                                </span>
                                <span className="text-sm font-bold text-slate-400">{settings?.weightUnit || 'g'}</span>
                            </div>

                            {scale.isConnected && (
                                <div className="mt-4 px-4 py-1.5 rounded-full bg-white/80 border border-emerald-100 shadow-sm flex items-center gap-2">
                                    {scale.isStable ? (
                                        <>
                                            <FiCheckCircle className="text-emerald-500" size={14} />
                                            <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Weight Stable</span>
                                        </>
                                    ) : (
                                        <>
                                            <div className="flex gap-1">
                                                <div className="w-1 h-1 rounded-full bg-amber-400 animate-bounce" />
                                                <div className="w-1 h-1 rounded-full bg-amber-400 animate-bounce [animation-delay:0.2s]" />
                                                <div className="w-1 h-1 rounded-full bg-amber-400 animate-bounce [animation-delay:0.4s]" />
                                            </div>
                                            <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Calculating...</span>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Settings Summary */}
                    <div className="grid grid-cols-2 gap-4 mb-8">
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <div className="flex items-center gap-2 mb-2">
                                <FiSettings size={14} className="text-slate-400" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Port Configuration</span>
                            </div>
                            <div className="space-y-1">
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-500">Baud Rate</span>
                                    <span className="font-bold text-slate-700">{settings?.baudRate || 9600}</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-500">Stability Delay</span>
                                    <span className="font-bold text-slate-700">{settings?.stabilityDelay || 500}ms</span>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                            <div className="flex items-center gap-2 mb-2">
                                <FiZap size={14} className="text-slate-400" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Capture Engine</span>
                            </div>
                            <div className="space-y-1">
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-500">Mode</span>
                                    <span className="font-bold text-slate-700 uppercase">{settings?.captureMode || 'Auto'}</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-500">Precision</span>
                                    <span className="font-bold text-slate-700">{settings?.decimalPlaces || 3} Decimals</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action & Help */}
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => scale.isConnected ? scale.disconnect() : scale.connect()}
                            className="flex-1 py-4 rounded-2xl text-white font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-3"
                            style={{ backgroundColor: scale.isConnected ? '#ef4444' : theme.primaryColor }}
                        >
                            {scale.isConnected ? (
                                <>Terminate Connection</>
                            ) : (
                                <>Establish Connection</>
                            )}
                        </button>
                    </div>

                    {/* Troubleshooting Guide */}
                    <div className="mt-8 pt-6 border-t border-slate-100">
                        <div className="flex items-center gap-2 mb-4">
                            <FiHelpCircle size={14} className="text-slate-400" />
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Quick Connection Guide</span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-2">
                            <div className="flex items-start gap-2 text-[10px] font-medium text-slate-500 italic">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1 shrink-0" />
                                <span>Ensure the machine is powered on and connected via USB/Serial.</span>
                            </div>
                            <div className="flex items-start gap-2 text-[10px] font-medium text-slate-500 italic">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1 shrink-0" />
                                <span>Select the correct COM port from the browser selection dialog.</span>
                            </div>
                            <div className="flex items-start gap-2 text-[10px] font-medium text-slate-500 italic">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1 shrink-0" />
                                <span>If connection fails, check if another window or app is using the port.</span>
                            </div>
                            <div className="flex items-start gap-2 text-[10px] font-medium text-slate-500 italic">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1 shrink-0" />
                                <span>Use Chrome or Edge for full hardware support.</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Status Bar */}
                {scale.error && (
                    <div className="px-8 py-3 bg-red-50 border-t border-red-100 flex items-center gap-3">
                        <FiAlertCircle className="text-red-500 shrink-0" size={16} />
                        <span className="text-[11px] font-bold text-red-600 line-clamp-1">{scale.error}</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ScaleConnectionModal;
