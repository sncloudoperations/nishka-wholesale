import { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBarChart2, FiDownload, FiCheckCircle, FiAlertCircle, FiSearch, FiFileText, FiChevronRight, FiChevronDown, FiFolder, FiFile } from 'react-icons/fi';
import { exportToPDF } from '../../../utils/exportUtils';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

const TrialBalanceRow = ({ item, level, expanded, toggleExpand, onLedgerClick, branchColumns }) => {
    const isGroup = item.type === 'GROUP';
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expanded[item.id];

    const paddingLeft = `${level * 20 + 16}px`;

    return (
        <>
            <tr className={`hover:bg-slate-50 transition-colors border-b border-slate-100 ${isGroup ? 'bg-slate-50/50' : ''}`}>
                <td className="py-2 pr-4 border-r border-slate-100 text-slate-400 text-[10px] w-12 text-center">
                    {/* Optional Item Index or ID could go here if needed */}
                </td>
                <td className="py-2 pr-4 border-r border-slate-100">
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
                        {!isGroup && <span className="w-3.5 inline-block"></span>} {/* Spacer for non-groups */}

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
                                <span
                                    className="text-slate-600 cursor-pointer hover:text-primary hover:underline"
                                    onClick={() => onLedgerClick(item)}
                                >
                                    {item.name}
                                </span>
                            )}
                        </div>
                    </div>
                </td>
                <td className="px-4 py-2 border-r border-slate-100">
                    {item.groupType && (
                        <span className={`text-[9px] font-medium uppercase tracking-tighter px-2 py-0.5 rounded border inline-block text-center ${item.groupType === 'ASSETS' ? 'border-blue-200 bg-blue-50 text-blue-600' :
                            item.groupType === 'LIABILITIES' ? 'border-rose-200 bg-rose-50 text-rose-600' :
                                item.groupType === 'EQUITY' ? 'border-purple-200 bg-purple-50 text-purple-600' :
                                    item.groupType === 'INCOME' ? 'border-primary-light/50 bg-primary-light/20 text-primary-dark' :
                                        item.groupType === 'EXPENSES' ? 'border-amber-200 bg-amber-50 text-amber-600' :
                                            'border-slate-200 bg-slate-50 text-slate-600'
                            }`}>
                            {item.groupType.substring(0, 3)}
                        </span>
                    )}
                </td>
                <td className={`px-4 py-2 text-right tabular-nums border-r border-slate-100 text-xs ${(item.openingBalance || 0) < 0 ? 'text-rose-600' : 'text-slate-600'}`}>
                    {(item.openingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                <td className="px-4 py-2 text-right tabular-nums border-r border-slate-100 text-xs text-slate-600">
                    {item.debit > 0 ? (item.debit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                </td>
                <td className="px-4 py-2 text-right tabular-nums border-r border-slate-100 text-xs text-slate-600">
                    {item.credit > 0 ? (item.credit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                </td>
                <td className={`px-4 py-2 text-right tabular-nums text-xs font-medium border-r border-slate-100 ${(item.closingBalance || 0) < 0 ? 'text-rose-600' : 'text-primary-dark'}`}>
                    {(item.closingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                {branchColumns.map(b => (
                    <td key={b.id} className="px-4 py-2 text-right tabular-nums border-r border-slate-100 text-[10px] text-slate-500">
                        {((item.branches && item.branches[b.id]) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                ))}
            </tr>
            {isGroup && isExpanded && item.children && (
                item.children.map(child => (
                    <TrialBalanceRow
                        key={child.id}
                        item={child}
                        level={level + 1}
                        expanded={expanded}
                        toggleExpand={toggleExpand}
                        onLedgerClick={onLedgerClick}
                        branchColumns={branchColumns}
                    />
                ))
            )}
        </>
    );
};

export default function TrialBalance() {
    const { theme } = useTheme();
    const router = useRouter();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState({
        startDate: '',
        endDate: ''
    });
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [expanded, setExpanded] = useState({});

    // Columns to display
    const [displayBranches, setDisplayBranches] = useState([]);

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
            fetchTrialBalance();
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

    const fetchTrialBalance = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (dateRange.startDate) params.append('startDate', dateRange.startDate);
            if (dateRange.endDate) params.append('endDate', dateRange.endDate);
            if (selectedBranch) params.append('branchId', selectedBranch);

            const res = await api.get(`/accounting/reports/trial-balance?${params}`);
            setData(res.data);

            // Determine columns
            if (selectedBranch) {
                setDisplayBranches([]);
            } else {
                setDisplayBranches(res.data.branches || []);
            }

            // Auto-expand top level groups
            if (res.data && res.data.report) {
                const initialExpanded = {};
                res.data.report.forEach(g => {
                    initialExpanded[g.id] = true;
                });
                setExpanded(initialExpanded);
            }

        } catch (err) {
            console.error(err);
            toast.error('Failed to load trial balance');
        } finally {
            setLoading(false);
        }
    };

    const handleFilter = () => {
        fetchTrialBalance();
    };

    const toggleExpand = (id) => {
        setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const expandAll = () => {
        const newExpanded = {};
        const traverse = (items) => {
            items.forEach(item => {
                if (item.type === 'GROUP') {
                    newExpanded[item.id] = true;
                    if (item.children) traverse(item.children);
                }
            });
        };
        if (data?.report) traverse(data.report);
        setExpanded(newExpanded);
    };

    const collapseAll = () => {
        setExpanded({});
    };

    // Recursive search filter
    const filteredTree = useMemo(() => {
        if (!data?.report) return [];
        if (!searchTerm) return data.report;

        const lowerTerm = searchTerm.toLowerCase();

        const filterNode = (node) => {
            const nameMatches = node.name.toLowerCase().includes(lowerTerm);

            // If it's a group, check children
            let filteredChildren = [];
            if (node.children) {
                filteredChildren = node.children
                    .map(child => filterNode(child))
                    .filter(child => child !== null);
            }

            // Return node if it matches OR has matching children
            if (nameMatches || filteredChildren.length > 0) {
                return {
                    ...node,
                    children: filteredChildren,
                    // If filtering, we likely want to auto-expand to show matches
                    // We can handle this by side-effect or just letting user expand.
                    // Ideally we'd update 'expanded' state but doing that in render is bad.
                    // For now, just return the filtered structure.
                };
            }

            return null;
        };

        return data.report
            .map(node => filterNode(node))
            .filter(node => node !== null);
    }, [data, searchTerm]);

    // Effect to expand matching nodes when searching
    useEffect(() => {
        if (searchTerm && filteredTree.length > 0) {
            const newExpanded = {};
            const traverse = (nodes) => {
                nodes.forEach(node => {
                    if (node.type === 'GROUP') {
                        newExpanded[node.id] = true;
                        if (node.children) traverse(node.children);
                    }
                });
            };
            traverse(filteredTree);
            setExpanded(prev => ({ ...prev, ...newExpanded }));
        }
    }, [searchTerm, filteredTree]);


    const handleExportCSV = () => {
        if (!data) return;

        // Flatten for CSV
        const rows = [];
        const traverse = (items, depth = 0) => {
            items.forEach(item => {
                rows.push([
                    '  '.repeat(depth) + item.name,
                    item.groupName || item.name, // Group context
                    item.groupType || '',
                    (item.openingBalance || 0).toFixed(2),
                    (item.debit || 0).toFixed(2),
                    (item.credit || 0).toFixed(2),
                    (item.closingBalance || 0).toFixed(2)
                ]);
                if (item.children) traverse(item.children, depth + 1);
            });
        };

        // Use filtered tree or full data? Usually export what you see, but maybe full data is better.
        // Let's export what is visible (filteredTree)
        traverse(filteredTree);

        const csvContent = [
            ['Account', 'Group', 'Type', 'Opening', 'Debit', 'Credit', 'Closing'],
            ...rows,
            ['TOTAL', '', '', (data.totalOpening || 0).toFixed(2), (data.totalDebit || 0).toFixed(2), (data.totalCredit || 0).toFixed(2), (data.totalClosing || 0).toFixed(2)]
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `trial-balance-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
    };

    const handleExportPDF = () => {
        if (!data) return;
        // Flatten for PDF
        const pdfData = [];
        const traverse = (items, depth = 0) => {
            items.forEach(item => {
                pdfData.push({
                    ledgerName: '  '.repeat(depth * 2) + item.name, // Indent visual
                    groupName: item.groupName,
                    groupType: item.groupType,
                    openingBalanceFormatted: (item.openingBalance || 0).toFixed(2),
                    debitFormatted: (item.debit || 0).toFixed(2),
                    creditFormatted: (item.credit || 0).toFixed(2),
                    closingBalanceFormatted: (item.closingBalance || 0).toFixed(2)
                });
                if (item.children) traverse(item.children, depth + 1);
            });
        };
        traverse(filteredTree);

        const columns = [
            { header: 'Account Name', key: 'ledgerName' },
            { header: 'Group', key: 'groupName' },
            { header: 'Type', key: 'groupType' },
            { header: 'Opening', key: 'openingBalanceFormatted' },
            { header: 'Debit', key: 'debitFormatted' },
            { header: 'Credit', key: 'creditFormatted' },
            { header: 'Closing', key: 'closingBalanceFormatted' },
        ];

        // Add Total Row
        pdfData.push({
            ledgerName: 'TOTAL',
            openingBalanceFormatted: (data.totalOpening || 0).toFixed(2),
            debitFormatted: (data.totalDebit || 0).toFixed(2),
            creditFormatted: (data.totalCredit || 0).toFixed(2),
            closingBalanceFormatted: (data.totalClosing || 0).toFixed(2)
        });

        exportToPDF(pdfData, `Trial Balance ${dateRange.startDate || ''} - ${dateRange.endDate || ''}`, columns, theme.companyProfile, theme);
    };

    return (
        <div className="p-4 bg-[#f8fafc] min-h-screen text-slate-700">
            <Head>
                <title>Trial Balance | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Premium Gradient Header */}
            <header className="rounded-xl bg-gradient-to-r from-primary-dark to-primary p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg shadow-primary-dark/10 no-print">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/10">
                        <FiBarChart2 className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-lg font-normal text-white leading-tight">Trial Balance</h1>
                        <p className="text-white/80 text-[10px] uppercase font-normal tracking-widest mt-0.5">Hierarchical View</p>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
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

                    <div className="flex items-center gap-2">
                        <span className="text-[9px] text-white/60 uppercase tracking-tighter">Period</span>
                        <div className="flex items-center gap-2 bg-white/5 px-2 py-1 rounded border border-white/10">
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-xs text-white focus:ring-0 cursor-pointer font-normal [color-scheme:dark]"
                                value={dateRange.startDate}
                                onChange={e => setDateRange({ ...dateRange, startDate: e.target.value })}
                            />
                            <span className="text-white/30 text-xs">to</span>
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-xs text-white focus:ring-0 cursor-pointer font-normal [color-scheme:dark]"
                                value={dateRange.endDate}
                                onChange={e => setDateRange({ ...dateRange, endDate: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="relative">
                        <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40" size={14} />
                        <input
                            type="text"
                            placeholder="Search..."
                            className="bg-white/5 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/50 w-32 font-normal"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <button
                        onClick={handleFilter}
                        className="bg-white/20 hover:bg-white/30 text-white px-4 py-1.5 rounded-lg transition-all text-xs font-normal shadow-sm active:scale-95"
                    >
                        Apply
                    </button>

                    <div className="flex gap-2 border-l border-white/10 pl-2">
                        <button
                            onClick={handleExportCSV}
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

            {/* Integrity Summary Row */}
            {data && (
                <div className={`mb-6 px-4 py-3 border rounded-lg shadow-sm ${data.balanced ? 'bg-primary-light/20 border-primary-light text-primary-dark' : 'bg-red-50 border-red-200 text-red-800'}`}>
                    <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-3">
                            {data.balanced ? <FiCheckCircle className="text-primary-dark" size={18} /> : <FiAlertCircle className="text-rose-600" size={18} />}
                            <span className="font-normal uppercase tracking-wider">
                                {data.balanced ? 'Trial Balance Equilibrium Maintained' : 'Accounting Variance Detected!'}
                            </span>
                        </div>
                        <div className="flex gap-8 items-center tabular-nums">
                            <div className="flex flex-col items-end">
                                <span className="text-[9px] opacity-60 uppercase">Net Opening</span>
                                <span className="text-sm font-normal">₹{(data.totalOpening || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-[9px] opacity-60 uppercase">Total Debits</span>
                                <span className="text-sm font-normal">₹{(data.totalDebit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-[9px] opacity-60 uppercase">Total Credits</span>
                                <span className="text-sm font-normal">₹{(data.totalCredit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className={`flex flex-col items-end px-4 border-l ${data.balanced ? 'border-primary-light' : 'border-red-200'}`}>
                                <span className="text-[9px] opacity-60 uppercase">Net Closing</span>
                                <span className="text-sm font-normal">₹{(data.totalClosing || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* View Controls */}
            {data && (
                <div className="flex justify-end gap-2 mb-2">
                    <button onClick={expandAll} className="text-[10px] text-primary hover:underline uppercase tracking-wider font-medium">Expand All</button>
                    <span className="text-slate-300">|</span>
                    <button onClick={collapseAll} className="text-[10px] text-slate-500 hover:text-slate-700 hover:underline uppercase tracking-wider font-medium">Collapse All</button>
                </div>
            )}

            {loading ? (
                <div className="text-center py-20 text-xs text-slate-400 uppercase tracking-widest font-normal animate-pulse">Running Ledger Validation...</div>
            ) : data ? (
                <div className="border border-slate-300 shadow-xl shadow-slate-200/50 bg-white overflow-hidden rounded-lg">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <th className="px-4 py-2 text-left font-normal border-r border-slate-200 w-12">#</th>
                                    <th className="px-4 py-2 text-left font-normal border-r border-slate-200 min-w-[200px]">Account Particulars</th>
                                    <th className="px-4 py-2 text-left font-normal border-r border-slate-200 w-32">Classification</th>
                                    <th className="px-4 py-2 text-right font-normal border-r border-slate-200 w-32">Opening (₹)</th>
                                    <th className="px-4 py-2 text-right font-normal border-r border-slate-200 w-32">Debit (₹)</th>
                                    <th className="px-4 py-2 text-right font-normal border-r border-slate-200 w-32">Credit (₹)</th>
                                    <th className="px-4 py-2 text-right font-normal border-r border-slate-200 w-32 bg-slate-100/50">Closing (₹)</th>
                                    {displayBranches.map(b => (
                                        <th key={b.id} className="px-4 py-2 text-right font-normal border-r border-slate-200 w-32 text-slate-500 whitespace-nowrap">{b.name}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-normal">
                                {filteredTree.length === 0 ? (
                                    <tr><td colSpan={7 + displayBranches.length} className="px-4 py-10 text-center text-slate-300 text-xs uppercase tracking-widest font-normal">No Ledger Data Found</td></tr>
                                ) : (
                                    filteredTree.map((item, index) => (
                                        <TrialBalanceRow
                                            key={item.id}
                                            item={item}
                                            level={0}
                                            expanded={expanded}
                                            toggleExpand={toggleExpand}
                                            onLedgerClick={(ledger) => {
                                                router.push(`/accounting/reports/ledger?ledgerId=${ledger.id}&startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
                                            }}
                                            branchColumns={displayBranches}
                                        />
                                    ))
                                )}
                            </tbody>
                            <tfoot>
                                <tr className="bg-gradient-to-r from-primary-dark to-primary border-t border-slate-300">
                                    <td className="px-4 py-3 font-normal text-white border-r border-white/10 uppercase text-xs" colSpan="3">Grand Trial Totals</td>
                                    <td className="px-4 py-3 text-right tabular-nums text-white font-normal text-sm border-r border-white/10">
                                        {(data.totalOpening || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-white font-normal text-sm border-r border-white/10">
                                        {(data.totalDebit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-white font-normal text-sm border-r border-white/10">
                                        {(data.totalCredit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums text-white font-normal text-sm border-r border-white/10">
                                        {(data.totalClosing || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                    {displayBranches.map(b => (
                                        <td key={b.id} className="px-4 py-3 text-right tabular-nums text-white/80 font-normal text-xs border-r border-white/10">
                                            {((data.branchesTotalClosing && data.branchesTotalClosing[b.id]) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                    ))}
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* Footer Info */}
                    <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 flex justify-between items-center no-print">
                        <div className="text-[10px] text-slate-400 uppercase tracking-widest font-normal">
                            System Generated • High Density Reporting
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                            Hierarchical View Active
                        </div>
                    </div>
                </div>
            ) : (
                <div className="text-center py-20 text-slate-300 text-xs font-normal uppercase tracking-widest">No Trial Balance Available</div>
            )}

            <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                    body { background: white !important; margin: 0; padding: 0.5in; }
                    .bg-gradient-to-r { background: var(--primary) !important; -webkit-print-color-adjust: exact; }
                    .text-white { color: white !important; -webkit-print-color-adjust: exact; }
                    .border-slate-300 { border-color: #cbd5e1 !important; }
                    table { border-collapse: collapse !important; width: 100% !important; }
                }
            `}</style>
        </div>
    );
}
