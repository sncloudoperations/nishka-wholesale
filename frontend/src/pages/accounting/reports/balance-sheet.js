import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiLayers, FiDownload, FiCheckCircle, FiAlertCircle, FiFileText, FiChevronDown, FiChevronRight, FiFolder, FiFile } from 'react-icons/fi';
import { exportToPDF } from '../../../utils/exportUtils';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

const BSRow = ({ item, level, expanded, toggleExpand, branchColumns }) => {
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
                    <BSRow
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

export default function BalanceSheet() {
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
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
        if (items) {
            traverse(items.assets || []);
            traverse(items.liabilities || []);
            traverse(items.equity || []);
        }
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
            fetchBalanceSheet();
        }
    }, [asOfDate, selectedBranch, user]);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchBalanceSheet = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (asOfDate) params.append('asOfDate', asOfDate);
            if (selectedBranch) params.append('branchId', selectedBranch);

            const res = await api.get(`/accounting/reports/balance-sheet?${params}`);
            setData(res.data);

            // Determine columns
            if (selectedBranch) {
                setDisplayBranches([]);
            } else {
                setDisplayBranches(res.data.branches || []);
            }

            // Auto expand top level
            if (res.data) {
                const initialExpanded = {};
                [...(res.data.assets || []), ...(res.data.liabilities || []), ...(res.data.equity || [])].forEach(g => {
                    if (g.isGroup) initialExpanded[g.id] = true;
                });
                setExpanded(initialExpanded);
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to load balance sheet');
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
                type: node.isGroup ? 'Group' : 'Ledger',
                orig: node
            });
            if (node.children) flattenTree(node.children, result, level + 1);
        });
        return result;
    };

    const handleExportPDF = () => {
        if (!data) return;
        const columns = [
            { header: 'Account Name', key: 'ledgerName' },
            { header: 'Type', key: 'type' },
            { header: 'Amount', key: 'amountFormatted' }
        ];

        const assetRows = flattenTree(data.assets || []).map(item => ({ ...item, type: 'Asset', amountFormatted: item.amount.toFixed(2), ledgerName: item.name }));
        const liabilityRows = flattenTree(data.liabilities || []).map(item => ({ ...item, type: 'Liability', amountFormatted: item.amount.toFixed(2), ledgerName: item.name }));
        const equityRows = flattenTree(data.equity || []).map(item => ({ ...item, type: 'Equity', amountFormatted: item.amount.toFixed(2), ledgerName: item.name }));

        const combined = [
            { ledgerName: '--- ASSETS ---' },
            ...assetRows,
            { ledgerName: 'TOTAL ASSETS', amountFormatted: data.totalAssets.toFixed(2) },
            { ledgerName: '' },
            { ledgerName: '--- LIABILITIES ---' },
            ...liabilityRows,
            { ledgerName: '' },
            { ledgerName: '--- EQUITY ---' },
            ...equityRows,
            { ledgerName: 'TOTAL LIA + EQ', amountFormatted: (data.totalLiabilities + data.totalEquity).toFixed(2) }
        ];

        exportToPDF(
            combined,
            `Balance Sheet as of ${asOfDate}`,
            columns,
            theme?.companyProfile,
            theme
        );
    };

    return (
        <div className="p-4 bg-[#f8fafc] min-h-screen text-slate-700">
            <Head>
                <title>Balance Sheet | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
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
                        <FiLayers className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-lg font-normal text-white leading-tight">Financial Balance Sheet</h1>
                        <p className="text-white/80 text-[10px] uppercase font-normal tracking-widest mt-0.5">Corporate Accounting Division</p>
                    </div>
                </div>
                <div className="hidden md:block h-8 border-l border-white/10 mx-2" />
                <div className="flex flex-col md:flex-row items-center gap-4">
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
                            className="w-44 text-xs"
                        />
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                            <span className="text-[9px] text-white/60 uppercase tracking-tighter">Reporting Date</span>
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-sm text-white focus:ring-0 cursor-pointer font-normal [color-scheme:dark]"
                                value={asOfDate}
                                onChange={e => setAsOfDate(e.target.value)}
                            />
                        </div>
                        <button
                            onClick={fetchBalanceSheet}
                            className="bg-white/20 hover:bg-white/30 text-white px-4 py-1.5 rounded-lg transition-all text-xs font-normal shadow-sm active:scale-95"
                        >
                            Update Report
                        </button>
                    </div>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={handleExportPDF}
                        className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg transition-all text-xs font-normal border border-white/10 backdrop-blur-sm shadow-sm"
                    >
                        <FiFileText size={14} className="text-white" /> Export PDF
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg transition-all text-xs font-normal border border-white/10 backdrop-blur-sm shadow-sm"
                    >
                        <FiDownload size={14} className="text-white" /> Print
                    </button>
                </div>
            </header>

            {loading ? (
                <div className="text-center py-20 text-xs text-slate-400 uppercase tracking-widest font-normal">Processing Ledgers...</div>
            ) : data ? (
                <div className="overflow-x-auto text-[13px] font-normal">
                    {/* Integrity Summary Row */}
                    <div className={`mb-4 px-4 py-2 border rounded-lg ${data.balanced ? 'bg-primary-light/10 border-primary-light/30 text-primary-dark shadow-sm' : 'bg-red-50 border-red-200 text-red-800 shadow-sm'}`}>
                        <div className="flex justify-between items-center text-xs">
                            <div className="flex items-center gap-2">
                                {data.balanced ? <FiCheckCircle size={14} className="text-primary" /> : <FiAlertCircle size={14} />}
                                <span className={data.balanced ? 'font-medium text-primary-dark' : 'font-medium'}>{data.balanced ? 'Equilibrium Maintained' : 'Out of Balance!'}</span>
                            </div>
                            <div className="flex gap-6">
                                <span>Assets: <span className="font-medium">{data.totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></span>
                                <span>Lia + Eq: <span className="font-medium">{(data.totalLiabilities + data.totalEquity).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></span>
                                <span>Variance: <span className="font-medium">{(data.totalAssets - (data.totalLiabilities + data.totalEquity)).toFixed(2)}</span></span>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 mb-2 no-print">
                        <button onClick={() => expandAll(data)} className="text-[10px] hover:underline uppercase tracking-wider font-medium" style={{ color: 'var(--primary)' }}>Expand All</button>
                        <span className="text-slate-300">|</span>
                        <button onClick={collapseAll} className="text-[10px] text-slate-500 hover:text-slate-700 hover:underline uppercase tracking-wider font-medium">Collapse All</button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-0 border-t border-l border-b border-r border-slate-300 shadow-xl shadow-slate-200/50">
                        {/* ASSETS TABLE */}
                        <div className="border-r border-slate-300 overflow-x-auto">
                            <div
                                className="px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider"
                                style={{ background: `linear-gradient(to right, ${theme.primaryColor || '#10b981'}, ${theme.secondaryColor || '#059669'})` }}
                            >
                                Assets
                            </div>
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200 min-w-[200px]">Account Name</th>
                                        <th className="px-4 py-1.5 text-right font-normal border-r border-slate-200 min-w-[100px] bg-slate-100/50">Total</th>
                                        {displayBranches.map(b => (
                                            <th key={b.id} className="px-4 py-1.5 text-right font-normal border-r border-slate-200 min-w-[100px] text-slate-500 whitespace-nowrap">{b.name}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(data.assets || []).map(item => (
                                        <BSRow
                                            key={item.id}
                                            item={item}
                                            level={0}
                                            expanded={expanded}
                                            toggleExpand={toggleExpand}
                                            branchColumns={displayBranches}
                                        />
                                    ))}
                                    {/* Vertical Spacer */}
                                    {[...Array(Math.max(0, 10 - (data.assets?.length || 0)))].map((_, i) => (
                                        <tr key={`empty-${i}`} className="h-9">
                                            <td className="border-r border-slate-100"></td>
                                            <td className="border-r border-slate-100"></td>
                                            {displayBranches.map(b => <td key={b.id} className="border-r border-slate-100"></td>)}
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50 border-t border-slate-300">
                                        <td className="px-4 py-3 font-medium text-slate-700 border-r border-slate-200 uppercase text-xs">Total Assets</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-slate-800 font-bold border-r border-slate-200">
                                            {data.totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                        {displayBranches.map(b => (
                                            <td key={b.id} className="px-4 py-3 text-right tabular-nums text-slate-600 font-medium border-r border-slate-200 text-[11px]">
                                                {((data.branchesTotalAssets && data.branchesTotalAssets[b.id]) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        ))}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* LIABILITIES & EQUITY TABLE */}
                        <div className="overflow-x-auto">
                            <div
                                className="px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider"
                                style={{ background: `linear-gradient(to right, ${theme.secondaryColor || '#059669'}, ${theme.primaryColor || '#10b981'})` }}
                            >
                                Liabilities & Equity
                            </div>

                            {/* Liabilities Sub-section */}
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200 min-w-[200px]">Account Name</th>
                                        <th className="px-4 py-1.5 text-right font-normal border-r border-slate-200 min-w-[100px] bg-slate-100/50">Total</th>
                                        {displayBranches.map(b => (
                                            <th key={b.id} className="px-4 py-1.5 text-right font-normal border-r border-slate-200 min-w-[100px] text-slate-500 whitespace-nowrap">{b.name}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td colSpan={2 + displayBranches.length} className="px-4 py-1 bg-slate-50/50 text-[10px] text-slate-400 uppercase font-normal tracking-widest border-b border-slate-100">
                                            Liabilities
                                        </td>
                                    </tr>
                                    {(data.liabilities || []).map(item => (
                                        <BSRow
                                            key={item.id}
                                            item={item}
                                            level={0}
                                            expanded={expanded}
                                            toggleExpand={toggleExpand}
                                            branchColumns={displayBranches}
                                        />
                                    ))}

                                    <tr>
                                        <td colSpan={2 + displayBranches.length} className="px-4 py-1 bg-slate-50/50 text-[10px] text-slate-400 uppercase font-normal tracking-widest border-b border-t border-slate-100 mt-2">
                                            Equity & Retained Earnings
                                        </td>
                                    </tr>
                                    {(data.equity || []).map(item => (
                                        <BSRow
                                            key={item.id}
                                            item={item}
                                            level={0}
                                            expanded={expanded}
                                            toggleExpand={toggleExpand}
                                            branchColumns={displayBranches}
                                        />
                                    ))}

                                    {/* Vertical Spacer */}
                                    {[...Array(Math.max(0, 10 - ((data.liabilities?.length || 0) + (data.equity?.length || 0))))].map((_, i) => (
                                        <tr key={`empty-lia-${i}`} className="h-9">
                                            <td className="border-r border-slate-100"></td>
                                            <td className="border-r border-slate-100"></td>
                                            {displayBranches.map(b => <td key={b.id} className="border-r border-slate-100"></td>)}
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50 border-t border-slate-300">
                                        <td className="px-4 py-3 font-medium text-slate-700 border-r border-slate-200 uppercase text-xs">Total Lia + Eq</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-slate-800 font-bold border-r border-slate-200">
                                            {(data.totalLiabilities + data.totalEquity).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                        {displayBranches.map(b => {
                                            const total = ((data.branchesTotalLiabilities && data.branchesTotalLiabilities[b.id]) || 0) +
                                                ((data.branchesTotalEquity && data.branchesTotalEquity[b.id]) || 0);
                                            return (
                                                <td key={b.id} className="px-4 py-3 text-right tabular-nums text-slate-600 font-medium border-r border-slate-200 text-[11px]">
                                                    {total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>

                    <div className="mt-8 text-center text-[10px] text-slate-300 uppercase tracking-[0.3em] font-normal no-print">
                        Computer Generated Document - Professional Accounting Mode
                    </div>
                </div>
            ) : (
                <div className="text-center py-20 text-slate-300 text-xs font-normal uppercase tracking-widest">No Data Available</div>
            )}

            <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                    body { background: white !important; margin: 0; padding: 0.5in; }
                    .bg-slate-100 { background-color: #f1f5f9 !important; -webkit-print-color-adjust: exact; }
                    .bg-slate-50 { background-color: #f8fafc !important; -webkit-print-color-adjust: exact; }
                    .border-slate-300 { border-color: #cbd5e1 !important; }
                    .grid { display: flex !important; flex-direction: row !important; }
                    .grid > div { flex: 1 !important; }
                }
            `}</style>
        </div>
    );
}
