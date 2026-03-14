import { useState, useEffect, useRef } from 'react';
import { FiChevronDown, FiSearch } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const PURITY_OPTIONS = [
    { group: 'Gold', options: [
        { value: '24K', label: '24K (Pure)' },
        { value: '22K', label: '22K (916)' },
        { value: '18K', label: '18K' },
        { value: '14K', label: '14K' },
    ]},
    { group: 'Silver', options: [
        { value: '999', label: 'Silver 999' },
        { value: '925', label: 'Silver 925' },
    ]},
    { group: 'Platinum', options: [
        { value: 'PLT', label: 'Platinum (PLT)' },
    ]},
    { group: 'Other', options: [
        { value: 'TAX_INCLUSIVE', label: 'Including Tax Rate' },
    ]}
];

export default function SearchablePuritySelect({ value, onChange, placeholder = 'Select Purity', className = '' }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const containerRef = useRef(null);
    const { theme } = useTheme();

    const allOptions = PURITY_OPTIONS.flatMap(g => g.options);
    const selected = allOptions.find(o => o.value === value);

    const filteredGroups = PURITY_OPTIONS.map(group => ({
        ...group,
        options: group.options.filter(o => 
            o.label.toLowerCase().includes(search.toLowerCase()) || 
            o.value.toLowerCase().includes(search.toLowerCase())
        )
    })).filter(g => g.options.length > 0);

    useEffect(() => {
        const handleClick = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <button
                type="button"
                onClick={() => { setOpen(!open); setSearch(''); }}
                className="w-full flex items-center justify-between px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 bg-white hover:border-primary/30 transition-all focus:ring-2 focus:ring-primary/20"
            >
                <span className={selected ? 'text-slate-800' : 'text-slate-400 font-medium'}>
                    {selected ? selected.label : placeholder}
                </span>
                <FiChevronDown className={`transition-transform text-slate-400 ${open ? 'rotate-180 text-primary' : ''}`} />
            </button>

            {open && (
                <div className="absolute z-[1000] mt-1 w-full bg-white rounded-xl shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200 border-t-4 border-t-primary">
                    <div className="p-2 border-b border-slate-50 bg-slate-50/50">
                        <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 border border-slate-100">
                            <FiSearch className="text-slate-400 text-xs" />
                            <input
                                autoFocus
                                type="text"
                                placeholder="Search purity..."
                                className="bg-transparent text-xs outline-none flex-1 text-slate-700 font-medium"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto p-1 custom-scrollbar">
                        {filteredGroups.length === 0 && (
                            <div className="p-8 text-center text-[10px] text-slate-400 italic">No results found</div>
                        )}
                        {filteredGroups.map(group => (
                            <div key={group.group} className="mb-2 last:mb-0">
                                <div className="px-3 py-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/50 rounded-md">
                                    {group.group}
                                </div>
                                {group.options.map(opt => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => { onChange(opt.value); setOpen(false); }}
                                        className={`w-full text-left px-3 py-2.5 text-xs rounded-lg transition-all flex items-center justify-between group ${
                                            value === opt.value 
                                            ? 'bg-primary/10 text-primary font-bold shadow-sm' 
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-primary'
                                        }`}
                                    >
                                        <span>{opt.label}</span>
                                        {value === opt.value && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                                    </button>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
