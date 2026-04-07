import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiDownload, FiPrinter, FiFilter, FiSearch, FiChevronRight, FiChevronDown, FiCalendar, FiArrowUpRight, FiArrowDownLeft } from 'react-icons/fi';

export default function DayBook() {
    const { theme } = useTheme();
    const router = useRouter();
    const [dayBookData, setDayBookData] = useState([]);
    const [openingBalance, setOpeningBalance] = useState(0);
    const [openingWeight, setOpeningWeight] = useState(0);
    const [summary, setSummary] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(false);

    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [viewType, setViewType] = useState('COMBINED'); // 'FINANCIAL', 'WEIGHT' or 'COMBINED'
    const [transactionType, setTransactionType] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState('');

    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setSelectedBranch(u.branchId?.toString() || '');
            }
        }
        fetchCompanyProfile();
        fetchBranches();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error("Failed to load branches");
        }
    };

    const fetchCompanyProfile = async () => {
        try {
            const res = await api.get('/company');
            setCompany(res.data);
        } catch (err) {
            console.error("Failed to load company info");
        }
    };

    const fetchReport = async () => {
        setLoading(true);
        try {
            const res = await api.get('/accounting/reports/day-book', {
                params: {
                    startDate,
                    endDate,
                    branchId: selectedBranch,
                    transactionType,
                    searchTerm
                }
            });

            setDayBookData(res.data.dayBook);
            setOpeningBalance(res.data.openingBalance);
            setOpeningWeight(res.data.openingWeight);
            setSummary(res.data.summary);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load Day Book');
        } finally {
            setLoading(false);
        }
    };

    const [expandedRows, setExpandedRows] = useState(new Set());
    const toggleRow = (id) => {
        const next = new Set(expandedRows);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setExpandedRows(next);
    };

    const handlePrint = () => window.print();

    const handleExport = () => {
        const headers = ['Date', 'Voucher Number', 'Type', 'Particulars', 'Ledger', 'Debit', 'Credit', 'Weight In', 'Weight Out', 'Balance', 'Weight Bal', 'Branch', 'Narration'];
        let csv = headers.join(',') + '\n';
        
        // Opening Row
        csv += `${startDate},-,-,Opening Balance,-,-,-,-,-,${openingBalance},${openingWeight},-,\n`;

        dayBookData.forEach(row => {
            const line = [
                new Date(row.date).toLocaleDateString(),
                row.voucherNumber,
                row.voucherType,
                `"${row.particulars}"`,
                `"${row.otherLedger}"`,
                row.debit,
                row.credit,
                row.weightIn,
                row.weightOut,
                row.balance,
                row.weightBalance,
                row.branchName,
                `"${row.narration || ''}"`
            ];
            csv += line.join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `DayBook_${startDate}_to_${endDate}.csv`;
        a.click();
    };

    return (
        <div id="printable-report" className="p-4 md:p-8 bg-white min-h-screen">
            <Head>
                <title>Day Book | {company?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <style jsx global>{`
                @media print {
                    @page { size: A4 landscape; margin: 5mm; }
                    body { print-color-adjust: exact; -webkit-print-color-adjust: exact; background: white !important; }
                    .print\\:hidden { display: none !important; }
                    #printable-report { padding: 0 !important; margin: 0 !important; width: 100% !important; }
                    table { font-size: 8px !important; }
                    th, td { padding: 2px 4px !important; }
                }
            `}</style>

            {/* Filters Section */}
            <div className="mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-sm print:hidden">
                <div className="flex flex-wrap items-end gap-4">
                    <div className="flex-1 min-w-[200px]">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Branch</label>
                        <select
                            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                            value={selectedBranch}
                            onChange={(e) => setSelectedBranch(e.target.value)}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                        >
                            {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <option value="">All Branches</option>}
                            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                    </div>

                    <div className="w-40">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">From Date</label>
                        <input type="date" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    </div>

                    <div className="w-40">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">To Date</label>
                        <input type="date" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                    </div>

                    <div className="w-48">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Voucher Type</label>
                        <select className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm" value={transactionType} onChange={(e) => setTransactionType(e.target.value)}>
                            <option value="ALL">All Transactions</option>
                            <option value="SALES">Sales</option>
                            <option value="PURCHASE">Purchase</option>
                            <option value="RECEIPT">Receipt</option>
                            <option value="PAYMENT">Payment</option>
                            <option value="JOURNAL">Journal</option>
                            <option value="CONTRA">Contra</option>
                        </select>
                    </div>

                    <div className="flex-1 min-w-[200px]">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Search Keywords</label>
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder="Voucher #, Particulars, Narration..." 
                                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>

                    <button 
                        onClick={fetchReport} 
                        className="bg-primary text-white h-10 px-6 rounded-xl font-bold text-sm hover:shadow-lg transition-all flex items-center gap-2"
                    >
                        <FiFilter /> Generate
                    </button>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-200 flex justify-between items-center">
                    <div className="flex gap-2">
                        {['FINANCIAL', 'WEIGHT', 'COMBINED'].map(type => (
                            <button 
                                key={type}
                                onClick={() => setViewType(type)}
                                className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${viewType === type ? 'bg-primary text-white shadow-md' : 'bg-white text-slate-400 hover:bg-slate-100'}`}
                            >
                                {type}
                            </button>
                        ))}
                    </div>

                    <div className="flex gap-2">
                        <button onClick={handleExport} className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 shadow-sm transition-all" title="Export Excel"><FiDownload /></button>
                        <button onClick={handlePrint} className="p-2 bg-slate-800 rounded-xl text-white hover:bg-slate-900 shadow-sm transition-all" title="Print Report"><FiPrinter /></button>
                    </div>
                </div>
            </div>

            {/* Report Content */}
            <div className="bg-white">
                <div className="text-center mb-8 border-b-2 border-slate-900 pb-6">
                    <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">{company?.companyName || 'Jewellery ERP Store'}</h1>
                    <p className="text-sm text-slate-500 font-bold uppercase tracking-widest mt-1">{company?.address}, {company?.city}</p>
                    <div className="mt-6 border-t border-slate-300 pt-3 inline-block px-12">
                        <h2 className="text-xl font-bold text-slate-800 underline decoration-4 underline-offset-8 decoration-primary/30 uppercase tracking-tighter">
                            General Day Book
                        </h2>
                    </div>
                    <p className="text-xs text-slate-400 mt-2 font-bold uppercase">Period: {startDate} to {endDate}</p>
                </div>

                {loading ? (
                    <div className="py-20 text-center">
                        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="text-slate-500 font-bold uppercase tracking-widest animate-pulse">Fetching transactions...</p>
                    </div>
                ) : dayBookData.length === 0 ? (
                    <div className="py-20 text-center bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                        <FiCalendar className="text-6xl text-slate-200 mx-auto mb-4" />
                        <p className="text-slate-400 font-bold uppercase tracking-widest">No transactions recorded for this period</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr className="bg-slate-100 border-y border-slate-300">
                                    <th className="px-3 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 w-24">Date</th>
                                    <th className="px-3 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 w-32">Voucher No</th>
                                    <th className="px-3 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 w-24">Type</th>
                                    <th className="px-3 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200">Particulars</th>
                                    <th className="px-3 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200">Ledger</th>
                                    {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                        <>
                                            <th className="px-3 py-3 text-right text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 w-28">Debit</th>
                                            <th className="px-3 py-3 text-right text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 w-28">Credit</th>
                                        </>
                                    )}
                                    {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                        <>
                                            <th className="px-3 py-3 text-right text-[10px] font-black text-amber-700 uppercase tracking-widest border-r border-slate-200 w-24">Wt In</th>
                                            <th className="px-3 py-3 text-right text-[10px] font-black text-amber-700 uppercase tracking-widest border-r border-slate-200 w-24">Wt Out</th>
                                        </>
                                    )}
                                    <th className="px-3 py-3 text-right text-[10px] font-black text-slate-900 uppercase tracking-widest w-32">Balance</th>
                                </tr>
                            </thead>
                            <tbody>
                                {/* Opening Balance Row */}
                                <tr className="bg-slate-50/50 border-b border-slate-200 italic font-medium">
                                    <td className="px-3 py-2 text-slate-400 text-xs">{startDate}</td>
                                    <td className="px-3 py-2 text-slate-300 text-xs">-</td>
                                    <td className="px-3 py-2 text-slate-300 text-xs">-</td>
                                    <td className="px-3 py-2 text-primary text-[10px] font-black uppercase tracking-widest">Opening Balance B/F</td>
                                    <td className="px-3 py-2 text-slate-300 text-xs">-</td>
                                    {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                        <>
                                            <td className="px-3 py-2 text-right text-slate-300">-</td>
                                            <td className="px-3 py-2 text-right text-slate-300">-</td>
                                        </>
                                    )}
                                    {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                        <>
                                            <td className="px-3 py-2 text-right text-slate-300">-</td>
                                            <td className="px-3 py-2 text-right text-slate-300">-</td>
                                        </>
                                    )}
                                    <td className="px-3 py-2 text-right">
                                        <div className="flex flex-col items-end">
                                            {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                                <span className="font-black text-slate-900 tabular-nums">
                                                    ₹{openingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </span>
                                            )}
                                            {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                                <span className="text-[10px] font-black text-amber-700">
                                                    {openingWeight.toFixed(3)} G
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                </tr>

                                {dayBookData.map((row) => (
                                    <React.Fragment key={row.id}>
                                        <tr className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors group">
                                            <td className="px-3 py-3 text-slate-600 text-xs">{new Date(row.date).toLocaleDateString()}</td>
                                            <td className="px-3 py-3 font-bold text-slate-800 text-xs tabular-nums">{row.voucherNumber}</td>
                                            <td className="px-3 py-3">
                                                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                                    ['SALES', 'RECEIPT'].includes(row.voucherType) ? 'bg-green-100 text-green-700' :
                                                    ['PURCHASE', 'PAYMENT'].includes(row.voucherType) ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
                                                }`}>
                                                    {row.voucherType}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="flex items-center gap-2">
                                                    <button onClick={() => toggleRow(row.id)} className="p-1 hover:bg-slate-200 rounded text-slate-400 group-hover:text-primary transition-all">
                                                        {expandedRows.has(row.id) ? <FiChevronDown /> : <FiChevronRight />}
                                                    </button>
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-black text-slate-800 uppercase tracking-tight">{row.particulars}</span>
                                                        {row.narration && <span className="text-[9px] text-slate-400 italic line-clamp-1">{row.narration}</span>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 text-xs text-slate-500 font-medium capitalize">{row.otherLedger || '-'}</td>
                                            
                                            {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                                <>
                                                    <td className="px-3 py-3 text-right tabular-nums font-bold text-primary text-xs">{row.debit > 0 ? row.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}</td>
                                                    <td className="px-3 py-3 text-right tabular-nums font-bold text-red-500 text-xs">{row.credit > 0 ? row.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}</td>
                                                </>
                                            )}

                                            {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                                <>
                                                    <td className="px-3 py-3 text-right tabular-nums font-black text-amber-700 text-[11px]">{row.weightIn > 0 ? row.weightIn.toFixed(3) : '-'}</td>
                                                    <td className="px-3 py-3 text-right tabular-nums font-black text-amber-700 text-[11px]">{row.weightOut > 0 ? row.weightOut.toFixed(3) : '-'}</td>
                                                </>
                                            )}

                                            <td className="px-3 py-3 text-right bg-slate-50/30">
                                                <div className="flex flex-col items-end">
                                                    {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                                        <span className={`font-black tracking-tight tabular-nums ${row.balance >= 0 ? 'text-primary' : 'text-red-600'}`}>
                                                            ₹{Math.abs(row.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                            <span className="text-[9px] ml-1 opacity-50">{row.balance >= 0 ? 'Dr' : 'Cr'}</span>
                                                        </span>
                                                    )}
                                                    {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                                        <span className="text-[10px] font-black text-amber-800 tracking-tighter">
                                                            {row.weightBalance.toFixed(3)} G
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>

                                        {expandedRows.has(row.id) && (
                                            <tr className="bg-slate-50/50">
                                                <td colSpan="4"></td>
                                                <td colSpan={viewType === 'COMBINED' ? 6 : 4} className="p-0 border-l border-slate-200">
                                                    <div className="px-4 py-3">
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 border-b border-slate-100 pb-1 flex items-center gap-2">
                                                            <FiGrid size={10} /> Voucher Breakup
                                                        </p>
                                                        <div className="space-y-1">
                                                            {row.details.map((entry, eIdx) => (
                                                                <div key={eIdx} className="flex justify-between items-center text-[10px] group/item">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className={`w-1 h-1 rounded-full ${entry.type === 'DEBIT' ? 'bg-primary' : 'bg-red-400'}`}></span>
                                                                        <span className="font-bold text-slate-600 group-hover/item:text-slate-900 transition-colors uppercase">{entry.ledgerName}</span>
                                                                    </div>
                                                                    <div className="flex items-center gap-4">
                                                                        {entry.pureWeight > 0 && <span className="font-black text-amber-700 tabular-nums italic">{entry.pureWeight.toFixed(3)} G</span>}
                                                                        <span className={`font-black tabular-nums transition-transform group-hover/item:scale-105 ${entry.type === 'DEBIT' ? 'text-primary' : 'text-red-500'}`}>
                                                                            ₹{entry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                            <span className="text-[8px] ml-0.5 opacity-50">{entry.type === 'DEBIT' ? 'Dr' : 'Cr'}</span>
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="bg-slate-900 text-white rounded-b-2xl">
                                    <td colSpan="5" className="px-4 py-4 text-sm font-black uppercase tracking-widest">Grand Summary Totals</td>
                                    {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                        <>
                                            <td className="px-3 py-4 text-right tabular-nums font-black text-green-400">₹{summary.totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="px-3 py-4 text-right tabular-nums font-black text-red-400">₹{summary.totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </>
                                    )}
                                    {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                        <>
                                            <td className="px-3 py-4 text-right tabular-nums font-black text-amber-500">{summary.totalWeightIn.toFixed(3)} G</td>
                                            <td className="px-3 py-4 text-right tabular-nums font-black text-amber-500">{summary.totalWeightOut.toFixed(3)} G</td>
                                        </>
                                    )}
                                    <td className="px-4 py-4 text-right border-l border-white/10">
                                        <div className="flex flex-col items-end">
                                            {(viewType === 'FINANCIAL' || viewType === 'COMBINED') && (
                                                <span className="text-lg font-black tracking-tight tabular-nums">
                                                    ₹{Math.abs(dayBookData[dayBookData.length - 1].balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    <span className="text-[10px] ml-1 opacity-50 font-bold">{dayBookData[dayBookData.length - 1].balance >= 0 ? 'Dr' : 'Cr'}</span>
                                                </span>
                                            )}
                                            {(viewType === 'WEIGHT' || viewType === 'COMBINED') && (
                                                <span className="text-xs font-black text-amber-400 tracking-tighter">
                                                    {dayBookData[dayBookData.length - 1].weightBalance.toFixed(3)} G
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

const FiGrid = ({ size = 24 }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7"></rect>
        <rect x="14" y="3" width="7" height="7"></rect>
        <rect x="14" y="14" width="7" height="7"></rect>
        <rect x="3" y="14" width="7" height="7"></rect>
    </svg>
);
