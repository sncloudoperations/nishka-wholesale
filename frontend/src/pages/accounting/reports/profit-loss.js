import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiTrendingUp, FiDownload, FiFileText } from 'react-icons/fi';
import { exportToPDF } from '../../../utils/exportUtils';
import { useTheme } from '@/context/ThemeContext';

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
        fetchProfitLoss();
    }, []);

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
        } catch (err) {
            console.error(err);
            toast.error('Failed to load P&L report');
        } finally {
            setLoading(false);
        }
    };

    const handleExportPDF = () => {
        if (!data) return;

        // Flatten data for PDF
        const pdfData = [];

        // Income Section
        pdfData.push({ ledgerName: 'INCOME', amount: '' });
        (data.income || []).forEach(item => {
            pdfData.push({
                ledgerName: item.ledgerName,
                amount: (item.total || item.amount || 0).toFixed(2)
            });
        });
        pdfData.push({ ledgerName: 'Total Income', amount: (data.totalIncome || 0).toFixed(2) });

        // Expense Section
        pdfData.push({ ledgerName: '', amount: '' }); // Spacer
        pdfData.push({ ledgerName: 'EXPENSES', amount: '' });
        (data.expenses || []).forEach(item => {
            pdfData.push({
                ledgerName: item.ledgerName,
                amount: (item.total || item.amount || 0).toFixed(2)
            });
        });
        pdfData.push({ ledgerName: 'Total Expenses', amount: (data.totalExpenses || 0).toFixed(2) });

        // Net Profit/Loss
        pdfData.push({ ledgerName: '', amount: '' }); // Spacer
        pdfData.push({
            ledgerName: data.netProfit >= 0 ? 'NET PROFIT' : 'NET LOSS',
            amount: Math.abs(data.netProfit || 0).toFixed(2)
        });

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

    const filteredIncome = data?.income || [];
    const filteredExpenses = data?.expenses || [];

    const handleExport = () => {
        if (!data) return;
        const csvContent = [
            ['INCOME'],
            ['Ledger Name', 'Group', 'Amount'],
            ...filteredIncome.map(item => [item.ledgerName, item.groupName, (item.total || 0).toFixed(2)]),
            ['', 'TOTAL INCOME', (data.totalIncome || 0).toFixed(2)],
            [''],
            ['EXPENSES'],
            ['Ledger Name', 'Group', 'Amount'],
            ...filteredExpenses.map(item => [item.ledgerName, item.groupName, (item.total || 0).toFixed(2)]),
            ['', 'TOTAL EXPENSES', (data.totalExpenses || 0).toFixed(2)],
            [''],
            ['', data.netProfit >= 0 ? 'NET PROFIT' : 'NET LOSS', Math.abs(data.netProfit).toFixed(2)]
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
            {/* Premium Gradient Header */}
            <header className="rounded-xl bg-gradient-to-r from-primary-dark to-primary p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg shadow-primary-dark/10 no-print">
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
                        <select
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-white/50 cursor-pointer disabled:opacity-50"
                            value={selectedBranch}
                            onChange={e => setSelectedBranch(e.target.value)}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                        >
                            {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <option value="" className="text-slate-800">All Branches</option>}
                            {branches.map(branch => (
                                <option key={branch.id} value={branch.id} className="text-slate-800">{branch.name}</option>
                            ))}
                        </select>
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
                            Update Report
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
                <div className="space-y-6 overflow-x-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                        {/* INCOME TABLE */}
                        <div className="border border-slate-300 shadow-xl shadow-slate-200/50 bg-white">
                            <div className="bg-gradient-to-r from-primary-dark to-primary px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider">
                                Income Analysis
                            </div>
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200 w-12">#</th>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200">Particulars</th>
                                        <th className="px-4 py-1.5 text-right font-normal border-r border-slate-200">Weight (g)</th>
                                        <th className="px-4 py-1.5 text-right font-normal">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-normal">
                                    {filteredIncome.length === 0 ? (
                                        <tr><td colSpan="4" className="px-4 py-10 text-center text-slate-300 text-xs uppercase tracking-widest font-normal">No Income Recorded</td></tr>
                                    ) : (
                                        filteredIncome.map((item, index) => (
                                            <tr key={index} className="hover:bg-slate-50 transition-colors text-[13px] text-slate-600">
                                                <td className="px-4 py-1.5 text-[10px] text-slate-400 border-r border-slate-100">{index + 1}</td>
                                                <td className="px-4 py-1.5 border-r border-slate-100">
                                                    <div className="font-normal">{item.ledgerName}</div>
                                                    <div className="text-[10px] text-slate-400 uppercase tracking-tighter">{item.groupName}</div>
                                                </td>
                                                <td className="px-4 py-1.5 text-right tabular-nums text-slate-500 border-r border-slate-100">
                                                    {(item.weight || 0).toFixed(3)}
                                                </td>
                                                <td className="px-4 py-1.5 text-right tabular-nums text-primary-dark">
                                                    {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                    {/* Vertical Spacer */}
                                    {[...Array(Math.max(0, 12 - filteredIncome.length))].map((_, i) => (
                                        <tr key={`empty-inc-${i}`} className="h-9">
                                            <td className="border-r border-slate-100"></td>
                                            <td className="border-r border-slate-100"></td>
                                            <td className="border-r border-slate-100"></td>
                                            <td></td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-gradient-to-r from-primary-dark to-primary border-t border-slate-300">
                                        <td className="px-4 py-3 font-normal text-white border-r border-white/10 uppercase text-xs" colSpan="3">Total Operating Income</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-white font-normal text-sm">
                                            {data.totalIncome.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* EXPENSES TABLE */}
                        <div className="border border-slate-300 shadow-xl shadow-slate-200/50 bg-white">
                            <div className="bg-gradient-to-r from-primary-dark to-primary px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider">
                                Expense Analysis
                            </div>
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200 w-12">#</th>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200">Particulars</th>
                                        <th className="px-4 py-1.5 text-right font-normal border-r border-slate-200">Weight (g)</th>
                                        <th className="px-4 py-1.5 text-right font-normal">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-normal">
                                    {filteredExpenses.length === 0 ? (
                                        <tr><td colSpan="4" className="px-4 py-10 text-center text-slate-300 text-xs uppercase tracking-widest font-normal">No Expenses Recorded</td></tr>
                                    ) : (
                                        filteredExpenses.map((item, index) => (
                                            <tr key={index} className="hover:bg-slate-50 transition-colors text-[13px] text-slate-600">
                                                <td className="px-4 py-1.5 text-[10px] text-slate-400 border-r border-slate-100">{index + 1}</td>
                                                <td className="px-4 py-1.5 border-r border-slate-100">
                                                    <div className="font-normal">{item.ledgerName}</div>
                                                    <div className="text-[10px] text-slate-400 uppercase tracking-tighter">{item.groupName}</div>
                                                </td>
                                                <td className="px-4 py-1.5 text-right tabular-nums text-slate-500 border-r border-slate-100">
                                                    {(item.weight || 0).toFixed(3)}
                                                </td>
                                                <td className="px-4 py-1.5 text-right tabular-nums text-rose-600">
                                                    {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                    {/* Vertical Spacer */}
                                    {[...Array(Math.max(0, 12 - filteredExpenses.length))].map((_, i) => (
                                        <tr key={`empty-exp-${i}`} className="h-9">
                                            <td className="border-r border-slate-100"></td>
                                            <td className="border-r border-slate-100"></td>
                                            <td className="border-r border-slate-100"></td>
                                            <td></td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-gradient-to-r from-primary-dark to-primary border-t border-slate-300">
                                        <td className="px-4 py-3 font-normal text-white border-r border-white/10 uppercase text-xs" colSpan="3">Total Operating Expenses</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-white font-normal text-sm">
                                            {data.totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>

                    {/* FINAL SUMMARY ROW */}
                    <div className="p-0.5 bg-gradient-to-r from-primary-dark to-primary rounded-xl overflow-hidden shadow-xl ring-1 ring-white/10">
                        <div className="bg-white/5 backdrop-blur-md px-8 py-6 flex justify-between items-center">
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
                    </div>

                    <div className="text-center text-[10px] text-slate-300 uppercase tracking-[0.3em] font-normal pt-4 no-print">
                        Computer Generated Document - Professional Accounting Mode
                    </div>
                </div>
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
