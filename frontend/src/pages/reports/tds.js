import { useState, useEffect } from 'react';
import api from '@/lib/api';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { FiDownload, FiSearch, FiCalendar, FiFilter, FiPrinter, FiUser, FiInfo, FiPercent } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

export default function TDSReport() {
    const { theme } = useTheme();
    const [reportData, setReportData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [endDate, setEndDate] = useState(new Date());
    const [searchTerm, setSearchTerm] = useState('');
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role === 'admin') {
                api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
            } else {
                setSelectedBranch(u.branchId.toString());
            }
        }
        fetchReport();
    }, []);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = {
                startDate: startDate?.toISOString(),
                endDate: endDate?.toISOString(),
                branchId: selectedBranch
            };
            const { data } = await api.get('/tds/report', { params });
            setReportData(data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load TDS report');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        fetchReport();
    };

    const filteredData = reportData.filter(item =>
        item.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.supplier?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.supplier?.panNumber?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totalTaxable = filteredData.reduce((sum, item) => sum + (parseFloat(item.subTotal) || 0), 0);
    const totalTDS = filteredData.reduce((sum, item) => sum + (parseFloat(item.tdsAmount) || 0), 0);

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="p-4 md:p-6 w-full mx-auto min-h-screen bg-slate-50/50">
            <Head>
                <title>TDS Report | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Header Area */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 no-print">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <div className="p-2 bg-orange-100 text-orange-600 rounded-xl">
                            <FiFilter size={24} />
                        </div>
                        TDS Report
                    </h1>
                    <p className="text-slate-500 text-sm mt-1 font-medium italic">Tax Deducted at Source (Purchase Summary)</p>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={handlePrint}
                        className="btn bg-white border-slate-200 text-slate-600 hover:bg-slate-50 px-4 py-2 rounded-xl flex items-center gap-2 shadow-sm transition-all text-xs font-bold uppercase tracking-widest"
                    >
                        <FiPrinter /> Print Report
                    </button>
                    <button className="btn btn-primary px-6 py-2 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all text-xs font-bold uppercase tracking-widest">
                        <FiDownload /> Export Excel
                    </button>
                </div>
            </div>

            {/* Filters Area */}
            <div className="card border-0 shadow-sm bg-white p-6 rounded-2xl mb-8 no-print transition-all hover:shadow-md">
                <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 items-end">
                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Branch</label>
                        <select
                            value={selectedBranch}
                            onChange={(e) => setSelectedBranch(e.target.value)}
                            className="w-full bg-slate-50 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                            disabled={user?.role !== 'admin'}
                        >
                            <option value="all">All Branches</option>
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">From Date</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10" />
                            <DatePicker
                                selected={startDate}
                                onChange={date => setStartDate(date)}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-slate-100 rounded-xl text-sm font-semibold text-slate-700 outline-none transition-all"
                                dateFormat="dd/MM/yyyy"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">To Date</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10" />
                            <DatePicker
                                selected={endDate}
                                onChange={date => setEndDate(date)}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-slate-100 rounded-xl text-sm font-semibold text-slate-700 outline-none transition-all"
                                dateFormat="dd/MM/yyyy"
                            />
                        </div>
                    </div>

                    <div className="lg:col-span-2 flex gap-2 w-full">
                        <div className="relative flex-1">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Search Supplier or PAN..."
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-slate-100 rounded-xl text-sm font-semibold text-slate-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-primary/10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <button
                            type="submit"
                            className="bg-slate-900 text-white p-3 rounded-xl hover:bg-black transition-all active:scale-95 shadow-md flex items-center gap-2"
                        >
                            <FiFilter /> Filter
                        </button>
                    </div>
                </form>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 no-print">
                <div className="card bg-white p-6 rounded-2xl shadow-sm border-0 border-l-4 border-slate-800 transition-all hover:scale-[1.02]">
                    <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Total Records</span>
                        <div className="p-1.5 bg-slate-100 text-slate-600 rounded-lg">
                            <FiUser size={14} />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-800">{filteredData.length}</div>
                    <div className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tighter">Invoices with TDS</div>
                </div>

                <div className="card bg-white p-6 rounded-2xl shadow-sm border-0 border-l-4 border-blue-500 transition-all hover:scale-[1.02]">
                    <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Total Taxable Value</span>
                        <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                            <FiInfo size={14} />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-slate-800">₹{totalTaxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    <div className="text-[10px] font-bold text-blue-400 mt-1 uppercase tracking-tighter">Excluding GST</div>
                </div>

                <div className="card bg-white p-6 rounded-2xl shadow-sm border-0 border-l-4 border-orange-500 transition-all hover:scale-[1.02]">
                    <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Total TDS Deducted</span>
                        <div className="p-1.5 bg-orange-50 text-orange-600 rounded-lg">
                            <FiPercent size={14} />
                        </div>
                    </div>
                    <div className="text-3xl font-black text-orange-600">₹{totalTDS.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    <div className="text-[10px] font-bold text-orange-400 mt-1 uppercase tracking-tighter">Tax Deducted at Source</div>
                </div>

                <div className="card bg-slate-900 p-6 rounded-2xl shadow-xl border-0 transition-all hover:scale-[1.02] overflow-hidden relative group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 transition-all group-hover:scale-150"></div>
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-black text-white/40 uppercase tracking-widest leading-none">Net Payable Saving</span>
                        </div>
                        <div className="text-3xl font-black text-white">₹{totalTDS.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                        <div className="text-[10px] font-bold text-white/30 mt-1 uppercase tracking-tighter">Amount Deducted from Payments</div>
                    </div>
                </div>
            </div>

            {/* Print Header */}
            <div className="hidden print:block text-center mb-8 border-b-2 border-slate-900 pb-4">
                <h1 className="text-2xl font-black uppercase tracking-widest">TDS Summary Report</h1>
                <p className="text-sm font-bold mt-1">
                    Period: {startDate?.toLocaleDateString()} to {endDate?.toLocaleDateString()}
                </p>
                <p className="text-[10px] mt-2 italic opacity-70">Generated at {new Date().toLocaleString()}</p>
            </div>

            {/* Data Table */}
            <div className="card border-0 shadow-xl bg-white rounded-2xl overflow-hidden transition-all hover:shadow-2xl">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left table-modern">
                        <thead>
                            <tr className="bg-slate-900 text-white uppercase tracking-widest text-[10px]">
                                <th className="p-4 border-0">Date</th>
                                <th className="p-4 border-0">Invoice #</th>
                                <th className="p-4 border-0">Supplier / vendor</th>
                                <th className="p-4 border-0 text-center">PAN Number</th>
                                <th className="p-4 border-0">Section</th>
                                <th className="p-4 border-0 text-right">Taxable Value</th>
                                <th className="p-4 border-0 text-center">TDS %</th>
                                <th className="p-4 border-0 text-right">TDS Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="8" className="p-20 text-center"><div className="flex flex-col items-center gap-4 text-slate-400 font-bold animate-pulse"><FiFilter size={48} className="animate-bounce" /> Loading TDS Records...</div></td></tr>
                            ) : filteredData.length === 0 ? (
                                <tr><td colSpan="8" className="p-20 text-center text-slate-300 font-bold italic tracking-widest uppercase">No TDS deductions found for this period</td></tr>
                            ) : (
                                filteredData.map((item, idx) => {
                                    const taxable = parseFloat(item.subTotal) || 0;
                                    const tds = parseFloat(item.tdsAmount) || 0;
                                    const rate = taxable > 0 ? ((tds / taxable) * 100).toFixed(1) : 0;

                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                                            <td className="p-4 font-black text-[11px] text-slate-400 py-5">{new Date(item.purchaseDate).toLocaleDateString()}</td>
                                            <td className="p-4 font-black text-slate-800 tracking-tighter uppercase">{item.invoiceNumber || `PUR-${item.id}`}</td>
                                            <td className="p-4">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-900 group-hover:text-primary transition-colors uppercase tracking-tight">{item.supplier?.name}</span>
                                                    <span className="text-[10px] text-slate-400 font-bold uppercase">{item.supplier?.city || item.supplier?.state || 'Local Vendor'}</span>
                                                </div>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`px-2 py-1 rounded-lg font-mono text-xs font-black uppercase tracking-widest ${item.supplier?.panNumber ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-500 underline decoration-dotted'}`}>
                                                    {item.supplier?.panNumber || 'NO PAN'}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-black text-[10px] uppercase">
                                                    {item.supplier?.tds?.sectionCode || '194Q'}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right font-bold text-slate-600 tabular-nums">₹{taxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="p-4 text-center font-black text-slate-900">{rate}%</td>
                                            <td className="p-4 text-right font-black text-orange-600 bg-orange-50/20 tabular-nums">₹{tds.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                        <tfoot className="bg-slate-50 font-black">
                            <tr>
                                <td colSpan="5" className="p-6 text-right uppercase tracking-[0.2em] text-slate-400 text-xs">Total Aggregate</td>
                                <td className="p-6 text-right text-slate-900 tabular-nums">₹{totalTaxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                <td className="p-6"></td>
                                <td className="p-6 text-right text-orange-600 bg-orange-100/50 text-lg tabular-nums shadow-inner">₹{totalTDS.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            {/* Disclaimer / Print Helper */}
            <div className="mt-8 flex flex-col items-center gap-2 no-print opacity-30 italic">
                <FiInfo className="text-slate-400" />
                <p className="text-[10px] text-slate-400 font-medium">Verify all totals before submitting TDS returns. Discrepancies might occur due to manual round-offs.</p>
            </div>
        </div>
    );
}
