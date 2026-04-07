import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiDownload, FiPrinter, FiFilter, FiSearch, FiChevronRight, FiChevronDown } from 'react-icons/fi';

export default function LedgerReport() {
    const { theme } = useTheme();
    const router = useRouter();
    const [transactions, setTransactions] = useState([]);
    const [ledgerInfo, setLedgerInfo] = useState(null);
    const [company, setCompany] = useState(null);
    const [loading, setLoading] = useState(false);
    const [allLedgersReport, setAllLedgersReport] = useState(null);

    // Ledger Selection
    const [ledgers, setLedgers] = useState([]);
    const [selectedLedgerId, setSelectedLedgerId] = useState('');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [viewType, setViewType] = useState('FINANCIAL'); // 'FINANCIAL', 'WEIGHT' or 'CONSOLIDATED'

    // Date Filtering (Default to current month)
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const LedgerTable = ({ lInfo, tList, cBal, cPure, isAllLedgers = false }) => {
        const [expandedRows, setExpandedRows] = useState(new Set());

        const toggleRow = (idx) => {
            const next = new Set(expandedRows);
            if (next.has(idx)) next.delete(idx);
            else next.add(idx);
            setExpandedRows(next);
        };

        return (
        <table className="w-full border-collapse border border-slate-300 text-sm mb-8">
            <thead>
                {viewType === 'CONSOLIDATED' && (
                    <tr className="bg-slate-200 text-slate-800 text-[10px] font-black uppercase tracking-widest border-b border-slate-300">
                        <th colSpan="3" className="border border-slate-300 px-3 py-1 text-center bg-slate-100">Transaction Details</th>
                        {isAllLedgers && <th className="border border-slate-300 px-3 py-1 text-center bg-slate-100">Reference</th>}
                        <th colSpan="3" className="border border-slate-300 px-3 py-1 text-center bg-blue-50/50">Financial Section (INR)</th>
                        <th colSpan="4" className="border border-slate-300 px-3 py-1 text-center bg-amber-50/50">Weight Section (Gold)</th>
                    </tr>
                )}
                <tr className="bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-widest">
                    <th className="border border-slate-300 px-3 py-2 text-left w-[8%]">Date</th>
                    <th className="border border-slate-300 px-3 py-2 text-left w-[12%]">Voucher #</th>
                    <th className="border border-slate-300 px-3 py-2 text-left w-[25%]">Particulars</th>
                    {isAllLedgers && <th className="border border-slate-300 px-3 py-2 text-left w-[15%] bg-slate-200/50">Ledger Name</th>}
                    {(viewType === 'FINANCIAL' || viewType === 'CONSOLIDATED') && (
                        <>
                            <th className="border border-slate-300 px-3 py-2 text-right">Debit</th>
                            <th className="border border-slate-300 px-3 py-2 text-right">Credit</th>
                            <th className="border border-slate-300 px-3 py-2 text-right font-black">Balance</th>
                        </>
                    )}
                    {(viewType === 'WEIGHT' || viewType === 'CONSOLIDATED') && (
                        <>
                            <th className="border border-slate-300 px-2 py-2 text-right">Gross</th>
                            {viewType === 'WEIGHT' && <th className="border border-slate-300 px-2 py-2 text-right">Stone</th>}
                            <th className="border border-slate-300 px-2 py-2 text-right">Net</th>
                            <th className="border border-slate-300 px-2 py-2 text-right">Pure</th>
                            <th className="border border-slate-300 px-3 py-2 text-right font-black">Weight Bal</th>
                        </>
                    )}
                </tr>
            </thead>
            <tbody>
                {/* Unified Opening rows are handled as pseudo-transactions in tList for isAllLedgers mode */}
                {!isAllLedgers && (
                    <tr className="bg-slate-50 font-bold text-slate-800 text-xs text-uppercase tracking-tighter">
                        <td className="border border-slate-300 px-3 py-2">{startDate}</td>
                        <td className="border border-slate-300 px-3 py-2 text-center text-slate-300">-</td>
                        <td className="border border-slate-300 px-3 py-2 italic uppercase text-[10px] tracking-tight">By Balance b/d (Opening)</td>
                        {(viewType === 'FINANCIAL' || viewType === 'CONSOLIDATED') && (
                            <>
                                <td className="border border-slate-300 px-3 py-2 text-right text-slate-300">-</td>
                                <td className="border border-slate-300 px-3 py-2 text-right text-slate-300">-</td>
                                <td className="border border-slate-300 px-3 py-2 text-right font-black text-slate-900">
                                    ₹{lInfo?.openingBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    <span className="text-[10px] ml-1 text-slate-400 font-bold">{lInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr'}</span>
                                </td>
                            </>
                        )}
                        {(viewType === 'WEIGHT' || viewType === 'CONSOLIDATED') && (
                            <>
                                <td className="border border-slate-300 px-3 py-2 text-right text-slate-300">-</td>
                                {viewType === 'WEIGHT' && <td className="border border-slate-300 px-3 py-2 text-right text-slate-300">-</td>}
                                <td className="border border-slate-300 px-3 py-2 text-right text-slate-300">-</td>
                                <td className="border border-slate-300 px-3 py-2 text-right text-slate-300">-</td>
                                <td className="border border-slate-300 px-3 py-2 text-right font-black text-amber-700">
                                    {lInfo?.openingPureWeight?.toFixed(3)} g
                                </td>
                            </>
                        )}
                    </tr>
                )}
                {tList.map((tx, idx) => (
                    <React.Fragment key={idx}>
                        <tr className={tx.isOpening ? "bg-slate-50 font-bold text-slate-800 text-xs italic" : "hover:bg-slate-50 transition-colors duration-150"}>
                            <td className="border border-slate-300 px-3 py-2 text-slate-600 font-medium">
                                {tx.isOpening ? (isAllLedgers ? new Date(startDate).toLocaleDateString() : startDate) : new Date(tx.date).toLocaleDateString()}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-slate-600 text-xs text-center font-bold">
                                {tx.isOpening ? '-' : tx.voucherNumber}
                                {!tx.isOpening && <span className="block text-[10px] text-slate-400 capitalize font-normal">{tx.voucherType?.toLowerCase()}</span>}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-slate-800 font-medium">
                                <div className="flex items-start gap-2">
                                    {!tx.isOpening && tx.details && tx.details.length > 0 && (
                                        <button 
                                            onClick={() => toggleRow(idx)}
                                            className="mt-0.5 p-0.5 hover:bg-slate-200 rounded transition-colors"
                                        >
                                            {expandedRows.has(idx) ? <FiChevronDown /> : <FiChevronRight />}
                                        </button>
                                    )}
                                    <div className="flex-1">
                                        <div className={`whitespace-pre-wrap ${tx.particulars === 'Multiple Accounts' ? 'text-blue-700 cursor-pointer font-bold' : ''}`}
                                            onClick={() => (!tx.isOpening && tx.details && tx.details.length > 0) && toggleRow(idx)}
                                        >
                                            {tx.particulars}
                                        </div>
                                        {tx.narration && <div className="text-[11px] text-slate-500 font-normal italic mt-0.5">{tx.narration}</div>}
                                    </div>
                                </div>
                            </td>
                            {isAllLedgers && (
                                <td className="border border-slate-300 px-3 py-2 text-[10px] font-black uppercase text-slate-500 bg-slate-50">
                                    {tx.ledgerName}
                                </td>
                            )}
                            {(viewType === 'FINANCIAL' || viewType === 'CONSOLIDATED') && (
                                <>
                                    <td className="border border-slate-300 px-3 py-2 text-right text-primary font-bold">
                                        {tx.isOpening ? '-' : (tx.debit > 0 ? tx.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-')}
                                    </td>
                                    <td className="border border-slate-300 px-3 py-2 text-right text-red-600 font-bold">
                                        {tx.isOpening ? '-' : (tx.credit > 0 ? tx.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-')}
                                    </td>
                                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-900 bg-slate-50/10 font-bold">
                                        {Math.abs(tx.isOpening ? tx.openingBalance : tx.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        <span className="text-[10px] ml-1 text-slate-400 font-bold tracking-tighter">{(tx.isOpening ? tx.balanceType : (tx.balance >= 0 ? 'Dr' : 'Cr')) === 'DEBIT' || (tx.isOpening ? tx.balanceType === 'DEBIT' : tx.balance >= 0) ? 'Dr' : 'Cr'}</span>
                                    </td>
                                </>
                            )}
                            {(viewType === 'WEIGHT' || viewType === 'CONSOLIDATED') && (
                                <>
                                    <td className="border border-slate-300 px-2 py-2 text-right text-slate-600">
                                        {tx.isOpening ? '-' : (tx.grossWeight > 0 ? tx.grossWeight.toFixed(3) : '-')}
                                    </td>
                                    {viewType === 'WEIGHT' && (
                                        <td className="border border-slate-300 px-2 py-2 text-right text-slate-400">
                                            {tx.isOpening ? '-' : (tx.stoneWeight > 0 ? tx.stoneWeight.toFixed(3) : '-')}
                                        </td>
                                    )}
                                    <td className="border border-slate-300 px-2 py-2 text-right text-slate-600 font-medium">
                                        {tx.isOpening ? '-' : (tx.netWeight > 0 ? tx.netWeight.toFixed(3) : '-')}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-2 text-right text-amber-600 font-black">
                                        {tx.isOpening ? '-' : (tx.pureWeight > 0 ? tx.pureWeight.toFixed(3) : '-')}
                                    </td>
                                    <td className="border border-slate-300 px-4 py-2 text-right font-mono text-amber-900 bg-amber-50/10 font-black">
                                        {(tx.isOpening ? (tx.openingPureWeight || 0) : (tx.pureWeightBalance || 0)).toFixed(3)}
                                    </td>
                                </>
                            )}
                        </tr>
                        {/* Expanded details row */}
                        {!tx.isOpening && expandedRows.has(idx) && tx.details && (
                            <tr className="bg-slate-50/80">
                                <td className="border border-slate-200"></td>
                                <td className="border border-slate-200 px-3 py-1 font-bold text-slate-400 text-[10px] uppercase align-top">Voucher Breakup</td>
                                <td className="border border-slate-200 p-0" colSpan={isAllLedgers ? 2 : 1}>
                                    <table className="w-full text-xs">
                                        <tbody>
                                            {tx.details.map((detail, dIdx) => (
                                                <tr key={dIdx} className={dIdx === tx.details.length - 1 ? "" : "border-b border-slate-200"}>
                                                    <td className="px-3 py-1.5 text-slate-700 font-medium">{detail.ledgerName}</td>
                                                    <td className={`px-3 py-1.5 text-right font-bold w-[30%] ${detail.type === 'DEBIT' ? 'text-primary' : 'text-red-500'}`}>
                                                        ₹{detail.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        <span className="text-[9px] ml-1 opacity-60 font-bold">{detail.type === 'DEBIT' ? 'Dr' : 'Cr'}</span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </td>
                                <td className="border border-slate-200" colSpan={viewType === 'CONSOLIDATED' ? 8 : viewType === 'FINANCIAL' ? 3 : 5}></td>
                            </tr>
                        )}
                    </React.Fragment>
                ))}
                {tList.length === 0 && (
                    <tr>
                        <td colSpan={viewType === 'CONSOLIDATED' ? 10 : viewType === 'FINANCIAL' ? 6 : 8} className="border border-slate-200 px-3 py-16 text-center text-slate-400 italic">No transactions found for the selected period.</td>
                    </tr>
                )}
            </tbody>
            <tfoot>
                {!isAllLedgers && (
                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-800 text-slate-900">
                        <td className="border border-slate-300 px-3 py-3" colSpan="3">Ledger Closing Balance</td>
                        {(viewType === 'FINANCIAL' || viewType === 'CONSOLIDATED') && (
                            <>
                                <td className="border border-slate-300 px-3 py-3 text-right text-slate-300">-</td>
                                <td className="border border-slate-300 px-3 py-3 text-right text-slate-300">-</td>
                                <td className="border border-slate-300 px-3 py-3 text-right text-base font-black">
                                    ₹{Math.abs(cBal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    <span className="text-xs ml-1 text-slate-500 font-bold">{cBal >= 0 ? 'Dr' : 'Cr'}</span>
                                </td>
                            </>
                        )}
                        {(viewType === 'WEIGHT' || viewType === 'CONSOLIDATED') && (
                            <>
                                <td className="border border-slate-300 px-2 py-3 text-right text-slate-300 opacity-40">-</td>
                                {viewType === 'WEIGHT' && <td className="border border-slate-300 px-2 py-3 text-right text-slate-300 opacity-40">-</td>}
                                <td className="border border-slate-300 px-2 py-3 text-right text-slate-300 opacity-40">-</td>
                                <td className="border border-slate-300 px-2 py-3 text-right text-slate-300 opacity-40">-</td>
                                <td className="border border-slate-300 px-4 py-3 text-right text-base font-black text-amber-700">{cPure.toFixed(3)} g</td>
                            </>
                        )}
                    </tr>
                )}
            </tfoot>
        </table>
        );
    };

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
            const enhancedLedgers = [{ id: 'ALL', name: 'All Ledgers', group: { name: 'SYSTEM' } }, ...res.data];
            setLedgers(enhancedLedgers);
            return enhancedLedgers;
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
        setAllLedgersReport(null);
        setLedgerInfo(null);
        setTransactions([]);

        try {
            const res = await api.get('/accounting/reports/ledger-statement', {
                params: {
                    ledgerId: selectedLedgerId,
                    branchId: selectedBranch,
                    startDate,
                    endDate
                }
            });

            if (res.data.isAllLedgers) {
                setAllLedgersReport(res.data);
            } else {
                setLedgerInfo(res.data.ledger);
                setTransactions(res.data.statement);
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to load Ledger Report');
        } finally {
            setLoading(false);
        }
    };
    const handleExport = () => {
        const headers = viewType === 'FINANCIAL' 
            ? ['Date', 'Voucher No', 'Particulars', 'Debit', 'Credit', 'Balance']
            : viewType === 'WEIGHT' 
                ? ['Date', 'Voucher No', 'Particulars', 'Gross Weight', 'Stone Weight', 'Net Weight', 'Pure Weight', 'Balance Weight']
                : ['Date', 'Voucher No', 'Particulars', 'Debit', 'Credit', 'Financial Balance', 'Gross', 'Net', 'Pure', 'Weight Balance'];

        const downloadCSV = (content, filename) => {
            const blob = new Blob([content], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
        };

        if (allLedgersReport) {
            const unifiedHeaders = ['Date', 'Voucher No', 'Particulars', 'Ledger Name', ...headers.filter(h => h !== 'Date' && h !== 'Voucher No' && h !== 'Particulars')];
            let fullCsv = unifiedHeaders.join(',') + '\n';
            
            const unifiedData = [];
            allLedgersReport.reports.forEach(report => {
                // Add Opening
                const openingRow = {
                    date: startDate,
                    voucher: '-',
                    particulars: 'By Balance b/d (Opening)',
                    ledgerName: report.ledger.name,
                    isOpening: true,
                    financialBalance: `${report.ledger.openingBalance} ${report.ledger.balanceType === 'DEBIT' ? 'Dr' : 'Cr'}`,
                    weightBalance: `${report.ledger.openingPureWeight || 0} g`
                };
                unifiedData.push(openingRow);
                
                // Add Transactions
                report.statement.forEach(tx => {
                    unifiedData.push({
                        ...tx,
                        ledgerName: report.ledger.name,
                        date: tx.date
                    });
                });
            });

            // Sort Unified Data
            unifiedData.sort((a, b) => new Date(a.date) - new Date(b.date));

            unifiedData.forEach(row => {
                let csvRow = [];
                if (row.isOpening) {
                    csvRow = [row.date, row.voucher, row.particulars, row.ledgerName];
                    if (viewType === 'FINANCIAL') csvRow.push('-', '-', row.financialBalance);
                    else if (viewType === 'WEIGHT') csvRow.push('-', '-', '-', '-', row.weightBalance);
                    else csvRow.push('-', '-', row.financialBalance, '-', '-', '-', row.weightBalance);
                } else {
                    csvRow = [new Date(row.date).toLocaleDateString(), row.voucherNumber, `"${row.particulars} - ${row.narration || ''}"`, row.ledgerName];
                    if (viewType === 'FINANCIAL') csvRow.push(row.debit || 0, row.credit || 0, `${Math.abs(row.balance)} ${row.balance >= 0 ? 'Dr' : 'Cr'}`);
                    else if (viewType === 'WEIGHT') csvRow.push(row.grossWeight || 0, row.stoneWeight || 0, row.netWeight || 0, row.pureWeight || 0, `${row.pureWeightBalance || 0} g`);
                    else csvRow.push(row.debit || 0, row.credit || 0, `${Math.abs(row.balance)} ${row.balance >= 0 ? 'Dr' : 'Cr'}`, row.grossWeight || 0, row.netWeight || 0, row.pureWeight || 0, `${row.pureWeightBalance || 0} g`);
                }
                fullCsv += csvRow.join(',') + '\n';
            });
            
            // Grand Total Row
            fullCsv += `\nGRAND TOTAL,,, ${allLedgersReport.grandTotalDebit}, ${allLedgersReport.grandTotalCredit}\n`;
            
            downloadCSV(fullCsv, `All_Ledgers_Unified_${viewType}_${startDate}_to_${endDate}.csv`);
            return;
        }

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
            ] : viewType === 'WEIGHT' ? [
                startDate,
                '-',
                'By Balance b/d (Opening Weights)',
                '-',
                '-',
                '-',
                ledgerInfo?.openingPureWeight || 0,
                `${ledgerInfo?.openingPureWeight || 0} g`
            ] : [
                startDate,
                '-',
                'By Balance b/d (Opening)',
                '-',
                '-',
                `${ledgerInfo?.openingBalance} ${ledgerInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr'}`,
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
            ] : viewType === 'WEIGHT' ? [
                new Date(tx.date).toLocaleDateString(),
                tx.voucherNumber,
                `"${tx.particulars} - ${tx.narration || ''}"`,
                tx.grossWeight || 0,
                tx.stoneWeight || 0,
                tx.netWeight || 0,
                tx.pureWeight || 0,
                `${tx.pureWeightBalance || 0} g`
            ] : [
                new Date(tx.date).toLocaleDateString(),
                tx.voucherNumber,
                `"${tx.particulars} - ${tx.narration || ''}"`,
                tx.debit || 0,
                tx.credit || 0,
                `${Math.abs(tx.balance)} ${tx.balance >= 0 ? 'Dr' : 'Cr'}`,
                tx.grossWeight || 0,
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
            ] : viewType === 'WEIGHT' ? [
                endDate,
                '-',
                'Total Closing Weights',
                '-',
                '-',
                '-',
                '-',
                `${transactions.length > 0 ? transactions[transactions.length - 1].pureWeightBalance : (ledgerInfo?.openingPureWeight || 0)} g`
            ] : [
                endDate,
                '-',
                'Total Closing Balance',
                '-',
                '-',
                `${transactions.length > 0 ? Math.abs(transactions[transactions.length - 1].balance) : ledgerInfo?.openingBalance} ${transactions.length > 0 ? (transactions[transactions.length - 1].balance >= 0 ? 'Dr' : 'Cr') : (ledgerInfo?.balanceType === 'DEBIT' ? 'Dr' : 'Cr')}`,
                '-',
                '-',
                '-',
                `${transactions.length > 0 ? transactions[transactions.length - 1].pureWeightBalance : (ledgerInfo?.openingPureWeight || 0)} g`
            ]
        ].map(row => row.join(',')).join('\n');

        downloadCSV(csvContent, `Ledger_${viewType}_${ledgerInfo?.name || 'Report'}_${startDate}_to_${endDate}.csv`);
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
            <div className="mb-6 flex flex-wrap justify-between items-end gap-2 print:hidden">
                <div className="flex flex-wrap gap-4 items-end">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Branch</label>
                        <select
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm w-48 focus:ring-2 focus:ring-primary focus:outline-none disabled:opacity-50"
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
                    <div className="relative">
                        <label className="block text-xs font-bold text-slate-500 mb-1">Select Ledger</label>
                        <div className="relative">
                            <div 
                                className="border border-slate-300 rounded px-3 py-1.5 text-sm w-72 bg-white flex justify-between items-center cursor-pointer focus-within:ring-2 focus-within:ring-primary h-[34px]"
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            >
                                <span className={selectedLedgerId ? "font-semibold text-slate-800 truncate" : "text-slate-400"}>
                                    {selectedLedgerId 
                                        ? ledgers.find(l => l.id.toString() === selectedLedgerId.toString())?.name || 'Select Ledger'
                                        : '-- Choose Ledger --'
                                    }
                                </span>
                                <FiSearch className="text-slate-400" />
                            </div>

                            {isDropdownOpen && (
                                <div className="absolute z-50 mt-1 w-80 bg-white border border-slate-200 shadow-2xl rounded-xl overflow-hidden animate-in fade-in zoom-in duration-200">
                                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                                        <input 
                                            type="text"
                                            autoFocus
                                            placeholder="Search ledger or group..."
                                            className="w-full px-3 py-2 text-sm border-none focus:ring-0 bg-transparent font-medium"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Escape') setIsDropdownOpen(false);
                                            }}
                                        />
                                    </div>
                                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                                        {ledgers
                                            .filter(l => 
                                                l.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                                l.group?.name.toLowerCase().includes(searchTerm.toLowerCase())
                                            )
                                            .map(l => (
                                                <div 
                                                    key={l.id}
                                                    className={`px-4 py-2.5 text-sm cursor-pointer hover:bg-slate-50 border-b border-slate-50 last:border-none flex flex-col ${selectedLedgerId.toString() === l.id.toString() ? 'bg-primary/5 border-l-4 border-l-primary' : ''}`}
                                                    onClick={() => {
                                                        setSelectedLedgerId(l.id.toString());
                                                        setIsDropdownOpen(false);
                                                        setSearchTerm('');
                                                    }}
                                                >
                                                    <span className="font-bold text-slate-800">{l.name}</span>
                                                    <span className="text-[10px] text-slate-400 uppercase font-black tracking-tight">{l.group?.name}</span>
                                                </div>
                                            ))
                                        }
                                        {ledgers.filter(l => 
                                            l.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                            l.group?.name.toLowerCase().includes(searchTerm.toLowerCase())
                                        ).length === 0 && (
                                            <div className="p-4 text-center text-slate-400 text-xs italic">No matching ledgers found</div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Report View</label>
                        <div className="flex bg-slate-200 p-1 rounded-xl">
                            <button 
                                onClick={() => setViewType('FINANCIAL')}
                                className={`px-4 py-1.5 text-xs font-black uppercase rounded-lg transition-all ${viewType === 'FINANCIAL' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Financial
                            </button>
                            <button 
                                onClick={() => setViewType('WEIGHT')}
                                className={`px-4 py-1.5 text-xs font-black uppercase rounded-lg transition-all ${viewType === 'WEIGHT' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Weight
                            </button>
                            <button 
                                onClick={() => setViewType('CONSOLIDATED')}
                                className={`px-4 py-1.5 text-xs font-black uppercase rounded-lg transition-all ${viewType === 'CONSOLIDATED' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Consolidated
                            </button>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">From Date</label>
                        <input
                            type="date"
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">To Date</label>
                        <input
                            type="date"
                            className="border border-slate-300 rounded px-3 py-1.5 text-sm"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={fetchReport}
                        className="bg-primary text-white px-4 py-1.5 rounded text-sm font-semibold hover:bg-primary-dark flex items-center gap-2"
                    >
                        <FiFilter /> Filter
                    </button>
                    {(transactions.length > 0 || allLedgersReport?.reports?.length > 0) && (
                        <button
                            onClick={handleExport}
                            className="border border-slate-300 text-slate-700 px-4 py-1.5 rounded text-sm font-semibold hover:bg-slate-50 flex items-center gap-2"
                        >
                            <FiDownload /> Excel
                        </button>
                    )}
                </div>
                <div>
                    <button
                        onClick={handlePrint}
                        className="bg-slate-800 text-white px-4 py-2 rounded text-sm font-semibold hover:bg-slate-900 flex items-center gap-2 shadow-sm"
                    >
                        <FiPrinter /> Print Report
                    </button>
                </div>
            </div>

            {loading && !ledgerInfo && !allLedgersReport ? (
                <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-4">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-semibold text-slate-500">Loading Report...</p>
                </div>
            ) : (!ledgerInfo && !allLedgersReport) ? (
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
                    <div className="text-center border-b-2 border-slate-800 pb-4 mb-6">
                        <h1 className="text-2xl font-bold text-slate-900 uppercase tracking-wide">{company?.companyName || 'Company Name'}</h1>
                        <p className="text-sm text-slate-600 mt-1">{company?.address}, {company?.city} - {company?.pincode}</p>
                        <div className="mt-4 border-t border-slate-300 pt-2 inline-block px-8">
                            <h2 className="text-xl font-bold text-slate-800 underline decoration-2 underline-offset-4 decoration-slate-400 uppercase tracking-tighter">
                                {allLedgersReport ? 'All Ledgers Statement' : `${ledgerInfo?.name} Statement`}
                            </h2>
                            <p className="text-xs text-slate-500 font-medium mt-1 uppercase">Period: {startDate} to {endDate}</p>
                        </div>
                    </div>

                    {/* Report Content */}
                    <div className="overflow-x-auto print:overflow-visible">
                        {allLedgersReport ? (
                            <div className="flex flex-col gap-10">
                                {(() => {
                                    const unifiedList = [];
                                    allLedgersReport.reports.forEach(report => {
                                        // Inject Opening Row
                                        unifiedList.push({
                                            isOpening: true,
                                            ledgerName: report.ledger.name,
                                            openingBalance: report.ledger.openingBalance,
                                            balanceType: report.ledger.balanceType,
                                            openingPureWeight: report.ledger.openingPureWeight,
                                            date: startDate,
                                            particulars: `By Balance b/d (Opening)`
                                        });
                                        // Add Transactions
                                        report.statement.forEach(tx => {
                                            unifiedList.push({ ...tx, ledgerName: report.ledger.name });
                                        });
                                    });

                                    // Sort by Date
                                    unifiedList.sort((a, b) => new Date(a.date) - new Date(b.date));

                                    return (
                                        <LedgerTable 
                                            isAllLedgers={true}
                                            tList={unifiedList}
                                        />
                                    );
                                })()}

                                {/* Grand Total Summary */}
                                <div className="mt-8 p-6 bg-slate-50 border-2 border-slate-800 rounded-2xl shadow-xl break-inside-avoid">
                                    <div className="flex justify-between items-center mb-6 border-b border-slate-200 pb-4">
                                        <h3 className="text-xl font-black uppercase tracking-tighter text-slate-900">Consolidated Grand Totals</h3>
                                        <span className="bg-primary text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">Summary</span>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Total Debit</p>
                                            <p className="text-xl font-black text-primary tracking-tighter">₹{allLedgersReport.grandTotalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                                        </div>
                                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Total Credit</p>
                                            <p className="text-xl font-black text-red-600 tracking-tighter">₹{allLedgersReport.grandTotalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                                        </div>
                                        <div className="bg-slate-900 p-4 rounded-xl shadow-inner col-span-2">
                                            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Net Balance Difference</p>
                                            <p className="text-2xl font-black text-white tracking-tighter">
                                                ₹{Math.abs(allLedgersReport.grandTotalDebit - allLedgersReport.grandTotalCredit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                <span className="ml-2 text-xs font-bold text-slate-400">
                                                    {(allLedgersReport.grandTotalDebit - allLedgersReport.grandTotalCredit) >= 0 ? 'Dr Preference' : 'Cr Preference'}
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <LedgerTable 
                                lInfo={ledgerInfo} 
                                tList={transactions} 
                                cBal={transactions.length > 0 ? transactions[transactions.length - 1].balance : ledgerInfo?.openingBalance} 
                                cPure={transactions.length > 0 ? transactions[transactions.length - 1].pureWeightBalance : (ledgerInfo?.openingPureWeight || 0)} 
                            />
                        )}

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
                            <span>* System Generated Ledger Statement | Generated on {new Date().toLocaleString()}</span>
                            <span>Page 1 of 1</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
