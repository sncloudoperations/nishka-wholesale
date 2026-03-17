import { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBarChart2, FiDownload, FiChevronRight, FiChevronDown, FiSearch, FiFileText, FiFilter } from 'react-icons/fi';
import { exportToPDF } from '../../../utils/exportUtils';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function MISReport() {
    const { theme } = useTheme();
    const router = useRouter();
    const [reportData, setReportData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState({
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0]
    });
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [expandedRows, setExpandedRows] = useState(new Set());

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
        fetchMISReport();
    }, [dateRange, selectedBranch]);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchMISReport = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (dateRange.startDate) params.append('startDate', dateRange.startDate);
            if (dateRange.endDate) params.append('endDate', dateRange.endDate);
            if (selectedBranch) params.append('branchId', selectedBranch);

            const res = await api.get(`/accounting/reports/mis?${params}`);
            setReportData(res.data.report);

            // Expand all top-level groups by default
            const initialExpanded = new Set();
            res.data.report.forEach(item => initialExpanded.add(item.id));
            setExpandedRows(initialExpanded);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load MIS Report');
        } finally {
            setLoading(false);
        }
    };

    const toggleRow = (id) => {
        setExpandedRows(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    // Flatten data for easier rendering with depth
    const flattenData = (items, depth = 0) => {
        const result = [];
        items.forEach(item => {
            // Apply search filter if active
            const passesSearch = !searchTerm ||
                item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (item.children && hasVisibleChildren(item.children, searchTerm));

            if (passesSearch) {
                result.push({ ...item, depth });
                if (expandedRows.has(item.id) && item.children) {
                    result.push(...flattenData(item.children, depth + 1));
                }
            }
        });
        return result;
    };

    const hasVisibleChildren = (children, search) => {
        return children.some(c =>
            c.name.toLowerCase().includes(search.toLowerCase()) ||
            (c.children && hasVisibleChildren(c.children, search))
        );
    };

    const displayData = useMemo(() => flattenData(reportData), [reportData, expandedRows, searchTerm]);

    const handleExportPDF = () => {
        if (!reportData.length) return;
        const columns = [
            { header: 'Particulars', key: 'name' },
            { header: 'Opening', key: 'openingForm' },
            { header: 'Debit', key: 'debitForm' },
            { header: 'Credit', key: 'creditForm' },
            { header: 'Closing', key: 'closingForm' },
        ];

        // Format for PDF - use indentation for particulars
        const pdfRows = flattenData(reportData).map(item => ({
            ...item,
            name: '  '.repeat(item.depth) + item.name,
            openingForm: item.opening.toFixed(2),
            debitForm: item.debit.toFixed(2),
            creditForm: item.credit.toFixed(2),
            closingForm: item.closing.toFixed(2),
        }));

        exportToPDF(pdfRows, `MIS Report ${dateRange.startDate || ''} - ${dateRange.endDate || ''}`, columns, theme.companyProfile, theme);
    };

    return (
        <div className="p-4 bg-[#f8fafc] min-h-screen text-slate-700">
            <Head>
                <title>MIS Report | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Header */}
            <header className="rounded-xl bg-white border border-slate-200 p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm no-print text-slate-800">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                        <FiBarChart2 size={20} className="text-primary" />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold leading-tight text-primary">Master Information System (MIS)</h1>
                        <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mt-0.5">Hierarchical Finance Structure Report</p>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-[9px] text-slate-400 uppercase tracking-tighter">Branch</span>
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
                        <span className="text-[9px] text-slate-400 uppercase tracking-tighter">Period</span>
                        <div className="flex items-center gap-2 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-xs text-slate-600 focus:ring-0 cursor-pointer font-bold"
                                value={dateRange.startDate}
                                onChange={e => setDateRange({ ...dateRange, startDate: e.target.value })}
                            />
                            <span className="text-slate-300 text-xs">to</span>
                            <input
                                type="date"
                                className="bg-transparent border-none p-0 text-xs text-slate-600 focus:ring-0 cursor-pointer font-bold"
                                value={dateRange.endDate}
                                onChange={e => setDateRange({ ...dateRange, endDate: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="relative">
                        <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input
                            type="text"
                            placeholder="Search..."
                            className="bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-600 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-primary w-32 font-normal hover:border-primary/30 transition-colors"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <button
                        onClick={fetchMISReport}
                        className="bg-primary hover:bg-primary-dark text-white px-4 py-1.5 rounded-lg transition-all text-xs font-bold shadow-sm active:scale-95"
                    >
                        Apply
                    </button>

                    <button
                        onClick={handleExportPDF}
                        className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg transition-all border border-slate-200 shadow-sm"
                        title="Export PDF"
                    >
                        <FiFileText size={14} className="text-primary" />
                    </button>
                </div>
            </header>

            {loading ? (
                <div className="text-center py-20 text-xs text-slate-400 uppercase tracking-widest font-normal animate-pulse">Aggregating Financial Hierarchy...</div>
            ) : reportData.length > 0 ? (
                <div className="border border-slate-300 shadow-xl shadow-slate-200/50 bg-white overflow-hidden rounded-lg">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <th className="px-6 py-3 text-left font-bold border-r border-slate-200">Financial Particulars</th>
                                    <th className="px-6 py-3 text-right font-bold border-r border-slate-200 w-40">Opening (₹)</th>
                                    <th className="px-6 py-3 text-right font-bold border-r border-slate-200 w-40">Debit (₹)</th>
                                    <th className="px-6 py-3 text-right font-bold border-r border-slate-200 w-40">Credit (₹)</th>
                                    <th className="px-6 py-3 text-right font-bold w-40">Closing (₹)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {displayData.map((item, index) => (
                                    <tr
                                        key={item.id}
                                        className={`transition-colors text-[13px] 
                                            ${item.type === 'GROUP'
                                                ? (item.depth === 0 ? 'bg-slate-100 border-t border-slate-300' : 'bg-slate-50/50')
                                                : 'hover:bg-blue-50/50 border-b border-slate-100'
                                            }`}
                                    >
                                        <td className="px-6 py-2 border-r border-slate-200/60">
                                            <div
                                                className="flex items-center gap-2"
                                                style={{ paddingLeft: `${item.depth * 24}px` }}
                                            >
                                                {item.type === 'GROUP' ? (
                                                    <button
                                                        onClick={() => toggleRow(item.id)}
                                                        className="text-slate-500 hover:text-primary transition-colors"
                                                    >
                                                        {expandedRows.has(item.id) ? <FiChevronDown size={14} strokeWidth={3} /> : <FiChevronRight size={14} strokeWidth={3} />}
                                                    </button>
                                                ) : (
                                                    <span className="w-4 inline-block"></span>
                                                )}

                                                <span className={`
                                                    ${item.type === 'GROUP'
                                                        ? 'font-bold text-primary uppercase tracking-tight'
                                                        : 'font-normal text-slate-600 italic'
                                                    }
                                                `}>
                                                    {item.name}
                                                </span>

                                                {item.type === 'GROUP' && (
                                                    <span className="text-[9px] bg-slate-200 text-slate-600 px-1.5 rounded font-bold ml-2 opacity-70">GRP</span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Amounts */}
                                        <td className={`px-6 py-2 text-right tabular-nums border-r border-slate-200/60 
                                            ${item.type === 'GROUP' ? 'font-bold text-slate-700' : 'font-normal text-slate-500'}`}>
                                            {item.opening !== 0 ? item.opening.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                                        </td>
                                        <td className={`px-6 py-2 text-right tabular-nums border-r border-slate-200/60 
                                            ${item.type === 'GROUP' ? 'font-bold text-slate-700' : 'font-normal text-slate-500'}`}>
                                            {item.debit > 0 ? item.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                                        </td>
                                        <td className={`px-6 py-2 text-right tabular-nums border-r border-slate-200/60 
                                            ${item.type === 'GROUP' ? 'font-bold text-slate-700' : 'font-normal text-slate-500'}`}>
                                            {item.credit > 0 ? item.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}
                                        </td>
                                        <td className={`px-6 py-2 text-right tabular-nums 
                                            ${item.type === 'GROUP' ? 'font-bold text-slate-800' : 'font-medium text-slate-600'}`}>
                                            {item.closing !== 0 ? item.closing.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="text-center py-20 text-slate-300 text-xs font-normal uppercase tracking-widest">No Financial Data Available for this period</div>
            )}

            <style jsx global>{`
                @media print {
                    .no-print { display: none !important; }
                }
            `}</style>
        </div>
    );
}
