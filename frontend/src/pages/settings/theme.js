import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { FiSave, FiRefreshCw, FiDroplet, FiLayout, FiCheck, FiTrash2, FiX } from 'react-icons/fi';
import Head from 'next/head';

export default function ThemeSettings() {
    const { theme, updateTheme } = useTheme();
    const [loading, setLoading] = useState(false);

    const [localTheme, setLocalTheme] = useState({
        primaryColor: '#10b981',
        secondaryColor: '#059669',
        gradientType: 'linear'
    });
    const [showLogoOnly, setShowLogoOnly] = useState(false);
    const [customPalettes, setCustomPalettes] = useState([]);

    // Modal States
    const [saveModal, setSaveModal] = useState({ show: false, name: '' });
    const [deleteModal, setDeleteModal] = useState({ show: false, index: null });

    useEffect(() => {
        if (theme) {
            setLocalTheme({
                primaryColor: theme.primaryColor || '#10b981',
                secondaryColor: theme.secondaryColor || '#059669',
                gradientType: theme.gradientType || 'linear'
            });
            setShowLogoOnly(theme.companyProfile?.showOnlyLogoOnDashboard || false);
        }

        // Load custom palettes
        const saved = localStorage.getItem('custom_palettes');
        if (saved) setCustomPalettes(JSON.parse(saved));
    }, [theme]);

    // Pre-defined color palettes
    const defaultPresets = [
        { name: 'Emerald', primary: '#10b981', secondary: '#059669' },
        { name: 'Royal Blue', primary: '#3b82f6', secondary: '#1e40af' },
        { name: 'Purple Haze', primary: '#8b5cf6', secondary: '#5b21b6' },
        { name: 'Crimson Red', primary: '#ef4444', secondary: '#991b1b' },
        { name: 'Midnight (Default)', primary: '#0f172a', secondary: '#334155' },
        { name: 'Sunset Orange', primary: '#f97316', secondary: '#c2410c' },
        { name: 'Teal Ocean', primary: '#14b8a6', secondary: '#0f766e' },
        { name: 'Pink Rose', primary: '#ec4899', secondary: '#be185d' },
    ];

    const colorPresets = [...defaultPresets, ...customPalettes];

    // const [saveTo, setSaveTo] = useState('user'); // Removed as per user request
    const [user, setUser] = useState(null);

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            setUser(JSON.parse(userStr));
        }
    }, []);

    const handleSave = async () => {
        setLoading(true);
        try {
            // Persist to User Profile
            if (!user) return;

            const themeString = JSON.stringify({
                primaryColor: localTheme.primaryColor,
                secondaryColor: localTheme.secondaryColor,
                gradientType: localTheme.gradientType
            });

            await api.put(`/users/${user.id}`, {
                themeColor: themeString
            });

            // Update local storage user
            const updatedUser = { ...user, themeColor: themeString };
            localStorage.setItem('user', JSON.stringify(updatedUser));

            // ALSO Save to 'app_theme' for Login Page persistence
            localStorage.setItem('app_theme', JSON.stringify({
                ...localTheme,
                isUserTheme: true,
                companyProfile: theme.companyProfile
            }));

            toast.success('Theme updated successfully!');

            // Update Context
            await updateTheme({
                ...localTheme,
                isUserTheme: true,
                companyProfile: {
                    ...theme.companyProfile,
                    showOnlyLogoOnDashboard: showLogoOnly
                }
            });

        } catch (err) {
            console.error(err);
            toast.error('Failed to save theme settings');
        } finally {
            setLoading(false);
        }
    };

    const openSaveModal = () => {
        setSaveModal({ show: true, name: `Custom ${customPalettes.length + 1}` });
    };

    const confirmSavePalette = () => {
        if (!saveModal.name.trim()) return;

        const newPalette = {
            name: saveModal.name.trim(),
            primary: localTheme.primaryColor,
            secondary: localTheme.secondaryColor,
            isCustom: true
        };

        const updated = [...customPalettes, newPalette];
        setCustomPalettes(updated);
        localStorage.setItem('custom_palettes', JSON.stringify(updated));
        toast.info(`'${saveModal.name}' saved to palettes`);
        setSaveModal({ show: false, name: '' });
    };

    const openDeleteModal = (e, index) => {
        e.stopPropagation();
        setDeleteModal({ show: true, index });
    };

    const confirmDeletePalette = () => {
        const updated = customPalettes.filter((_, i) => i !== deleteModal.index);
        setCustomPalettes(updated);
        localStorage.setItem('custom_palettes', JSON.stringify(updated));
        setDeleteModal({ show: false, index: null });
        toast.success('Palette deleted');
    };

    const applyPreset = (preset) => {
        setLocalTheme({
            ...localTheme,
            primaryColor: preset.primary,
            secondaryColor: preset.secondary
        });
    };

    // Helper to preview gradient
    const getGradientStyle = () => {
        return {
            background: `linear-gradient(135deg, ${localTheme.primaryColor} 0%, ${localTheme.secondaryColor} 100%)`
        };
    };

    return (
        <div className="max-w-5xl mx-auto space-y-8">
            <Head>
                <title>Theme Settings | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div>
                <h1 className="text-2xl font-bold text-slate-800">Theme Settings</h1>
                <p className="text-slate-500 text-sm">Customize the look and feel of the application.</p>

                {/* Removed Company Option Toggle as per user request */}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                {/* Left Column: Controls */}
                <div className="space-y-6">

                    {/* Presets */}
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                            <FiDroplet className="text-primary" /> Recommended Palettes
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {colorPresets.map((preset, idx) => {
                                const isDefault = idx < defaultPresets.length;
                                const customIdx = idx - defaultPresets.length;
                                return (
                                    <button
                                        key={preset.name + idx}
                                        onClick={() => applyPreset(preset)}
                                        className={`group p-4 rounded-2xl border text-left transition-all flex items-center gap-4 relative
                                            ${localTheme.primaryColor === preset.primary && localTheme.secondaryColor === preset.secondary
                                                ? 'border-primary bg-primary/5 shadow-md shadow-primary/5'
                                                : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50'
                                            }
                                        `}
                                    >
                                        <div className="w-10 h-10 rounded-xl shadow-inner flex-shrink-0 transition-transform group-hover:scale-110" style={{ background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})` }} />
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-slate-700">{preset.name}</span>
                                            <span className="text-[10px] text-slate-400 font-medium uppercase tracking-tighter">
                                                {preset.primary} • {preset.secondary}
                                            </span>
                                        </div>

                                        {!isDefault && (
                                            <button
                                                onClick={(e) => openDeleteModal(e, customIdx)}
                                                className="absolute top-2 right-2 p-1.5 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <FiTrash2 size={12} />
                                            </button>
                                        )}

                                        {localTheme.primaryColor === preset.primary && localTheme.secondaryColor === preset.secondary && (
                                            <div className="ml-auto w-6 h-6 bg-primary rounded-full flex items-center justify-center shadow-lg shadow-primary/20">
                                                <FiCheck className="text-white" size={12} strokeWidth={4} />
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Customizer */}
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                <FiLayout className="text-primary" /> Custom Colors
                            </h3>
                            <button
                                onClick={openSaveModal}
                                className="text-[10px] font-bold text-primary hover:underline uppercase tracking-wider bg-primary/10 px-3 py-1 rounded-full transition-colors hover:bg-primary/20"
                            >
                                Save to Palette
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 pl-1">Primary Color</label>
                                <div className="flex items-center gap-3 p-2 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div className="relative w-12 h-12 rounded-xl overflow-hidden shadow-sm border border-white">
                                        <input
                                            type="color"
                                            value={localTheme.primaryColor}
                                            onChange={(e) => setLocalTheme({ ...localTheme, primaryColor: e.target.value })}
                                            className="absolute inset-0 w-full h-full scale-150 cursor-pointer"
                                        />
                                    </div>
                                    <input
                                        type="text"
                                        value={localTheme.primaryColor}
                                        onChange={(e) => setLocalTheme({ ...localTheme, primaryColor: e.target.value })}
                                        className="bg-transparent border-none text-sm font-black text-slate-700 w-full p-0 focus:ring-0 uppercase tracking-tight"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 pl-1">Secondary / Gradient</label>
                                <div className="flex items-center gap-3 p-2 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div className="relative w-12 h-12 rounded-xl overflow-hidden shadow-sm border border-white">
                                        <input
                                            type="color"
                                            value={localTheme.secondaryColor}
                                            onChange={(e) => setLocalTheme({ ...localTheme, secondaryColor: e.target.value })}
                                            className="absolute inset-0 w-full h-full scale-150 cursor-pointer"
                                        />
                                    </div>
                                    <input
                                        type="text"
                                        value={localTheme.secondaryColor}
                                        onChange={(e) => setLocalTheme({ ...localTheme, secondaryColor: e.target.value })}
                                        className="bg-transparent border-none text-sm font-black text-slate-700 w-full p-0 focus:ring-0 uppercase tracking-tight"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Dashboard Visibility */}
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                            <FiLayout className="text-primary" /> Dashboard Stats
                        </h3>
                        <div className="flex items-center justify-between py-2">
                            <div>
                                <span className="text-sm font-bold text-slate-700 block">Hide Statistics</span>
                                <span className="text-[11px] text-slate-400 font-medium">Show only company branding on dashboard</span>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={showLogoOnly}
                                    onChange={(e) => setShowLogoOnly(e.target.checked)}
                                />
                                <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary"></div>
                            </label>
                        </div>
                    </div>
                </div>

                {/* Right Column: Preview */}
                <div className="space-y-6">
                    <div className="bg-white border border-slate-200 rounded-[32px] p-8 shadow-2xl shadow-slate-200/50 sticky top-6">
                        <div className="flex justify-between items-center mb-8">
                            <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">Live Interface Preview</h3>
                            <div className="flex gap-1">
                                <div className="w-2 h-2 rounded-full bg-slate-100" />
                                <div className="w-2 h-2 rounded-full bg-slate-100" />
                                <div className="w-2 h-2 rounded-full bg-slate-100" />
                            </div>
                        </div>

                        {/* Mock App Shell */}
                        <div className="rounded-2xl border border-slate-100 shadow-xl overflow-hidden bg-slate-50/50 scale-100 origin-top">
                            {/* Navigation */}
                            <div
                                className="h-14 flex items-center px-6 justify-between text-white"
                                style={getGradientStyle()}
                            >
                                <div className="flex items-center gap-6">
                                    <div className="w-8 h-8 bg-white/20 rounded-lg backdrop-blur-md border border-white/20" />
                                    <div className="flex gap-4 text-[11px] font-black uppercase tracking-wider opacity-90">
                                        <span className="opacity-100 border-b-2 border-white pb-1">Dashboard</span>
                                        <span className="opacity-60">Inventory</span>
                                        <span className="opacity-60">Reports</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-6 h-6 rounded-full bg-white/20" />
                                    <div className="w-20 h-2 rounded-full bg-white/20" />
                                </div>
                            </div>

                            {/* Content */}
                            <div className="p-6 space-y-6">
                                {/* Stats Row */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                        <div className="w-6 h-6 rounded-lg mb-2 opacity-20" style={{ background: localTheme.primaryColor }} />
                                        <div className="h-2 w-16 bg-slate-100 rounded-full mb-2" />
                                        <div className="h-4 w-24 rounded-full" style={{ background: `${localTheme.primaryColor}15` }} />
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                                        <div className="w-6 h-6 rounded-lg mb-2 opacity-20" style={{ background: localTheme.secondaryColor }} />
                                        <div className="h-2 w-16 bg-slate-100 rounded-full mb-2" />
                                        <div className="h-4 w-24 rounded-full" style={{ background: `${localTheme.secondaryColor}15` }} />
                                    </div>
                                </div>

                                {/* Table Mock */}
                                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                                    <div className="h-10 bg-slate-50 border-b border-slate-100 flex items-center px-4 gap-4">
                                        <div className="h-2 w-20 bg-slate-200 rounded-full" />
                                        <div className="h-2 w-20 bg-slate-200 rounded-full" />
                                    </div>
                                    <div className="p-4 space-y-3">
                                        {[1, 2, 3].map(i => (
                                            <div key={i} className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-slate-50" />
                                                    <div className="space-y-1">
                                                        <div className="h-2 w-24 bg-slate-100 rounded-full" />
                                                        <div className="h-1.5 w-16 bg-slate-50 rounded-full" />
                                                    </div>
                                                </div>
                                                <div className="h-4 w-12 rounded-full" style={{ background: `${localTheme.primaryColor}${i === 1 ? '20' : '05'}` }} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-10 pt-8 border-t border-slate-100">
                            <button
                                onClick={handleSave}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-3 px-8 py-4 rounded-2xl text-white text-base font-black uppercase tracking-widest shadow-2xl hover:shadow-primary/40 transition-all hover:-translate-y-1 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                style={getGradientStyle()}
                            >
                                {loading ? <FiRefreshCw className="animate-spin" /> : <FiSave size={18} />}
                                Apply & Save Changes
                            </button>
                            <p className="text-center text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-4">
                                All sessions will be updated instantly
                            </p>
                        </div>
                    </div>
                </div>

            </div>

            {/* Save Palette Modal */}
            {saveModal.show && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-[32px] p-8 shadow-2xl w-full max-w-md border border-slate-100 animate-in zoom-in-95 duration-200 scale-100">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
                                <FiSave className="text-primary" size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-slate-800 tracking-tight">Save Custom Palette</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Capture your colors</p>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 pl-1">Palette Name</label>
                                <input
                                    type="text"
                                    autoFocus
                                    value={saveModal.name}
                                    onChange={(e) => setSaveModal({ ...saveModal, name: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all placeholder:text-slate-300"
                                    placeholder="e.g. My Awesome Theme"
                                />
                            </div>

                            <div className="flex gap-4">
                                <button
                                    onClick={() => setSaveModal({ show: false, name: '' })}
                                    className="flex-1 px-6 py-4 rounded-2xl text-slate-400 text-[11px] font-black uppercase tracking-widest hover:bg-slate-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmSavePalette}
                                    className="flex-1 px-6 py-4 rounded-2xl bg-primary text-white text-[11px] font-black uppercase tracking-widest shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                                >
                                    Save Palette
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteModal.show && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-[32px] p-8 shadow-2xl w-full max-w-sm border border-slate-100 animate-in zoom-in-95 duration-200 shadow-rose-900/10">
                        <div className="text-center space-y-4 mb-8">
                            <div className="w-16 h-16 bg-rose-50 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-rose-100">
                                <FiTrash2 className="text-rose-500" size={28} />
                            </div>
                            <h3 className="text-xl font-black text-slate-800 tracking-tight">Delete Palette?</h3>
                            <p className="text-sm text-slate-400 font-medium px-4">This will permanently remove the custom palette from your saved collection.</p>
                        </div>

                        <div className="flex gap-4">
                            <button
                                onClick={() => setDeleteModal({ show: false, index: null })}
                                className="flex-1 px-6 py-4 rounded-2xl text-slate-400 text-[11px] font-black uppercase tracking-widest hover:bg-slate-50 transition-colors"
                            >
                                Keep it
                            </button>
                            <button
                                onClick={confirmDeletePalette}
                                className="flex-1 px-6 py-4 rounded-2xl bg-rose-500 text-white text-[11px] font-black uppercase tracking-widest shadow-lg shadow-rose-500/20 hover:shadow-rose-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                            >
                                Delete Now
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
