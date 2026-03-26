import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiCreditCard, FiPrinter, FiFilter, FiCalendar, FiSearch, FiFileText, FiCheckCircle } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import { useTheme } from '@/context/ThemeContext';

export default function BankStatementPage() {
    const { theme } = useTheme();
    const [payrolls, setPayrolls] = useState([]);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [loading, setLoading] = useState(false);

    // Filters
    const [filters, setFilters] = useState({
        month: new Date().toLocaleString('default', { month: 'long' }),
        year: new Date().getFullYear().toString(),
        status: 'APPROVED' // Default to approved/paid for bank statement
    });

    const bankStatementRef = useRef();
    const handlePrint = useReactToPrint({
        contentRef: bankStatementRef,
    });

    useEffect(() => {
        fetchCompanyProfile();
    }, []);

    useEffect(() => {
        fetchPayroll();
    }, [filters.month, filters.year, filters.status]);

    const fetchPayroll = async () => {
        setLoading(true);
        try {
            const query = new URLSearchParams();
            if (filters.month) query.append('month', filters.month);
            if (filters.year) query.append('year', filters.year);
            if (filters.status) query.append('status', filters.status);

            const res = await api.get(`/hrms/payroll/history?${query.toString()}`);
            setPayrolls(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load payroll history");
        } finally {
            setLoading(false);
        }
    };

    const fetchCompanyProfile = async () => {
        try {
            const res = await api.get('/company');
            setCompanyProfile(res.data);
        } catch (err) {
            console.error("Failed to fetch company profile:", err);
        }
    };

    const totalAmount = payrolls.reduce((s, p) => s + Number(p.netSalary), 0);

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Financial Disbursement</h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Generate and export bank-ready salary statements</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm flex-1 sm:flex-none">
                        <FiCalendar className="text-slate-400" />
                        <select
                            className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-700 focus:ring-0 outline-none"
                            value={filters.month}
                            onChange={e => setFilters({ ...filters, month: e.target.value })}
                        >
                            {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                                <option key={m} value={m}>{m}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm flex-1 sm:flex-none">
                        <input
                            type="number"
                            className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-700 focus:ring-0 outline-none w-20 text-center"
                            value={filters.year}
                            onChange={e => setFilters({ ...filters, year: e.target.value })}
                        />
                    </div>

                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm flex-1 sm:flex-none">
                        <FiFilter className="text-slate-400" />
                        <select
                            className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-700 focus:ring-0 outline-none"
                            value={filters.status}
                            onChange={e => setFilters({ ...filters, status: e.target.value })}
                        >
                            <option value="GENERATED">Generated</option>
                            <option value="APPROVED">Approved Docs</option>
                            <option value="PAID">Paid Status</option>
                        </select>
                    </div>

                    <div className="flex gap-2 flex-1 sm:flex-none">
                        <button
                            onClick={fetchPayroll}
                            className="h-11 px-6 bg-slate-800 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-slate-200 transition-all active:scale-95 flex items-center justify-center gap-2 flex-1"
                        >
                            <FiSearch /> Refresh
                        </button>
                        <button
                            onClick={handlePrint}
                            disabled={payrolls.length === 0}
                            className={`h-11 px-6 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 flex-1 ${payrolls.length === 0 ? 'bg-slate-100 text-slate-300' : 'bg-primary text-white shadow-primary/20 hover:-translate-y-0.5'}`}
                            style={payrolls.length > 0 ? { backgroundColor: theme.primaryColor } : {}}
                        >
                            <FiPrinter /> Print Statement
                        </button>
                    </div>
                </div>
            </header>

            <div className="bg-slate-100/50 rounded-[3rem] border-2 border-dashed border-slate-200 p-8 sm:p-12 min-h-[700px] flex items-start justify-center overflow-x-auto custom-scrollbar">
                {loading ? (
                    <div className="mt-40 flex flex-col items-center">
                        <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" style={{ borderTopColor: theme.primaryColor }}></div>
                        <p className="text-slate-400 font-black text-xs uppercase tracking-[0.2em] animate-pulse">Electronic Processing...</p>
                    </div>
                ) : payrolls.length === 0 ? (
                    <div className="mt-40 text-center max-w-sm">
                        <div className="w-20 h-20 bg-white rounded-[2rem] shadow-xl flex items-center justify-center text-slate-200 mx-auto mb-6">
                            <FiFileText size={40} />
                        </div>
                        <h3 className="text-slate-800 font-black text-lg uppercase italic tracking-tight">No Records Found</h3>
                        <p className="text-slate-400 text-sm font-medium mt-2 leading-relaxed">We couldn't find any disbursement records for the selected period and criteria.</p>
                    </div>
                ) : (
                    <div className="bg-white p-20 shadow-2xl rounded-[3rem] w-full max-w-5xl print:shadow-none print:p-0 print:m-0 animate-in slide-in-from-bottom-5 duration-700" ref={bankStatementRef}>
                        {/* Print Header */}
                        <div className="text-center border-b-4 border-slate-900 pb-10 mb-12">
                            <h2 className="text-4xl font-black text-slate-900 uppercase tracking-tighter mb-2">{companyProfile?.companyName}</h2>
                            <p className="text-slate-500 text-base font-bold uppercase tracking-widest">{companyProfile?.address}, {companyProfile?.city}</p>
                            <div className="flex justify-center gap-4 text-slate-400 text-[10px] mt-4 font-black uppercase tracking-[0.2em]">
                                <span>GSTIN: {companyProfile?.gstin}</span>
                                <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                <span>PAN: {companyProfile?.pan}</span>
                            </div>
                        </div>

                        <div className="flex justify-between items-end mb-8 border-b border-slate-100 pb-8">
                            <div>
                                <h3 className="text-lg font-black text-slate-800 uppercase underline decoration-2 underline-offset-4 mb-4">SALARY DISBURSEMENT STATEMENT</h3>
                                <div className="space-y-1 text-sm text-slate-600 font-medium">
                                    <p><span className="font-black text-slate-900">Period:</span> {filters.month} {filters.year}</p>
                                    <p><span className="font-black text-slate-900">Document Type:</span> Bank Disbursement</p>
                                </div>
                            </div>
                            <div className="text-right">
                                {companyProfile?.bank && (
                                    <div className="mb-4 text-xs">
                                        <p className="font-black text-slate-400 uppercase tracking-widest text-[9px] mb-1">Source Bank Details</p>
                                        <p className="font-bold text-slate-800">{companyProfile.bank.name} - {companyProfile.bank.branchName}</p>
                                        <p className="text-slate-600">A/C: <span className="font-mono">{companyProfile.bank.accountNumber}</span></p>
                                        <p className="text-slate-600 text-[10px]">IFSC: <span className="font-mono">{companyProfile.bank.ifscCode}</span></p>
                                    </div>
                                )}
                                <div className="text-xs font-bold text-slate-500 space-y-1">
                                    <p>Date: {new Date().toLocaleDateString()}</p>
                                    <p>Document No: BS-{filters.month?.substring(0, 3).toUpperCase()}-{filters.year}</p>
                                </div>
                            </div>
                        </div>

                        {/* Table */}
                        <table className="w-full border-collapse border border-slate-300 text-[11px] mb-10">
                            <thead>
                                <tr className="bg-slate-50">
                                    <th className="border border-slate-300 p-2 text-center w-8">#</th>
                                    <th className="border border-slate-300 p-2 text-left">EMPLOYEE NAME</th>
                                    <th className="border border-slate-300 p-2 text-left">BANK NAME</th>
                                    <th className="border border-slate-300 p-2 text-left w-32">ACCOUNT NUMBER</th>
                                    <th className="border border-slate-300 p-2 text-left w-24">IFSC CODE</th>
                                    <th className="border border-slate-300 p-2 text-right w-24">AMOUNT ({companyProfile?.currencySymbol || '₹'})</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payrolls.map((p, idx) => (
                                    <tr key={p.id}>
                                        <td className="border border-slate-300 p-2 text-center">{idx + 1}</td>
                                        <td className="border border-slate-300 p-2 font-bold uppercase">{p.user?.name}</td>
                                        <td className="border border-slate-300 p-2">{p.user?.employeeProfile?.bankName || '-'}</td>
                                        <td className="border border-slate-300 p-2 font-mono font-bold tracking-tight">{p.user?.employeeProfile?.accountNumber || '-'}</td>
                                        <td className="border border-slate-300 p-2 font-mono uppercase text-[10px]">{p.user?.employeeProfile?.ifscCode || '-'}</td>
                                        <td className="border border-slate-300 p-2 text-right font-black text-slate-900">{Number(p.netSalary).toLocaleString()}</td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-50 font-black">
                                    <td colSpan="5" className="border border-slate-300 p-3 text-right text-xs uppercase">Total Transfer Amount</td>
                                    <td className="border border-slate-300 p-3 text-right text-xs">{companyProfile?.currencySymbol || '₹'}{totalAmount.toLocaleString()}</td>
                                </tr>
                            </tbody>
                        </table>

                        {/* Summary */}
                        <div className="mb-16">
                            <p className="text-[10px] text-slate-400 font-black uppercase mb-1 tracking-widest">Amount in Words</p>
                            <p className="border-b border-slate-200 pb-2 text-sm font-bold italic text-slate-700">
                                {totalAmount.toLocaleString()} {companyProfile?.currencyName || 'Rupees'} Only
                            </p>
                        </div>

                        {/* Signatures */}
                        <div className="flex justify-between items-end mt-20 px-4">
                            <div className="text-center w-56">
                                <div className="border-t-2 border-slate-900 pt-3">
                                    <p className="text-[10px] font-black uppercase tracking-widest">Prepared By</p>
                                </div>
                            </div>
                            <div className="text-center w-56">
                                <div className="border-t-2 border-slate-900 pt-3">
                                    <p className="text-[10px] font-black uppercase tracking-widest">Authorized Signatory</p>
                                    <p className="text-[8px] text-slate-400 mt-1 uppercase">For {companyProfile?.companyName}</p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-16 text-center text-[9px] text-slate-300 font-bold uppercase tracking-[0.2em] print:hidden">
                            This is a computer generated document
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
