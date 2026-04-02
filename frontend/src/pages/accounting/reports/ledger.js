import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiDownload, FiPrinter, FiFilter, FiSearch } from 'react-icons/fi';

export default function LedgerReport() {
    const { theme } = useTheme();
    const router = useRouter();
    const [transactions, setTransactions] = useState([]);
    const [ledgerInfo, setLedgerInfo] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(false);

    // Ledger Selection
    const [ledgers, setLedgers] = useState([]);
    const [selectedLedgerId, setSelectedLedgerId] = useState('');

    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [viewType, setViewType] = useState('FINANCIAL'); // 'FINANCIAL' or 'WEIGHT'

    // Date Filtering (Default to current month)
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
        fetchLedgers();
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

    const fetchLedgers = async () => {
        try {
            const res = await api.get('/accounting/ledgers');
            setLedgers(res.data);
            return res.data; // Return for immediately using in auto-fetch
        } catch (err) {
            console.error(err);
            toast.error("Failed to load ledgers");
            return [];
        }
    };

    // Auto-fetch if ledgerId is in query
    useEffect(() => {
        if (router.isReady && router.query.ledgerId) {
            const { ledgerId, startDate: qStart, endDate: qEnd, type } = router.query;

            setSelectedLedgerId(ledgerId);
            if (qStart) setStartDate(qStart);
            if (qEnd) setEndDate(qEnd);
            if (type) setViewType(type);

            // Fetch report data directly using query values to avoid waiting for state update
            const autoFetch = async () => {
                if (!user) return;
                setLoading(true);
                try {
                    const res = await api.get('/accounting/reports/ledger-statement', {
                        params: {
                            ledgerId: ledgerId,
                            startDate: qStart || startDate,
                            endDate: qEnd || endDate
                        }
                    });

                    setLedgerInfo(res.data.ledger);
                    setTransactions(res.data.statement);
                } catch (err) {
                    console.error(err);
                    toast.error('Failed to load Ledger Report');
                } finally {
                    setLoading(false);
                }
            };
            autoFetch();
        }
    }, [router.isReady, router.query, user]);

    const fetchReport = async () => {
        if (!user) return;
        if (!selectedLedgerId) {
            toast.error("Please select a ledger");
            return;
        }

        setLoading(true);
        try {
            const res = await api.get('/accounting/reports/ledger-statement', {
                params: {
                    ledgerId: selectedLedgerId,
                    branchId: selectedBranch,
                    startDate,
                    endDate
                }
            });

            setLedgerInfo(res.data.ledger);
            setTransactions(res.data.statement);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load Ledger Report');
        } finally {
            setLoading(false);
        }
    };

    const handleExport = () => {
        if (!transactions.length) {
            toast.error("No data to export");
            return;
        }

        const headers = viewType === 'FINANCIAL' 
            ? ['Date', 'Voucher No', 'Particulars', 'Debit', 'Credit', 'Balance']
            : ['Date', 'Voucher No', 'Particulars', 'Gross Weight', 'Stone Weight', 'Net Weight', 'Pure Weight', 'Balance Weight'];

        const csvContent = [
            headers,
            // Opening Balance Row
            viewType === 'FINANCIAL' ? [
                startDate,
                '-',
                'By Balance b/d (Opening)',
                '-',
                '-',
                `${ledgerInfo?.openingBalance} ${ledgerInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr'}`
            ] : [
                startDate,
                '-',
                'By Balance b/d (Opening Weights)',
                '-',
                '-',
                '-',
                ledgerInfo?.openingPureWeight || 0,
                `${ledgerInfo?.openingPureWeight || 0} g`
            ],
            // Transactions
            ...transactions.map(tx => viewType === 'FINANCIAL' ? [
                new Date(tx.date).toLocaleDateString(),
                tx.voucherNumber,
                `"${tx.particulars} - ${tx.narration || ''}"`,
                tx.debit || 0,
                tx.credit || 0,
                `${Math.abs(tx.balance)} ${tx.balance >= 0 ? 'Dr' : 'Cr'}`
            ] : [
                new Date(tx.date).toLocaleDateString(),
                tx.voucherNumber,
                `"${tx.particulars} - ${tx.narration || ''}"`,
                tx.grossWeight || 0,
                tx.stoneWeight || 0,
                tx.netWeight || 0,
                tx.pureWeight || 0,
                `${tx.pureWeightBalance || 0} g`
            ]),
            // Closing Balance Row
            viewType === 'FINANCIAL' ? [
                endDate,
                '-',
                'Total Closing Balance',
                '-',
                '-',
                `${transactions.length > 0 ? Math.abs(transactions[transactions.length - 1].balance) : ledgerInfo?.openingBalance} ${transactions.length > 0 ? (transactions[transactions.length - 1].balance >= 0 ? 'Dr' : 'Cr') : (ledgerInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr')}`
            ] : [
                endDate,
                '-',
                'Total Closing Weights',
                '-',
                '-',
                '-',
                '-',
                `${transactions.length > 0 ? transactions[transactions.length - 1].pureWeightBalance : (ledgerInfo?.openingPureWeight || 0)} g`
            ]
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Ledger_${viewType}_${ledgerInfo?.name || 'Report'}_${startDate}_to_${endDate}.csv`;
        a.click();
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <div id="printable-report" className="p-8 w-full print:p-0 print:max-w-none bg-white min-h-screen">
            <Head>
                <title>Ledger Report | {company?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <style jsx global>{`
                @media print {
                    @page { size: A4; margin: 10mm; }
                    body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                    
                    /* Hide everything by default */
                    body * {
                        visibility: hidden;
                    }

                    /* Show only the report container and its children */
                    #printable-report, #printable-report * {
                        visibility: visible;
                    }

                    /* Position the report at the very top */
                    #printable-report {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        margin: 0;
                        padding: 0;
                    }

                    /* Hide specific elements marked as hidden in print */
                    .print\\:hidden { 
                        display: none !important; 
                        visibility: hidden !important;
                    }
                }
            `}</style>

            {/* Controls (Hidden in Print) */}
            <div className="mb-6 flex flex-wrap justify-between items-end gap-4 print:hidden bg-slate-50 p-4 rounded-lg border border-slate-200 shadow-sm">
                <div className="flex flex-wrap gap-4 items-end">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-tight">Branch</label>
                        <select
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm w-48 focus:ring-2 focus:ring-primary focus:outline-none disabled:opacity-50 font-medium"
                            value={selectedBranch}
                            onChange={(e) => setSelectedBranch(e.target.value)}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                        >
                            {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <option value="">All Branches</option>}
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-tight">Select Ledger</label>
                        <select
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm w-64 focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                            value={selectedLedgerId}
                            onChange={(e) => setSelectedLedgerId(e.target.value)}
                        >
                            <option value="">-- Choose Ledger --</option>
                            {ledgers.map(l => (
                                <option key={l.id} value={l.id}>{l.name} ({l.group?.name})</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-tight">Report View</label>
                        <div className="flex bg-slate-200 p-1 rounded">
                            <button 
                                onClick={() => setViewType('FINANCIAL')}
                                className={`px-3 py-1 text-xs font-bold rounded transition-all ${viewType === 'FINANCIAL' ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}
                            >
                                Financial
                            </button>
                            <button 
                                onClick={() => setViewType('WEIGHT')}
                                className={`px-3 py-1 text-xs font-bold rounded transition-all ${viewType === 'WEIGHT' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}
                            >
                                Weight
                            </button>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-tight">From Date</label>
                        <input
                            type="date"
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm font-medium"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-tight">To Date</label>
                        <input
                            type="date"
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm font-medium"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={fetchReport}
                        className="bg-primary text-white px-5 py-1.5 rounded text-sm font-bold hover:brightness-110 flex items-center gap-2 shadow-sm transition-all active:scale-95"
                    >
                        <FiFilter /> Generate
                    </button>
                    {transactions.length > 0 && (
                        <button
                            onClick={handleExport}
                            className="border border-slate-300 text-slate-700 bg-white px-4 py-1.5 rounded text-sm font-bold hover:bg-slate-50 flex items-center gap-2 shadow-sm transition-all"
                        >
                            <FiDownload /> Excel
                        </button>
                    )}
                </div>
                <div>
                    <button
                        onClick={handlePrint}
                        className="bg-slate-800 text-white px-4 py-1.5 rounded text-sm font-bold hover:bg-slate-900 flex items-center gap-2 shadow-md transition-all active:scale-95"
                    >
                        <FiPrinter /> Print
                    </button>
                </div>
            </div>

            {loading && !ledgerInfo ? (
                <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-4">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-semibold text-slate-500">Loading Report...</p>
                </div>
            ) : !ledgerInfo ? (
                <div className="p-20 text-center text-slate-400 bg-slate-50 rounded-xl border-4 border-dotted border-slate-200">
                    <div className="mb-4 flex justify-center">
                        <FiSearch className="text-5xl text-slate-300" />
                    </div>
                    <p className="text-lg font-medium text-slate-500">Select a ledger and date range to generate report</p>
                    <p className="text-sm mt-1">Weight reports are available for metal and worker accounts.</p>
                </div>
            ) : (
                <div className="bg-white">
                    {/* Report Header */}
                    <div className="text-center border-b-[3px] border-slate-900 pb-6 mb-8 relative">
                        <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tighter leading-none">{company?.companyName || 'Company Name'}</h1>
                        <p className="text-sm font-bold text-slate-500 mt-2 uppercase tracking-widest">{company?.address}, {company?.city} - {company?.pincode}</p>
                        <div className="mt-6 inline-block px-12 py-2 bg-slate-900 text-white rounded-full">
                            <h2 className="text-lg font-black uppercase tracking-widest">
                                {ledgerInfo.name} {viewType === 'WEIGHT' ? 'Weight' : ''} Statement
                            </h2>
                        </div>
                        <p className="text-xs text-slate-400 font-black mt-3 uppercase tracking-[0.2em]">Period: {startDate} to {endDate}</p>
                    </div>

                    {/* Report Content */}
                    <div className="overflow-x-auto print:overflow-visible">
                        <table className="w-full border-collapse border-b border-slate-300 text-[13px]">
                            <thead>
                                <tr className="bg-slate-900 text-white uppercase tracking-wider text-[11px] font-black">
                                    <th className="border border-slate-800 px-3 py-3 text-left w-[10%]">Date</th>
                                    <th className="border border-slate-800 px-3 py-3 text-left w-[15%]">Voucher No</th>
                                    <th className="border border-slate-800 px-3 py-3 text-left w-[30%]">Particulars</th>
                                    {viewType === 'FINANCIAL' ? (
                                        <>
                                            <th className="border border-slate-800 px-3 py-3 text-right w-[15%]">Debit (In)</th>
                                            <th className="border border-slate-800 px-3 py-3 text-right w-[15%]">Credit (Out)</th>
                                            <th className="border border-slate-800 px-3 py-3 text-right w-[15%]">Balance</th>
                                        </>
                                    ) : (
                                        <>
                                            <th className="border border-slate-800 px-2 py-3 text-right">Gross</th>
                                            <th className="border border-slate-800 px-2 py-3 text-right">Stone</th>
                                            <th className="border border-slate-800 px-2 py-3 text-right">Net</th>
                                            <th className="border border-slate-800 px-2 py-3 text-right">Pure</th>
                                            <th className="border border-slate-800 px-4 py-3 text-right font-black bg-slate-800">Pure Balance</th>
                                        </>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {/* Opening Balance Row */}
                                <tr className="bg-slate-800 text-white font-bold h-10">
                                    <td className="border border-slate-700 px-3 py-2 opacity-70">{startDate}</td>
                                    <td className="border border-slate-700 px-3 py-2 text-center">-</td>
                                    <td className="border border-slate-700 px-3 py-2 uppercase tracking-widest text-[11px]">Opening Balance b/d</td>
                                    {viewType === 'FINANCIAL' ? (
                                        <>
                                            <td className="border border-slate-700 px-3 py-2 text-right opacity-40">-</td>
                                            <td className="border border-slate-700 px-3 py-2 text-right opacity-40">-</td>
                                            <td className="border border-slate-700 px-3 py-2 text-right font-black text-amber-400">
                                                ₹{ledgerInfo?.openingBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                <span className="text-[10px] ml-1 opacity-70">{ledgerInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr'}</span>
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td className="border border-slate-700 px-2 py-2 text-right opacity-40">-</td>
                                            <td className="border border-slate-700 px-2 py-2 text-right opacity-40">-</td>
                                            <td className="border border-slate-700 px-2 py-2 text-right opacity-40">-</td>
                                            <td className="border border-slate-700 px-2 py-2 text-right opacity-40">-</td>
                                            <td className="border border-slate-700 px-4 py-2 text-right font-black text-amber-400 bg-slate-700">
                                                {ledgerInfo?.openingPureWeight?.toFixed(3)} g
                                            </td>
                                        </>
                                    )}
                                </tr>

                                {/* Transactions */}
                                {transactions.map((tx, idx) => (
                                    <tr key={idx} className={`hover:bg-slate-50 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                                        <td className="border border-slate-200 px-3 py-3 text-slate-500 font-medium">
                                            {new Date(tx.date).toLocaleDateString()}
                                        </td>
                                        <td className="border border-slate-200 px-3 py-3 text-slate-700 font-bold text-xs">
                                            {tx.voucherNumber}
                                            <span className="block text-[10px] text-slate-400 font-black uppercase tracking-tighter">{tx.voucherType}</span>
                                        </td>
                                        <td className="border border-slate-200 px-3 py-3">
                                            <div className="text-slate-900 font-black uppercase tracking-tight">{tx.particulars}</div>
                                            {tx.narration && (
                                                <div className="text-[11px] text-slate-500 font-medium italic mt-1 leading-tight">{tx.narration}</div>
                                            )}
                                            {viewType === 'WEIGHT' && tx.touch > 0 && (
                                                <div className="mt-1 flex gap-2">
                                                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[9px] font-black uppercase">Touch: {tx.touch}%</span>
                                                </div>
                                            )}
                                        </td>
                                        {viewType === 'FINANCIAL' ? (
                                            <>
                                                <td className="border border-slate-200 px-3 py-3 text-right font-bold text-primary">
                                                    {tx.debit > 0 ? `₹${tx.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                                </td>
                                                <td className="border border-slate-200 px-3 py-3 text-right font-bold text-red-600">
                                                    {tx.credit > 0 ? `₹${tx.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                                </td>
                                                <td className="border border-slate-200 px-3 py-3 text-right font-black text-slate-900 bg-slate-50/80">
                                                    ₹{Math.abs(tx.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    <span className="text-[10px] ml-1 text-slate-400 font-black tracking-tighter uppercase">{tx.balance >= 0 ? 'Dr' : 'Cr'}</span>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className="border border-slate-200 px-2 py-3 text-right font-medium text-slate-600">
                                                    {tx.grossWeight > 0 ? tx.grossWeight.toFixed(3) : '—'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-3 text-right font-medium text-slate-400">
                                                    {tx.stoneWeight > 0 ? tx.stoneWeight.toFixed(3) : '—'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-3 text-right font-bold text-slate-800">
                                                    {tx.netWeight > 0 ? tx.netWeight.toFixed(3) : '—'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-3 text-right font-black text-amber-700">
                                                    {tx.pureWeight > 0 ? tx.pureWeight.toFixed(3) : '—'}
                                                    <span className="text-[9px] ml-1 opacity-50">{tx.weightSide === 'DEBIT' ? '(In)' : '(Out)'}</span>
                                                </td>
                                                <td className="border border-slate-200 px-4 py-3 text-right font-black text-slate-900 bg-amber-50/50">
                                                    {tx.pureWeightBalance.toFixed(3)} g
                                                </td>
                                            </>
                                        )}
                                    </tr>
                                ))}

                                {/* Empty Row if no transactions */}
                                {transactions.length === 0 && (
                                    <tr>
                                        <td colSpan={viewType === 'FINANCIAL' ? 6 : 8} className="border border-slate-200 px-3 py-16 text-center text-slate-400 italic font-medium">
                                            No transactions found for the selected period.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                {/* Final Totals Row */}
                                <tr className="bg-slate-900 text-white font-black h-14 border-t-4 border-slate-950">
                                    <td className="border border-slate-800 px-3 py-3 uppercase tracking-tighter" colSpan="3">
                                        Statement Summary
                                    </td>
                                    {viewType === 'FINANCIAL' ? (
                                        <>
                                            <td className="border border-slate-800 px-3 py-3 text-right opacity-40">-</td>
                                            <td className="border border-slate-800 px-3 py-3 text-right opacity-40">-</td>
                                            <td className="border border-slate-800 px-3 py-3 text-right text-lg text-amber-400 underline decoration-double underline-offset-4 decoration-amber-600/50">
                                                ₹{transactions.length > 0
                                                    ? Math.abs(transactions[transactions.length - 1].balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })
                                                    : ledgerInfo?.openingBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2 })
                                                }
                                                <span className="text-xs ml-1 opacity-60">
                                                    {transactions.length > 0
                                                        ? (transactions[transactions.length - 1].balance >= 0 ? 'Dr' : 'Cr')
                                                        : (ledgerInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr')
                                                    }
                                                </span>
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td className="border border-slate-800 px-2 py-3 text-right opacity-40 text-xs">Gross Bal: {(transactions[transactions.length-1]?.grossWeightBalance || 0).toFixed(3)}</td>
                                            <td className="border border-slate-800 px-2 py-3 text-right opacity-40">-</td>
                                            <td className="border border-slate-800 px-2 py-3 text-right opacity-40 text-xs">Net Bal: {(transactions[transactions.length-1]?.netWeightBalance || 0).toFixed(3)}</td>
                                            <td className="border border-slate-800 px-2 py-3 text-right uppercase text-[9px] tracking-widest text-amber-500/80">Net Closing Pure</td>
                                            <td className="border border-slate-800 px-4 py-3 text-right text-xl text-amber-400 bg-slate-950 shadow-inner">
                                                {transactions.length > 0
                                                    ? transactions[transactions.length - 1].pureWeightBalance.toFixed(3)
                                                    : (ledgerInfo?.openingPureWeight || 0).toFixed(3)
                                                } g
                                            </td>
                                        </>
                                    )}
                                </tr>
                            </tfoot>
                        </table>

                        <div className="mt-16 grid grid-cols-2 gap-20 print:mt-24">
                            <div className="text-center">
                                <div className="border-t-2 border-slate-900 w-full pt-4 mx-auto max-w-[200px]">
                                    <p className="text-xs font-black text-slate-800 uppercase tracking-widest">Accountant</p>
                                </div>
                            </div>
                            <div className="text-center">
                                <div className="border-t-2 border-slate-900 w-full pt-4 mx-auto max-w-[200px]">
                                    <p className="text-xs font-black text-slate-800 uppercase tracking-widest">Manager Approval</p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-12 text-[10px] text-slate-400 font-bold border-t border-slate-100 pt-4 flex justify-between">
                            <span>* System Generated Ledger Statement</span>
                            <span>Printed on: {new Date().toLocaleString()}</span>
                            <span>Document ID: GL-{selectedLedgerId}-{Date.now().toString().slice(-6)}</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
