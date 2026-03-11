import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiTrendingUp, FiDownload, FiFileText, FiChevronDown, FiChevronRight, FiFolder, FiFile } from 'react-icons/fi';
import { exportToPDF } from '../../../utils/exportUtils';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';


const PLRow = ({ item, level, expanded, toggleExpand, branchColumns }) => {
    const isGroup = item.isGroup;
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expanded[item.id];

    // Indentation
    const paddingLeft = `${level * 16 + 12}px`;

    return (
        <>
            <tr className={`hover:bg-slate-50 transition-colors border-b border-slate-100 ${isGroup ? 'bg-slate-50/30' : ''}`}>
                <td className="py-1.5 pr-4 border-r border-slate-100">
                    <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft }}
                    >
                        {isGroup && (
                            <button
                                onClick={() => toggleExpand(item.id)}
                                className={`text-slate-400 hover:text-primary transition-colors ${!hasChildren ? 'opacity-0 cursor-default' : ''}`}
                            >
                                {isExpanded ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
                            </button>
                        )}
                        {!isGroup && <span className="w-3.5 inline-block"></span>}

                        <div className="flex items-center gap-2 pointer-events-auto">
                            {isGroup ? (
                                <FiFolder className="text-amber-400 flex-shrink-0" size={14} />
                            ) : (
                                <FiFile className="text-slate-300 flex-shrink-0" size={12} />
                            )}

                            {isGroup ? (
                                <span
                                    className="font-medium text-slate-700 cursor-pointer hover:text-primary"
                                    onClick={() => toggleExpand(item.id)}
                                >
                                    {item.name}
                                </span>
                            ) : (
                                <span className="text-slate-600">
                                    {item.name}
                                </span>
                            )}
                        </div>
                    </div>
                </td>
                <td className="px-4 py-1.5 text-right tabular-nums text-slate-600 border-r border-slate-100 font-medium bg-slate-50/50">
                    {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                {branchColumns.map(b => (
                    <td key={b.id} className="px-4 py-1.5 text-right tabular-nums text-slate-500 text-[11px] border-r border-slate-100">
                        {((item.branches && item.branches[b.id]) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                ))}
            </tr>
            {isGroup && isExpanded && item.children && (
                item.children.map(child => (
                    <PLRow
                        key={child.id}
                        item={child}
                        level={level + 1}
                        expanded={expanded}
                        toggleExpand={toggleExpand}
                        branchColumns={branchColumns}
                    />
                ))
            )}
        </>
    );
};

export default function ProfitLoss() {
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [dateRange, setDateRange] = useState({
        startDate: '',
        endDate: new Date().toISOString().split('T')[0]
    });
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [expanded, setExpanded] = useState({});

    // Columns to display
    const [displayBranches, setDisplayBranches] = useState([]);

    // Toggle expand/collapse
    const toggleExpand = (id) => {
        setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const expandAll = (items) => {
        const newExpanded = {};
        const traverse = (nodes) => {
            nodes.forEach(node => {
                if (node.isGroup) {
                    newExpanded[node.id] = true;
                    if (node.children) traverse(node.children);
                }
            });
        };
        traverse(items.income || []);
        traverse(items.expenses || []);
        setExpanded(newExpanded);
    };

    const collapseAll = () => setExpanded({});

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setSelectedBranch(u.branchId?.toString() || '');
            }
        }
        fetchBranches();
    }, []);

    useEffect(() => {
        if (user) {
            fetchProfitLoss();
        }
    }, [dateRange, selectedBranch, user]);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchProfitLoss = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (dateRange.startDate) params.append('startDate', dateRange.startDate);
            if (dateRange.endDate) params.append('endDate', dateRange.endDate);
            if (selectedBranch) params.append('branchId', selectedBranch);

            const res = await api.get(`/accounting/reports/profit-loss?${params}`);
            setData(res.data);

            // Determine columns
            if (selectedBranch) {
                setDisplayBranches([]);
            } else {
                setDisplayBranches(res.data.branches || []);
            }

            // Auto expand top level
            if (res.data) {
                // Basic auto expand logic if needed, or leave collapsed
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to load P&L report');
        } finally {
            setLoading(false);
        }
    };

    // Flatten helper for exports
    const flattenTree = (nodes, result = [], level = 0) => {
        nodes.forEach(node => {
            result.push({
                name: '  '.repeat(level) + node.name,
                amount: node.amount,
                type: node.isGroup ? 'Group' : 'Ledger'
            });
            if (node.children) flattenTree(node.children, result, level + 1);
        });
        return result;
    };

    const handleExportPDF = () => {
        if (!data) return;

        const incomeFlat = flattenTree(data.income);
        const expensesFlat = flattenTree(data.expenses);

        const pdfData = [
            { name: '--- INCOME ---', amount: '' },
            ...incomeFlat.map(i => ({ ledgerName: i.name, amount: i.amount.toFixed(2) })),
            { name: 'TOTAL INCOME', amount: data.totalIncome.toFixed(2) },
            { name: '', amount: '' },
            { name: '--- EXPENSES ---', amount: '' },
            ...expensesFlat.map(i => ({ ledgerName: i.name, amount: i.amount.toFixed(2) })),
            { name: 'TOTAL EXPENSES', amount: data.totalExpenses.toFixed(2) },
            { name: '', amount: '' },
            {
                name: data.netProfit >= 0 ? 'NET PROFIT' : 'NET LOSS',
                amount: Math.abs(data.netProfit).toFixed(2)
            }
        ];

        const columns = [
            { header: 'Particulars', key: 'ledgerName' },
            { header: 'Amount', key: 'amount' }
        ];

        exportToPDF(
            pdfData,
            `Profit & Loss ${dateRange.startDate ? `from ${dateRange.startDate}` : ''} to ${dateRange.endDate}`,
            columns,
            theme?.companyProfile,
            theme
        );
    };

    const handleExport = () => {
        if (!data) return;

        const incomeFlat = flattenTree(data.income);
        const expensesFlat = flattenTree(data.expenses);

        const csvContent = [
            ['INCOME'],
            ['Particulars', 'Amount'],
            ...incomeFlat.map(item => [`"${item.name}"`, item.amount.toFixed(2)]),
            ['TOTAL INCOME', (data.totalIncome || 0).toFixed(2)],
            [''],
            ['EXPENSES'],
            ['Particulars', 'Amount'],
            ...expensesFlat.map(item => [`"${item.name}"`, item.amount.toFixed(2)]),
            ['TOTAL EXPENSES', (data.totalExpenses || 0).toFixed(2)],
            [''],
            [data.netProfit >= 0 ? 'NET PROFIT' : 'NET LOSS', Math.abs(data.netProfit).toFixed(2)]
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `profit-loss-${dateRange.startDate || 'all'}-${dateRange.endDate || 'all'}.csv`;
        a.click();
    };

    return (
        <div className="p-4 bg-[#f8fafc] min-h-screen text-slate-700">
            <Head>
                <title>Profit & Loss | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Premium Gradient Header */}
            <header
                className="rounded-xl p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg no-print"
                style={{
                    background: `linear-gradient(to right, ${theme.secondaryColor || '#059669'}, ${theme.primaryColor || '#10b981'})`,
                    boxShadow: `0 10px 15px -3px ${theme.primaryColor}30`
                }}
            >
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/10">
                        <FiTrendingUp className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-lg font-normal text-white leading-tight">Profit & Loss Statement</h1>
                        <p className="text-white/80 text-[10px] uppercase font-normal tracking-widest mt-0.5">Financial Performance</p>
                    </div>
                </div>
                <div className="flex flex-col md:flex-row items-center gap-4">
                    <div className="hidden md:block h-8 border-l border-white/10 mx-2" />
                    {/* Branch Selector */}
                    <div className="flex items-center gap-2">
                        <span className="text-[9px] text-white/60 uppercase tracking-tighter">Branch</span>
                        <SearchableSelect
                            variant="compact"
                            options={[
                                { value: '', label: 'All Branches' },
                                ...branches.map(b => ({ value: b.id, label: b.name }))
                            ]}
                            value={selectedBranch}
                            onChange={(val) => setSelectedBranch(val)}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                            placeholder="Select Branch"
                            className="w-40 text-xs text-slate-700"
                        />
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                            <span className="text-[9px] text-white/60 uppercase tracking-tighter">Start Date</span>
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-sm text-white focus:ring-0 cursor-pointer font-normal [color-scheme:dark]"
                                value={dateRange.startDate}
                                onChange={e => setDateRange({ ...dateRange, startDate: e.target.value })}
                            />
                        </div>
                        <div className="w-px h-6 bg-white/10"></div>
                        <div className="flex flex-col">
                            <span className="text-[9px] text-white/60 uppercase tracking-tighter">End Date</span>
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-sm text-white focus:ring-0 cursor-pointer font-normal [color-scheme:dark]"
                                value={dateRange.endDate}
                                onChange={e => setDateRange({ ...dateRange, endDate: e.target.value })}
                            />
                        </div>
                        <button
                            onClick={fetchProfitLoss}
                            className="ml-2 bg-white/20 hover:bg-white/30 text-white px-4 py-1.5 rounded-lg transition-all text-xs font-normal shadow-sm active:scale-95"
                        >
                            Update
                        </button>
                    </div>

                    <div className="flex gap-2 border-l border-white/10 pl-2">
                        <button
                            onClick={handleExport}
                            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-all border border-white/10 backdrop-blur-sm shadow-sm"
                            title="Export CSV"
                        >
                            <FiDownload size={14} />
                        </button>
                        <button
                            onClick={handleExportPDF}
                            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-all border border-white/10 backdrop-blur-sm shadow-sm"
                            title="Export PDF"
                        >
                            <FiFileText size={14} />
                        </button>
                    </div>
                </div>
            </header>

            {loading ? (
                <div className="text-center py-20 text-xs text-slate-400 uppercase tracking-widest font-normal animate-pulse">Analyzing Financial Records...</div>
            ) : data ? (
                <>
                    <div className="flex justify-end gap-2 mb-4">
                        <button onClick={() => expandAll(data)} className="text-[10px] hover:underline uppercase tracking-wider font-medium" style={{ color: 'var(--primary)' }}>Expand All</button>
                        <span className="text-slate-300">|</span>
                        <button onClick={collapseAll} className="text-[10px] text-slate-500 hover:text-slate-700 hover:underline uppercase tracking-wider font-medium">Collapse All</button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                        {/* INCOME */}
                        <div className="border border-slate-300 shadow-xl shadow-slate-200/50 bg-white rounded-lg overflow-x-auto">
                            <div
                                className="px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider"
                                style={{ background: `linear-gradient(to right, ${theme.primaryColor || '#10b981'}, ${theme.secondaryColor || '#059669'})` }}
                            >
                                Income Analysis (Credits)
                            </div>
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-2 text-left font-normal border-r border-slate-200 min-w-[200px]">Particulars</th>
                                        <th className="px-4 py-2 text-right font-normal border-r border-slate-200 min-w-[100px] bg-slate-100/50">Total (₹)</th>
                                        {displayBranches.map(b => (
                                            <th key={b.id} className="px-4 py-2 text-right font-normal border-r border-slate-200 min-w-[100px] text-slate-500 whitespace-nowrap">{b.name}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-normal">
                                    {data.income && data.income.map(item => (
                                        <PLRow
                                            key={item.id}
                                            item={item}
                                            level={0}
                                            expanded={expanded}
                                            toggleExpand={toggleExpand}
                                            branchColumns={displayBranches}
                                        />
                                    ))}
                                    {(!data.income || data.income.length === 0) && (
                                        <tr><td colSpan={2 + displayBranches.length} className="px-4 py-10 text-center text-slate-300 text-xs uppercase tracking-widest font-normal">No Income Recorded</td></tr>
                                    )}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50 border-t border-slate-300">
                                        <td className="px-4 py-3 font-medium text-slate-600 border-r border-slate-100 uppercase text-xs">Total Income</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-slate-800 font-bold text-sm border-r border-slate-200">
                                            {data.totalIncome.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                        {displayBranches.map(b => (
                                            <td key={b.id} className="px-4 py-3 text-right tabular-nums text-slate-600 font-medium border-r border-slate-200 text-[11px]">
                                                {((data.branchesTotalIncome && data.branchesTotalIncome[b.id]) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        ))}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* EXPENSES */}
                        <div className="border border-slate-300 shadow-xl shadow-slate-200/50 bg-white rounded-lg overflow-x-auto">
                            <div
                                className="px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider"
                                style={{ background: `linear-gradient(to right, ${theme.secondaryColor || '#059669'}, ${theme.primaryColor || '#10b981'})` }}
                            >
                                Expense Analysis (Debits)
                            </div>
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-2 text-left font-normal border-r border-slate-200 min-w-[200px]">Particulars</th>
                                        <th className="px-4 py-2 text-right font-normal border-r border-slate-200 min-w-[100px] bg-slate-100/50">Total (₹)</th>
                                        {displayBranches.map(b => (
                                            <th key={b.id} className="px-4 py-2 text-right font-normal border-r border-slate-200 min-w-[100px] text-slate-500 whitespace-nowrap">{b.name}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-normal">
                                    {data.expenses && data.expenses.map(item => (
                                        <PLRow
                                            key={item.id}
                                            item={item}
                                            level={0}
                                            expanded={expanded}
                                            toggleExpand={toggleExpand}
                                            branchColumns={displayBranches}
                                        />
                                    ))}
                                    {(!data.expenses || data.expenses.length === 0) && (
                                        <tr><td colSpan={2 + displayBranches.length} className="px-4 py-10 text-center text-slate-300 text-xs uppercase tracking-widest font-normal">No Expenses Recorded</td></tr>
                                    )}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50 border-t border-slate-300">
                                        <td className="px-4 py-3 font-medium text-slate-600 border-r border-slate-100 uppercase text-xs">Total Expenses</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-slate-800 font-bold text-sm border-r border-slate-200">
                                            {data.totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                        {displayBranches.map(b => (
                                            <td key={b.id} className="px-4 py-3 text-right tabular-nums text-slate-600 font-medium border-r border-slate-200 text-[11px]">
                                                {((data.branchesTotalExpenses && data.branchesTotalExpenses[b.id]) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        ))}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>

                    {/* FINAL SUMMARY ROW */}
                    <div
                        className="mt-6 p-0.5 rounded-xl overflow-hidden shadow-xl ring-1 ring-white/10"
                        style={{ background: `linear-gradient(to right, ${theme.secondaryColor || '#059669'}, ${theme.primaryColor || '#10b981'})` }}
                    >
                        <div className="bg-white/5 backdrop-blur-md px-8 py-6 flex flex-col gap-4">
                            <div className="flex justify-between items-center border-b border-white/10 pb-4">
                                <div>
                                    <span className="block text-white/60 uppercase text-[10px] tracking-[0.2em] font-normal mb-1">Statement Summary</span>
                                    <h3 className="text-white text-xl font-normal tracking-tight">
                                        {data.isProfitable ? 'Operational Surplus (Net Profit)' : 'Operational Deficit (Net Loss)'}
                                    </h3>
                                </div>
                                <div className="text-right">
                                    <span className="text-3xl font-normal text-white tabular-nums tracking-tighter">
                                        <span className="text-sm mr-2 opacity-60">₹</span>
                                        {Math.abs(data.netProfit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </span>
                                    <p className="text-[10px] text-white/50 uppercase tracking-widest mt-1">Reflected in Retained Earnings</p>
                                </div>
                            </div>

                            {/* Branch Wise Net Profit Summary */}
                            {displayBranches.length > 0 && (
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 pt-2">
                                    {displayBranches.map(b => {
                                        const net = (data.branchesNetProfit && data.branchesNetProfit[b.id]) || 0;
                                        return (
                                            <div key={b.id} className="text-center">
                                                <div className="text-[10px] text-white/60 uppercase tracking-wider mb-1 truncate">{b.name}</div>
                                                <div className={`font-medium tabular-nums ${net >= 0 ? 'text-white' : 'text-red-200'}`}>
                                                    {Math.abs(net).toLocaleString('en-IN', { minimumFractionDigits: 2 })} {net < 0 && '(Loss)'}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : (
                <div className="text-center py-20 text-slate-300 text-xs font-normal uppercase tracking-widest">No Analysis Available</div>
            )}

            <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                    body { background: white !important; margin: 0; padding: 0.5in; }
                    .bg-gradient-to-r { background: var(--primary) !important; -webkit-print-color-adjust: exact; }
                    .text-white { color: white !important; -webkit-print-color-adjust: exact; }
                    .border-slate-300 { border-color: #cbd5e1 !important; }
                    .grid { display: flex !important; flex-direction: row !important; gap: 20px !important; }
                    .grid > div { flex: 1 !important; }
                }
            `}</style>
        </div>
    );
}
