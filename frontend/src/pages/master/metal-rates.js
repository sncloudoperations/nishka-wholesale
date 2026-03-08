import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { FiSave, FiTrendingUp, FiActivity, FiClock, FiChevronDown, FiSearch } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { useTheme } from '@/context/ThemeContext';

const PURITY_OPTIONS = [
    { value: '24K', label: '24K (Pure)' },
    { value: '22K', label: '22K (916)' },
    { value: '18K', label: '18K' },
    { value: '14K', label: '14K' },
    { value: '999', label: 'Silver 999' },
    { value: '925', label: 'Silver 925' },
    { value: 'TAX_INCLUSIVE', label: 'Including Tax Rate' },
];

function SearchablePuritySelect({ value, onChange }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const containerRef = useRef(null);
    const { theme } = useTheme();

    const filtered = PURITY_OPTIONS.filter(o =>
        o.label.toLowerCase().includes(search.toLowerCase())
    );
    const selected = PURITY_OPTIONS.find(o => o.value === value);

    useEffect(() => {
        const handleClick = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => { setOpen(!open); setSearch(''); }}
                className="input bg-slate-50 border-transparent text-sm w-full flex items-center justify-between gap-2"
            >
                <span>{selected ? selected.label : 'Select Purity'}</span>
                <FiChevronDown className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute z-50 mt-1 w-full bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden">
                    <div className="p-2 border-b border-slate-100">
                        <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-1.5">
                            <FiSearch className="text-slate-400 text-xs" />
                            <input
                                autoFocus
                                type="text"
                                placeholder="Search purity..."
                                className="bg-transparent text-xs outline-none flex-1 text-slate-700"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                        {filtered.length === 0 && (
                            <div className="p-3 text-xs text-slate-400 text-center">No results</div>
                        )}
                        {filtered.map(opt => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => { onChange(opt.value); setOpen(false); }}
                                className="w-full text-left px-4 py-2.5 text-sm hover:text-white transition-colors"
                                style={value === opt.value
                                    ? { backgroundColor: theme.primaryColor, color: 'white' }
                                    : {}}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function MetalRates() {
    const { theme } = useTheme();
    const [rates, setRates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newRate, setNewRate] = useState({ metalType: 'GOLD', purity: '22K', rate: '' });

    const [viewMode, setViewMode] = useState('card'); // 'card' or 'grid'
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);

    // Filter State
    const [filters, setFilters] = useState({
        metalType: 'ALL',
        purity: 'ALL',
        startDate: '',
        endDate: ''
    });

    const fetchRates = async () => {
        try {
            const res = await api.get('/metal-prices');
            setRates(res.data);
        } catch (err) {
            toast.error('Failed to fetch metal rates');
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await api.get('/metal-prices/history', { params: filters });
            setHistory(res.data);
        } catch (err) {
            console.error('Failed to fetch history');
        } finally {
            setHistoryLoading(false);
        }
    };

    useEffect(() => {
        fetchRates();
    }, []);

    useEffect(() => {
        fetchHistory();
    }, [filters]);

    const handleUpdate = async (e) => {
        e.preventDefault();
        try {
            await api.post('/metal-prices/update', newRate);
            toast.success(`${newRate.metalType} ${newRate.purity} rate updated!`);
            fetchRates();
            fetchHistory();
            setNewRate({ ...newRate, rate: '' });
        } catch (err) {
            toast.error('Update failed');
        }
    };

    return (
        <div className="max-w-5xl mx-auto space-y-12 pb-20">
            <div>
                <div className="mb-8 flex justify-between items-end">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 italic flex items-center gap-2">
                            <FiTrendingUp style={{ color: theme.primaryColor }} /> Daily Metal Rates
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">Update live market rates for Gold, Silver and Platinum</p>
                    </div>

                    <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                        <button
                            onClick={() => setViewMode('card')}
                            className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all ${viewMode === 'card' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            Cards
                        </button>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            Grid View
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {/* Update Form */}
                    <div className="md:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-fit">
                        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 border-b pb-2">Set Manual Rate</h2>
                        <form onSubmit={handleUpdate} className="space-y-4">
                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Metal</label>
                                <select className="input bg-slate-50 border-transparent text-sm" value={newRate.metalType} onChange={e => setNewRate({ ...newRate, metalType: e.target.value })}>
                                    <option value="GOLD">Gold</option>
                                    <option value="SILVER">Silver</option>
                                    <option value="PLATINUM">Platinum</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Purity</label>
                                <SearchablePuritySelect
                                    value={newRate.purity}
                                    onChange={(val) => setNewRate({ ...newRate, purity: val })}
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Rate per Gram (₹)</label>
                                <input
                                    required
                                    type="number"
                                    className="input font-black"
                                    style={{ backgroundColor: `var(--primary-light)`, borderColor: `var(--primary-light)`, color: theme.primaryColor }}
                                    placeholder="0.00"
                                    value={newRate.rate}
                                    onChange={e => setNewRate({ ...newRate, rate: e.target.value })}
                                />
                            </div>
                            <button
                                type="submit"
                                className="w-full btn text-white shadow-lg transition-transform active:scale-95 mt-2"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                <FiSave /> Update Rate
                            </button>
                        </form>
                    </div>

                    {/* Current Rates List */}
                    <div className="md:col-span-3 space-y-4">
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest ml-2">Active Rates</h2>
                        </div>
                        {loading ? (
                            <div className="p-12 text-center text-slate-400">Loading rates...</div>
                        ) : (
                            <>
                                {viewMode === 'card' ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {rates.map(rate => (
                                            <div
                                                key={rate.id}
                                                className="bg-white p-5 rounded-2xl shadow-sm border-l-4 flex justify-between items-center group hover:shadow-md transition-all"
                                                style={{ borderLeftColor: theme.primaryColor }}
                                            >
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className="text-xs font-black px-2 py-0.5 rounded uppercase tracking-tighter"
                                                            style={{ backgroundColor: `var(--primary-light)`, color: theme.primaryColor }}
                                                        >
                                                            {rate.metalType}
                                                        </span>
                                                        <span className="text-lg font-black text-slate-800">{rate.purity}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] mt-1">
                                                        <FiClock /> Updated {new Date(rate.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-2xl font-black text-slate-800 tracking-tighter">₹{Number(rate.rate).toLocaleString()}</p>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">per Gram</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 border-b border-slate-100">
                                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Metal Type</th>
                                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Purity</th>
                                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Rate / Gram</th>
                                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Last Updated</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {rates.map(rate => (
                                                    <tr key={rate.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors group">
                                                        <td className="p-4">
                                                            <span
                                                                className="text-[10px] font-black px-2 py-1 rounded uppercase tracking-tighter"
                                                                style={{ backgroundColor: `var(--primary-light)`, color: theme.primaryColor }}
                                                            >
                                                                {rate.metalType}
                                                            </span>
                                                        </td>
                                                        <td className="p-4 font-bold text-slate-700">{rate.purity}</td>
                                                        <td className="p-4 text-right">
                                                            <span className="text-lg font-black text-slate-800 italic">₹{Number(rate.rate).toLocaleString()}</span>
                                                        </td>
                                                        <td className="p-4 text-right text-slate-400 text-[10px] font-medium">
                                                            {new Date(rate.updatedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {rates.length === 0 && (
                                    <div className="p-12 bg-slate-50 rounded-2xl text-center text-slate-400 border border-dashed border-slate-200">
                                        <FiActivity className="mx-auto text-4xl mb-2 opacity-10" />
                                        No rates set yet.
                                    </div>
                                )}
                            </>
                        )}

                        <div className="mt-8 p-6 bg-slate-50 rounded-2xl border border-slate-100 italic">
                            <h3 className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
                                <FiActivity size={12} /> Auto-Sync Notice
                            </h3>
                            <p className="text-xs text-slate-400 leading-relaxed font-medium">
                                Manual rates entered here will directly reflect in POS billing and purchase entries.
                                The system now tracks full history of your changes.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* History Section */}
            <div className="pt-8 border-t border-slate-100">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 px-2">
                    <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <FiClock /> Rate Change History
                    </h2>

                    {/* Filter Bar */}
                    <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-2 rounded-xl border border-slate-100 shadow-sm">
                        <div className="flex flex-col">
                            <label className="text-[10px] font-black uppercase text-slate-400 px-1 mb-1">Metal</label>
                            <select
                                className="input py-1.5 px-3 border-transparent bg-white text-xs h-9 min-w-[100px]"
                                value={filters.metalType}
                                onChange={e => setFilters({ ...filters, metalType: e.target.value })}
                            >
                                <option value="ALL">All Metals</option>
                                <option value="GOLD">Gold</option>
                                <option value="SILVER">Silver</option>
                                <option value="PLATINUM">Platinum</option>
                            </select>
                        </div>
                        <div className="flex flex-col">
                            <label className="text-[10px] font-black uppercase text-slate-400 px-1 mb-1">Purity</label>
                            <select
                                className="input py-1.5 px-3 border-transparent bg-white text-xs h-9 min-w-[100px]"
                                value={filters.purity}
                                onChange={e => setFilters({ ...filters, purity: e.target.value })}
                            >
                                <option value="ALL">All Purities</option>
                                <option value="24K">24K</option>
                                <option value="22K">22K</option>
                                <option value="18K">18K</option>
                                <option value="999">999 (Silver)</option>
                                <option value="925">925 (Silver)</option>
                            </select>
                        </div>
                        <div className="flex flex-col">
                            <label className="text-[10px] font-black uppercase text-slate-400 px-1 mb-1">From</label>
                            <input
                                type="date"
                                className="input py-1.5 px-3 border-transparent bg-white text-xs h-9"
                                value={filters.startDate}
                                onChange={e => setFilters({ ...filters, startDate: e.target.value })}
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="text-[10px] font-black uppercase text-slate-400 px-1 mb-1">To</label>
                            <input
                                type="date"
                                className="input py-1.5 px-3 border-transparent bg-white text-xs h-9"
                                value={filters.endDate}
                                onChange={e => setFilters({ ...filters, endDate: e.target.value })}
                            />
                        </div>
                        <div className="flex items-end mb-0.5 ml-2">
                            <button
                                onClick={() => setFilters({ metalType: 'ALL', purity: 'ALL', startDate: '', endDate: '' })}
                                className="text-[10px] font-bold text-slate-400 uppercase hover:text-red-500 transition-colors py-2 px-3 hover:bg-red-50 rounded-lg"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    {historyLoading ? (
                        <div className="p-12 text-center text-slate-400">Loading history...</div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100">
                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date & Time</th>
                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Metal</th>
                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Purity</th>
                                    <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Rate / Gram</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((h, i) => (
                                    <tr key={h.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                                        <td className="p-4 text-xs font-medium text-slate-500">
                                            {new Date(h.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                                        </td>
                                        <td className="p-4">
                                            <span className="text-[10px] font-bold text-slate-600 uppercase">{h.metalType}</span>
                                        </td>
                                        <td className="p-4 text-sm font-bold text-slate-800">{h.purity}</td>
                                        <td className="p-4 text-right">
                                            <span className="text-sm font-black text-slate-800 tracking-tight">₹{Number(h.rate).toLocaleString()}</span>
                                        </td>
                                    </tr>
                                ))}
                                {history.length === 0 && (
                                    <tr>
                                        <td colSpan="4" className="p-12 text-center text-slate-400 italic font-medium">No results found matching your filters.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
