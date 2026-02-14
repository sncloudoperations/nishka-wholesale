import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiLayers, FiDownload, FiCheckCircle, FiAlertCircle, FiFileText } from 'react-icons/fi';
import { exportToPDF } from '../../../utils/exportUtils';
import { useTheme } from '@/context/ThemeContext';

export default function BalanceSheet() {
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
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
        fetchBalanceSheet();
    }, []);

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
        } catch (err) {
            console.error(err);
            toast.error('Failed to load balance sheet');
        } finally {
            setLoading(false);
        }
    };

    const handleExportPDF = () => {
        if (!data) return;
        const columns = [
            { header: 'Account Name', key: 'ledgerName' },
            { header: 'Group', key: 'groupName' },
            { header: 'Type', key: 'type' },
            { header: 'Amount', key: 'amountFormatted' }
        ];

        const assetRows = data.assets.map(item => ({ ...item, type: 'Asset', amountFormatted: item.amount.toFixed(2) }));
        const liabilityRows = data.liabilities.map(item => ({ ...item, type: 'Liability', amountFormatted: item.amount.toFixed(2) }));
        const equityRows = data.equity.map(item => ({ ...item, type: 'Equity', amountFormatted: item.amount.toFixed(2) }));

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
            {/* Premium Gradient Header */}
            <header className="rounded-xl bg-gradient-to-r from-primary-dark to-primary p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg shadow-primary-dark/10 no-print">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/10">
                        <FiLayers className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-lg font-normal text-white leading-tight">Financial Balance Sheet</h1>
                        <p className="text-white/80 text-[10px] uppercase font-normal tracking-widest mt-0.5">Corporate Accounting Division</p>
                    </div>
                    <div className="hidden md:block h-8 border-l border-white/10 mx-2" />
                    <div className="flex flex-col md:flex-row items-center gap-4">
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
                    <div className={`mb-4 px-4 py-2 border ${data.balanced ? 'bg-primary-light/20 border-primary-light text-primary-dark' : 'bg-red-50 border-red-200 text-red-800'}`}>
                        <div className="flex justify-between items-center text-xs">
                            <div className="flex items-center gap-2">
                                {data.balanced ? <FiCheckCircle size={14} /> : <FiAlertCircle size={14} />}
                                <span>{data.balanced ? 'Equilibrium Maintained' : 'Out of Balance!'}</span>
                            </div>
                            <div className="flex gap-6">
                                <span>Assets: {data.totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                <span>Lia + Eq: {(data.totalLiabilities + data.totalEquity).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                <span>Variance: {(data.totalAssets - (data.totalLiabilities + data.totalEquity)).toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 border-t border-l border-slate-300 shadow-xl shadow-slate-200/50">
                        {/* ASSETS TABLE */}
                        <div className="border-r border-b border-slate-300">
                            <div className="bg-gradient-to-r from-primary-dark to-primary px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider">
                                Assets (Application of Funds)
                            </div>
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200">Account Name</th>
                                        <th className="px-4 py-1.5 text-right font-normal">Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {data.assets.map((item, index) => (
                                        <tr key={index} className="hover:bg-slate-50 transition-colors text-slate-600">
                                            <td className="px-4 py-1.5 border-r border-slate-100">
                                                <div className="font-normal">{item.ledgerName}</div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-tighter">{item.groupName}</div>
                                            </td>
                                            <td className="px-4 py-1.5 text-right tabular-nums">
                                                {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                    {/* Vertical Spacer */}
                                    {[...Array(Math.max(0, 10 - data.assets.length))].map((_, i) => (
                                        <tr key={`empty-${i}`} className="h-9">
                                            <td className="border-r border-slate-100"></td>
                                            <td></td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-gradient-to-r from-primary-dark to-primary border-t border-slate-300">
                                        <td className="px-4 py-3 font-normal text-white border-r border-white/10 uppercase text-xs">Total Assets</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-white font-normal">
                                            {data.totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* LIABILITIES & EQUITY TABLE */}
                        <div className="border-r border-b border-slate-300">
                            <div className="bg-gradient-to-r from-primary-dark to-primary px-4 py-3 border-b border-slate-300 text-xs text-white uppercase font-normal tracking-wider">
                                Liabilities & Equity (Sources of Funds)
                            </div>

                            {/* Liabilities Sub-section */}
                            <table className="w-full border-collapse">
                                <thead className="bg-slate-50 text-[11px] uppercase text-slate-400 border-b border-slate-200">
                                    <tr>
                                        <th className="px-4 py-1.5 text-left font-normal border-r border-slate-200">Account Name</th>
                                        <th className="px-4 py-1.5 text-right font-normal">Amount</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td colSpan="2" className="px-4 py-1 bg-slate-50/50 text-[10px] text-slate-400 uppercase font-normal tracking-widest border-b border-slate-100">
                                            Liabilities
                                        </td>
                                    </tr>
                                    {data.liabilities.map((item, index) => (
                                        <tr key={index} className="border-b border-slate-50 hover:bg-slate-50 text-slate-600">
                                            <td className="px-4 py-1.5 border-r border-slate-100">
                                                <div className="font-normal">{item.ledgerName}</div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-tighter">{item.groupName}</div>
                                            </td>
                                            <td className="px-4 py-1.5 text-right tabular-nums">
                                                {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}

                                    <tr>
                                        <td colSpan="2" className="px-4 py-1 bg-slate-50/50 text-[10px] text-slate-400 uppercase font-normal tracking-widest border-b border-t border-slate-100 mt-2">
                                            Equity & Retained Earnings
                                        </td>
                                    </tr>
                                    {data.equity.map((item, index) => (
                                        <tr key={index} className="border-b border-slate-50 hover:bg-slate-50 text-slate-600">
                                            <td className="px-4 py-1.5 border-r border-slate-100">
                                                <div className="font-normal">{item.ledgerName}</div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-tighter">{item.groupName}</div>
                                            </td>
                                            <td className="px-4 py-1.5 text-right tabular-nums text-primary-dark">
                                                {item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}

                                    {/* Vertical Spacer */}
                                    {[...Array(Math.max(0, 10 - (data.liabilities.length + data.equity.length)))].map((_, i) => (
                                        <tr key={`empty-lia-${i}`} className="h-9">
                                            <td className="border-r border-slate-100"></td>
                                            <td></td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-gradient-to-r from-primary-dark to-primary border-t border-slate-300">
                                        <td className="px-4 py-3 font-normal text-white border-r border-white/10 uppercase text-xs">Total Lia + Eq</td>
                                        <td className="px-4 py-3 text-right tabular-nums text-white font-normal">
                                            {(data.totalLiabilities + data.totalEquity).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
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
