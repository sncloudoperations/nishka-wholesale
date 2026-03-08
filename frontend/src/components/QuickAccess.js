import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/router';
import {
    FiChevronLeft, FiChevronRight, FiSettings, FiX, FiCheck, FiSearch,
    FiPlus, FiMinus, FiGrip
} from 'react-icons/fi';
import { useTabs } from '@/context/TabContext';
import { useTheme } from '@/context/ThemeContext';
import { MENU_STRUCTURE } from '@/lib/menuStructure';

// ─── Flatten all menu items from MENU_STRUCTURE ──────────────────
const getAllModules = () => {
    const all = [];
    for (const group of MENU_STRUCTURE) {
        if (group.subGroups) {
            for (const sg of group.subGroups) {
                for (const item of (sg.items || [])) {
                    all.push({ ...item, group: group.title });
                }
            }
        }
        if (group.items) {
            for (const item of group.items) {
                all.push({ ...item, group: group.title });
            }
        }
    }
    return all;
};

const ALL_MODULES = getAllModules();
const STORAGE_KEY = 'quickAccessLinks';

// Default if nothing saved yet
const DEFAULT_PATHS = ['/pos', '/stock-transfer', '/stock-receipt'];

// ─── Permission Helper ───────────────────────────────────────────
const checkPermission = (user, module) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    const allowedModules = user.allowedModules || [];
    // Full group access: "INVENTORY"
    if (allowedModules.includes(module.group)) return true;
    // Specific item access: "INVENTORY:Stock Receipt"
    if (allowedModules.includes(`${module.group}:${module.name}`)) return true;
    return false;
};

// ─── Customization Modal ─────────────────────────────────────────
function QuickAccessSettingsModal({ isOpen, onClose, selected, onSave, theme }) {
    const [draft, setDraft] = useState([...selected]);
    const [search, setSearch] = useState('');
    const [activeGroup, setActiveGroup] = useState('ALL');
    const [accessibleModules, setAccessibleModules] = useState([]);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const user = JSON.parse(storedUser);
            const filtered = ALL_MODULES.filter(m => checkPermission(user, m));
            setAccessibleModules(filtered);
        }
    }, [isOpen]);

    const groups = ['ALL', ...new Set(accessibleModules.map(m => m.group))];

    const filtered = accessibleModules.filter(m => {
        const matchSearch = m.name.toLowerCase().includes(search.toLowerCase());
        const matchGroup = activeGroup === 'ALL' || m.group === activeGroup;
        return matchSearch && matchGroup;
    });

    const isSelected = (path) => draft.some(d => d.path === path);

    const toggle = (module) => {
        if (isSelected(module.path)) {
            setDraft(prev => prev.filter(d => d.path !== module.path));
        } else {
            if (draft.length >= 10) return; // Max 10
            setDraft(prev => [...prev, { name: module.name, path: module.path }]);
        }
    };

    const handleSave = () => {
        onSave(draft);
        onClose();
    };

    useEffect(() => {
        if (isOpen) {
            setDraft([...selected]);
            setSearch('');
            setActiveGroup('ALL');
        }
    }, [isOpen, selected]);

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: '85vh' }}>

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
                    <div>
                        <h2 className="text-base font-black text-slate-800 tracking-tight flex items-center gap-2">
                            <FiSettings size={16} style={{ color: theme.primaryColor }} />
                            Quick Access Settings
                        </h2>
                        <p className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-widest">
                            Select modules to pin ({draft.length}/10 selected)
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:bg-slate-200 transition-colors">
                        <FiX size={18} />
                    </button>
                </div>

                <div className="flex flex-1 overflow-hidden">
                    {/* Left: Group Filter */}
                    <div className="w-44 border-r border-slate-100 bg-slate-50/70 overflow-y-auto py-2 flex-shrink-0">
                        {groups.map(g => (
                            <button
                                key={g}
                                onClick={() => setActiveGroup(g)}
                                className={`w-full text-left px-4 py-2.5 text-[11px] font-black uppercase tracking-widest transition-all ${activeGroup === g ? 'text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                                style={activeGroup === g ? { backgroundColor: theme.primaryColor } : {}}
                            >
                                {g}
                            </button>
                        ))}
                    </div>

                    {/* Right: Module List */}
                    <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Search */}
                        <div className="px-4 py-3 border-b border-slate-100">
                            <div className="relative">
                                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                <input
                                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 transition-all"
                                    style={{ '--tw-ring-color': `${theme.primaryColor}30` }}
                                    placeholder="Search modules…"
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Module Grid */}
                        <div className="overflow-y-auto flex-1 p-4 grid grid-cols-2 md:grid-cols-3 gap-2">
                            {filtered.map(module => {
                                const Icon = module.icon;
                                const sel = isSelected(module.path);
                                return (
                                    <button
                                        key={module.path}
                                        onClick={() => toggle(module)}
                                        className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all group ${sel ? 'border-primary/40' : 'border-slate-100 hover:border-slate-300'}`}
                                        style={sel ? { borderColor: `${theme.primaryColor}60`, backgroundColor: `${theme.primaryColor}08` } : {}}
                                    >
                                        {/* Icon */}
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-all ${sel ? '' : 'bg-slate-100 group-hover:bg-slate-200'}`}
                                            style={sel ? { backgroundColor: `${theme.primaryColor}15` } : {}}>
                                            {Icon && <Icon size={15} style={sel ? { color: theme.primaryColor } : { color: '#64748b' }} />}
                                        </div>
                                        {/* Label */}
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-[11px] font-bold leading-tight truncate ${sel ? '' : 'text-slate-700'}`}
                                                style={sel ? { color: theme.primaryColor } : {}}>
                                                {module.name}
                                            </p>
                                            <p className="text-[9px] text-slate-400 uppercase tracking-wider mt-0.5">{module.group}</p>
                                        </div>
                                        {/* Check */}
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${sel ? 'border-primary' : 'border-slate-300'}`}
                                            style={sel ? { borderColor: theme.primaryColor, backgroundColor: theme.primaryColor } : {}}>
                                            {sel && <FiCheck size={10} className="text-white stroke-[3]" />}
                                        </div>
                                    </button>
                                );
                            })}
                            {filtered.length === 0 && (
                                <div className="col-span-3 py-10 text-center text-slate-400 text-sm">No modules found</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Selected Preview */}
                {draft.length > 0 && (
                    <div className="border-t border-slate-100 px-5 py-3 bg-slate-50 flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">Selected:</span>
                        {draft.map(d => (
                            <span key={d.path} className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border border-slate-200 bg-white text-slate-700">
                                {d.name}
                                <button onClick={() => setDraft(prev => prev.filter(p => p.path !== d.path))} className="text-slate-400 hover:text-red-500 transition-colors">
                                    <FiX size={9} />
                                </button>
                            </span>
                        ))}
                    </div>
                )}

                {/* Footer */}
                <div className="border-t border-slate-200 px-6 py-4 flex items-center justify-between bg-white">
                    <button
                        onClick={() => setDraft([])}
                        className="text-xs text-red-400 hover:text-red-600 font-bold uppercase tracking-wider transition-colors"
                    >
                        Clear All
                    </button>
                    <div className="flex items-center gap-3">
                        <button onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-black uppercase border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            className="px-5 py-2 rounded-xl text-xs font-black uppercase text-white transition-all active:scale-95"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            Save {draft.length} Shortcuts
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.getElementById('portal-root') || document.body
    );
}

// ─── Quick Access Sidebar ────────────────────────────────────────
const QuickAccess = () => {
    const { theme } = useTheme();
    const { addTab } = useTabs();
    const [isExpanded, setIsExpanded] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [quickLinks, setQuickLinks] = useState([]);
    const [user, setUser] = useState(null);

    // Load from localStorage on mount
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));

        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setQuickLinks(parsed);
                    return;
                }
            } catch (_) { }
        }
        // Defaults if nothing stored
        const defaults = ALL_MODULES.filter(m => DEFAULT_PATHS.includes(m.path));
        setQuickLinks(defaults.map(m => ({ name: m.name, path: m.path })));
    }, []);

    const handleSave = useCallback((newLinks) => {
        setQuickLinks(newLinks);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newLinks));
    }, []);

    const handleNavigate = (link) => {
        addTab({ name: link.name, path: link.path });
    };

    const getIcon = (path) => {
        const module = ALL_MODULES.find(m => m.path === path);
        return module?.icon || FiSettings;
    };

    // Filter quickLinks by permission before rendering
    const visibleLinks = quickLinks.filter(link => {
        const module = ALL_MODULES.find(m => m.path === link.path);
        if (!module) return false;
        return checkPermission(user, module);
    });

    return (
        <>
            <div
                className={`fixed right-0 top-1/2 -translate-y-1/2 z-[45] transition-all duration-300 flex items-center ${isExpanded ? 'mr-0' : 'mr-[-64px] hover:mr-[-58px]'}`}
                onMouseEnter={() => setIsExpanded(true)}
                onMouseLeave={() => setIsExpanded(false)}
            >
                {/* Toggle handle */}
                <div
                    className="bg-white border-l border-t border-b border-slate-200 rounded-l-2xl p-2 shadow-[-4px_0_15px_rgba(0,0,0,0.08)] cursor-pointer text-slate-400 hover:text-slate-700 transition-colors"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    {isExpanded ? <FiChevronRight size={18} /> : <FiChevronLeft size={18} />}
                </div>

                {/* Panel */}
                <div className="bg-white border border-slate-200 rounded-l-2xl shadow-[-10px_0_30px_rgba(0,0,0,0.08)] flex flex-col overflow-hidden"
                    style={{ minWidth: 68 }}>

                    {/* Shortcuts */}
                    <div className="flex flex-col p-3 gap-3">
                        {visibleLinks.length === 0 && (
                            <div className="w-10 h-10 flex items-center justify-center text-slate-300 text-[9px] font-bold text-center">
                                None
                            </div>
                        )}
                        {visibleLinks.map((link, idx) => {
                            const Icon = getIcon(link.path);
                            return (
                                <button
                                    key={idx}
                                    onClick={() => handleNavigate(link)}
                                    title={link.name}
                                    className="group relative flex items-center justify-center w-10 h-10 rounded-xl hover:scale-110 transition-all duration-200 bg-slate-50 hover:bg-slate-100 border border-slate-100 hover:border-slate-200"
                                >
                                    <Icon
                                        size={18}
                                        className="text-slate-500 group-hover:text-slate-800 transition-colors"
                                    />
                                    {/* Tooltip */}
                                    <span className="absolute right-full mr-4 px-2.5 py-1 bg-slate-800 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-all whitespace-nowrap pointer-events-none uppercase tracking-widest shadow-lg">
                                        {link.name}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Divider */}
                    <div className="mx-3 border-t border-slate-100" />

                    {/* Settings Gear */}
                    <div className="p-3">
                        <button
                            onClick={() => setShowSettings(true)}
                            title="Customize Quick Access"
                            className="group relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200 hover:scale-110"
                            style={{ backgroundColor: `${theme.primaryColor}10` }}
                        >
                            <FiSettings size={16} style={{ color: theme.primaryColor }} />
                            <span className="absolute right-full mr-4 px-2.5 py-1 bg-slate-800 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-all whitespace-nowrap pointer-events-none uppercase tracking-widest shadow-lg">
                                Customize
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Settings Modal */}
            <QuickAccessSettingsModal
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
                selected={quickLinks}
                onSave={handleSave}
                theme={theme}
            />
        </>
    );
};


export default QuickAccess;
