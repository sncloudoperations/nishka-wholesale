import { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiFileText, FiDownload, FiPrinter, FiCalendar, FiFilter, FiDollarSign, FiHash } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import { motion, AnimatePresence } from 'framer-motion';

const CURRENCY_NOTES = [
    { label: '500', value: 500 },
    { label: '200', value: 200 },
    { label: '100', value: 100 },
    { label: '50', value: 50 },
    { label: '20', value: 20 },
    { label: '10', value: 10 },
    { label: '5', value: 5 },
    { label: '2', value: 2 },
    { label: '1', value: 1 }
];

const SectionHeader = ({ title, color }) => (
    <div className="flex items-center gap-2 mb-2 mt-6">
        <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: color || '#1e3a8a' }}>{title}</h2>
        <div className="flex-grow h-[1px] bg-gray-200"></div>
    </div>
);

const DataTable = ({ columns, data, footer, title, titleColor }) => (
    <div className="mb-4">
        {title && (
            <h3 className="text-[11px] font-bold uppercase mb-1 ml-2" style={{ color: titleColor || '#ef4444' }}>{title}</h3>
        )}
        <table className="w-full border-collapse text-[11px]">
            <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                    {columns.map((col, idx) => (
                        <th key={idx} className={`px-2 py-1.5 font-semibold text-gray-500 uppercase tracking-tighter ${col.align === 'right' ? 'text-right' : 'text-left'}`}>
                            {col.header}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
                {data && data.length > 0 ? data.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-gray-50/50 transition-colors">
                        {columns.map((col, cIdx) => (
                            <td key={cIdx} className={`px-2 py-1.5 ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'} ${col.bold ? 'font-semibold' : ''}`}>
                                {col.render ? col.render(row) : row[col.key]}
                            </td>
                        ))}
                    </tr>
                )) : (
                    <tr>
                        <td colSpan={columns.length} className="px-2 py-4 text-center text-gray-400 italic">No records found</td>
                    </tr>
                )}
            </tbody>
            {footer && (
                <tfoot className="bg-gray-50/80 border-t-2 border-gray-200">
                    <tr>
                        {columns.map((col, idx) => (
                            <td key={idx} className={`px-2 py-2 font-bold text-gray-700 ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}>
                                {footer[col.key] || ''}
                            </td>
                        ))}
                    </tr>
                </tfoot>
            )}
        </table>
    </div>
);

export default function CashBalanceReport() {
    const { theme } = useTheme();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [branches, setBranches] = useState([]);
    const [filters, setFilters] = useState({
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        branchId: ''
    });

    const [denominations, setDenominations] = useState(
        CURRENCY_NOTES.reduce((acc, note) => ({ ...acc, [note.value]: 0 }), {})
    );

    const denominationTotal = useMemo(() => {
        return Object.entries(denominations).reduce((sum, [val, qty]) => sum + (parseInt(val) * (parseInt(qty) || 0)), 0);
    }, [denominations]);

    useEffect(() => {
        fetchInitialData();
    }, []);

    useEffect(() => {
        fetchReport();
    }, [filters]);

    const fetchInitialData = async () => {
        try {
            const [bRes, userRes] = await Promise.all([
                api.get('/branches'),
                localStorage.getItem('user')
            ]);
            setBranches(bRes.data);

            if (userRes) {
                const user = JSON.parse(userRes);
                if (user.role !== 'admin' && user.branchId) {
                    setFilters(prev => ({ ...prev, branchId: user.branchId.toString() }));
                }
            }
        } catch (error) {
            console.error(error);
        }
    };

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams(filters);
            const res = await api.get(`/accounting/reports/cash-balance?${params}`);
            setData(res.data);
        } catch (error) {
            toast.error('Failed to load report');
        } finally {
            setLoading(false);
        }
    };

    const handleDenomChange = (val, qty) => {
        setDenominations(prev => ({ ...prev, [val]: qty }));
    };

    const numberToWords = (num) => {
        // Simple mock for now
        return num.toLocaleString('en-IN') + " Only";
    };

    const saleColumns = [
        { header: 'Gw', key: 'gw', align: 'right', render: r => r.gw.toFixed(3) },
        { header: 'Sw', key: 'sw', align: 'right', render: r => r.sw.toFixed(3) },
        { header: 'Nw', key: 'nw', align: 'right', render: r => r.nw.toFixed(3) },
        { header: 'Metal Value', key: 'metalValue', align: 'right', render: r => r.metalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
        { header: 'Making', key: 'making', align: 'right', render: r => r.making.toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
        { header: 'St.Chrg', key: 'stoneChrg', align: 'right', render: r => r.stoneChrg.toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
        { header: 'Discount', key: 'discount', align: 'right', render: r => r.discount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
        { header: 'GST', key: 'gst', align: 'right', render: r => r.gst.toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
        { header: 'Total Amount', key: 'total', align: 'right', render: r => r.total.toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
    ];

    const getSaleFooter = (items) => {
        if (!items || items.length === 0) return {};
        const sum = (key) => items.reduce((a, b) => a + (parseFloat(b[key]) || 0), 0);
        return {
            nw: sum('nw').toFixed(3),
            gw: sum('gw').toFixed(3),
            sw: sum('sw').toFixed(3),
            metalValue: sum('metalValue').toLocaleString('en-IN', { minimumFractionDigits: 2 }),
            making: sum('making').toLocaleString('en-IN', { minimumFractionDigits: 2 }),
            stoneChrg: sum('stoneChrg').toLocaleString('en-IN', { minimumFractionDigits: 2 }),
            discount: sum('discount').toLocaleString('en-IN', { minimumFractionDigits: 2 }),
            gst: sum('gst').toLocaleString('en-IN', { minimumFractionDigits: 2 }),
            total: sum('total').toLocaleString('en-IN', { minimumFractionDigits: 2 }),
        };
    };

    const netCash = (data?.paymentSummary?.CASH || 0) - (data?.incomeExpenses?.filter(ie => ie.type === 'PAYMENT')?.reduce((a, b) => a + b.amount, 0) || 0);

    return (
        <div className="p-4 bg-gray-50 min-h-screen">
            <Head>
                <title>Cash Balance Report | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <header className="rounded-xl bg-white border border-slate-200 p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm no-print">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                        <FiFileText className="text-primary" size={20} />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold text-primary leading-tight">Cash Balance Report</h1>
                        <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest mt-0.5">Daily reconciliation summary</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex bg-slate-50 rounded-lg border border-slate-200 p-1">
                        <div className="flex items-center gap-2 px-3 border-r border-slate-200">
                            <FiCalendar className="text-slate-400" size={14} />
                            <input
                                type="date"
                                className="text-xs border-none p-0 focus:ring-0 w-28 bg-transparent text-slate-600 font-bold"
                                value={filters.startDate}
                                onChange={e => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
                            />
                        </div>
                        <div className="flex items-center gap-2 px-3 border-r border-slate-200">
                            <FiFilter className="text-slate-400" size={14} />
                            <SearchableSelect
                                variant="compact"
                                options={[{ value: '', label: 'All Branches' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                                value={filters.branchId}
                                onChange={val => setFilters(prev => ({ ...prev, branchId: val }))}
                                className="w-40 border-none shadow-none text-xs"
                            />
                        </div>
                        <button
                            onClick={() => window.print()}
                            className="flex items-center gap-2 px-4 py-1.5 bg-primary text-white rounded-md text-xs hover:bg-primary-dark transition-all font-bold shadow-sm active:scale-95"
                        >
                            <FiPrinter size={14} /> Print Report
                        </button>
                    </div>
                </div>
            </header>

            <AnimatePresence mode="wait">
                {loading ? (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex flex-col items-center justify-center py-32"
                    >
                        <div className="w-10 h-10 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                        <p className="mt-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Compiling Data...</p>
                    </motion.div>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white shadow-2xl rounded-sm p-12 max-w-5xl mx-auto print:shadow-none print:p-0"
                    >
                        {/* Report Header */}
                        <div className="flex justify-between items-start mb-8 border-b pb-6">
                            <div>
                                <h1 className="text-lg font-black uppercase text-gray-900 leading-none mb-1">{data?.company?.companyName || 'SITAARE GOLD AND DIAMONDS LIMITED'}</h1>
                                <p className="text-[10px] text-gray-600 max-w-xs">{data?.company?.address || 'Ground Floor, Survey No. 99/B, House No. 1-56/PA, Padma Arcade, Main Road'}</p>
                            </div>
                            <div className="text-right">
                                <h2 className="text-xl font-black text-blue-900 border-b-2 border-blue-900 pb-1 mb-2 inline-block">CASH BALANCE REPORT</h2>
                                <div className="text-[11px] font-bold text-gray-500">
                                    <p>{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                                    <p>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                                </div>
                            </div>
                        </div>

                        {/* Top Summary */}
                        <div className="flex justify-between items-center mb-6 bg-slate-50/50 p-3 border-y border-slate-100 italic font-bold text-[11px]">
                            <div className="flex gap-4">
                                <span className="text-slate-500">Date From : <span className="text-slate-900">{filters.startDate}</span></span>
                                <span className="text-slate-500">Date To : <span className="text-slate-900">{filters.endDate}</span></span>
                            </div>
                            <div className="text-sm font-bold text-slate-500">
                                Opening Cash : <span className="text-primary tabular-nums text-lg ml-2">₹ {data?.openingCash?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        {/* Sale Section */}
                        <SectionHeader title="Sale" color="#1e3a8a" />
                        {data?.salesByCategory?.map((cat, idx) => (
                            <div key={idx} className="mb-6">
                                <div className="flex justify-between items-center px-2 py-1 bg-red-50/30 border-l-4 border-red-500 text-[11px]">
                                    <span className="font-bold text-red-600 uppercase tracking-widest">{cat.name}</span>
                                    <div className="flex gap-8 italic font-bold">
                                        <span>Average Gold Rate : <span className="text-blue-900 tabular-nums">₹ {cat.avgRate.toLocaleString('en-IN')}</span></span>
                                        <span>Average MC % : <span className="text-blue-900 tabular-nums">{cat.avgMcPercent.toFixed(2)}%</span></span>
                                    </div>
                                </div>
                                <DataTable columns={saleColumns} data={[cat]} footer={getSaleFooter([cat])} />
                            </div>
                        ))}
                        <div className="mt-2 text-right">
                            <span className="text-sm font-black uppercase border-t-2 border-gray-900 pt-1">Grand Total : ₹ {data?.salesByCategory?.reduce((a, b) => a + b.total, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>

                        {/* Payment Summary Section */}
                        <div className="grid grid-cols-2 gap-8 items-start">
                            <div>
                                <SectionHeader title="Payment Details" color="#1e3a8a" />
                                <table className="w-full text-[11px]">
                                    <tbody className="divide-y">
                                        {Object.entries(data?.paymentSummary || {}).map(([mode, amt]) => (
                                            <tr key={mode} className="hover:bg-gray-50">
                                                <td className="py-2 text-gray-600 font-bold uppercase">{mode}</td>
                                                <td className="py-2 text-right tabular-nums font-black">₹ {amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-gray-50 font-black text-gray-900 border-t-2 border-gray-900">
                                            <td className="py-2 uppercase">Total Collections</td>
                                            <td className="py-2 text-right tabular-nums">₹ {Object.values(data?.paymentSummary || {}).reduce((a, b) => a + b, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    </tbody>
                                </table>

                                <SectionHeader title="Income & Expense" color="#1e3a8a" />
                                <DataTable
                                    columns={[
                                        { header: 'Ledger Name', key: 'ledgerName' },
                                        { header: 'Type', key: 'mode' },
                                        { header: 'Amount', key: 'amount', align: 'right', render: r => r.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) }
                                    ]}
                                    data={data?.incomeExpenses}
                                    footer={{
                                        ledgerName: 'Total',
                                        amount: data?.incomeExpenses?.reduce((a, b) => a + b.amount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })
                                    }}
                                />
                            </div>

                             <div className="bg-white p-4 border border-slate-200 rounded-lg shadow-sm">
                                <h3 className="text-xs font-black uppercase text-primary mb-4 border-b border-primary/10 pb-2 flex items-center gap-2">
                                    <FiDollarSign /> Currency Denominations
                                </h3>
                                <div className="space-y-3">
                                    {CURRENCY_NOTES.map(note => (
                                        <div key={note.value} className="flex items-center gap-4 group">
                                            <div className="flex items-center gap-2 w-20">
                                                <FiHash size={12} className="text-primary/30 group-hover:text-primary transition-colors" />
                                                <span className="text-[11px] font-bold text-slate-400 group-hover:text-slate-900 transition-colors">{note.label} ×</span>
                                            </div>
                                            <input
                                                type="number"
                                                className="w-full h-8 text-xs border-transparent border-b-slate-200 border-b focus:border-b-primary focus:ring-0 px-2 py-1 bg-transparent tabular-nums font-black transition-all text-primary"
                                                min="0"
                                                value={denominations[note.value]}
                                                onChange={e => handleDenomChange(note.value, e.target.value)}
                                                placeholder="0"
                                            />
                                            <div className="w-32 text-right tabular-nums text-[11px] font-bold text-slate-500">
                                                {((parseInt(denominations[note.value]) || 0) * note.value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    ))}
                                    <div className="pt-4 border-t-2 border-primary/20 flex justify-between items-center">
                                        <span className="text-[11px] font-black uppercase text-primary">Total Count: <span className="tabular-nums">{Object.values(denominations).reduce((a, b) => a + (parseInt(b) || 0), 0)}</span></span>
                                        <div className="text-right">
                                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Denomination Total</p>
                                            <span className="text-lg font-black text-primary tabular-nums">₹ {denominationTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Closing Summary */}
                        <div className="mt-12 space-y-2 max-w-2xl ml-auto border-t-4 border-gray-900 pt-6">
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase">
                                <span className="text-gray-500 italic">Opening Cash Balance</span>
                                <span className="tabular-nums">₹ {data?.openingCash?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase">
                                <span className="text-gray-500 italic">Expected Closing (System)</span>
                                <span className="tabular-nums">₹ {(data?.openingCash + netCash).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-[11px] font-bold uppercase border-b pb-1">
                                <span className="text-gray-500 italic">Physical Cash (Denominations)</span>
                                <span className="tabular-nums">₹ {denominationTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>

                            <div className="flex justify-between items-center bg-white border-2 border-primary text-primary px-6 py-4 rounded-xl shadow-lg mt-6">
                                <div>
                                    <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Variance (Short / Excess)</h4>
                                    <p className="text-xs italic font-bold text-slate-500">{numberToWords(Math.abs(denominationTotal - (data?.openingCash + netCash)))}</p>
                                </div>
                                <div className="text-right">
                                    <span className={`text-4xl font-black tabular-nums ${denominationTotal - (data?.openingCash + netCash) >= 0 ? 'text-green-600' : 'text-rose-600'}`}>
                                        {denominationTotal - (data?.openingCash + netCash) >= 0 ? '+' : '-'} ₹ {Math.abs(denominationTotal - (data?.openingCash + netCash)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Signatures */}
                        <div className="mt-20 flex justify-between px-8 text-[10px] font-bold uppercase tracking-widest text-gray-400">
                            <div className="text-center border-t border-gray-300 pt-4 w-40">Cashier Signature</div>
                            <div className="text-center border-t border-gray-300 pt-4 w-40">Manager Signature</div>
                            <div className="text-center border-t border-gray-300 pt-4 w-40">Store Head Signature</div>
                        </div>

                        {/* Footer Disclaimer */}
                        <div className="mt-12 text-center text-[10px] text-gray-300 uppercase italic tracking-widest">
                            * System Generated Professional Cash Audit Report *
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <style jsx global>{`
                @import url('https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;700&display=swap');
                
                body {
                    font-family: 'Inter', system-ui, sans-serif;
                }

                .tabular-nums {
                    font-family: 'Roboto Mono', monospace;
                }

                @media print {
                    .no-print { display: none !important; }
                    body { background: white !important; margin: 0; padding: 0; }
                    .print\:shadow-none { box-shadow: none !important; }
                    .print\:p-0 { padding: 40px !important; }
                    .bg-gray-50 { background-color: #f9fafb !important; -webkit-print-color-adjust: exact; }
                    .bg-blue-900 { background-color: #1e3a8a !important; -webkit-print-color-adjust: exact; }
                    .text-white { color: white !important; -webkit-print-color-adjust: exact; }
                    .bg-gray-900 { background-color: #111827 !important; -webkit-print-color-adjust: exact; }
                }

                /* Custom Scrollbar */
                ::-webkit-scrollbar { width: 6px; }
                ::-webkit-scrollbar-track { background: transparent; }
                ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
                ::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
            `}</style>
        </div>
    );
}
