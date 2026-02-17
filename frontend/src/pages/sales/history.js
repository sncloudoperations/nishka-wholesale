import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { FiSearch, FiPrinter, FiEye, FiRefreshCw, FiArrowLeft, FiFilter, FiDownload, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import DynamicInvoice from '@/components/DynamicInvoice';
import TaxInvoicePrint from '@/components/TaxInvoicePrint';
import EstimatePrint from '@/components/EstimatePrint';
import Link from 'next/link';

export default function SalesHistory() {
    const [sales, setSales] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState({
        from: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        to: new Date().toISOString().split('T')[0]
    });

    // Invoice Printing
    const [selectedSale, setSelectedSale] = useState(null);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [invoiceSettings, setInvoiceSettings] = useState(null);
    const [showPrintModal, setShowPrintModal] = useState(false); // Modal for selection
    const [printType, setPrintType] = useState('tax'); // 'tax', 'estimate', 'dynamic'

    const componentRef = useRef();
    const handlePrint = useReactToPrint({ contentRef: componentRef });

    useEffect(() => {
        fetchSales();
        fetchCompanyDetails();
    }, [dateRange]);

    const fetchSales = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/sales?from=${dateRange.from}&to=${dateRange.to}`);
            setSales(data);
        } catch (err) {
            toast.error("Failed to fetch sales history");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchCompanyDetails = async () => {
        try {
            const { data } = await api.get('/company');
            setCompanyProfile(data);
            setInvoiceSettings(data?.invoiceSettings);
        } catch (err) {
            console.error("Failed to load company details");
        }
    };

    const initiatePrint = (sale) => {
        setSelectedSale(sale);
        setShowPrintModal(true);
    };

    const confirmPrint = (type) => {
        setPrintType(type);
        setShowPrintModal(false);
        setTimeout(() => {
            handlePrint();
        }, 500); // Wait for render
    };

    const filteredSales = sales.filter(s =>
        s.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.customer?.name?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    return (
        <div className="flex h-screen flex-col bg-slate-50">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between shrink-0 shadow-sm">
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                        <Link href="/dashboard" className="text-slate-400 hover:text-slate-600 transition-colors"><FiArrowLeft /></Link>
                        Sales History
                    </h1>
                    <p className="text-slate-500 text-xs mt-1 font-medium">View and manage past sales invoices</p>
                </div>
                <div className="flex items-center gap-3">
                    <Link href="/pos" className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-2">
                        + New Sale (POS)
                    </Link>
                </div>
            </header>

            {/* Content */}
            <div className="flex-1 p-8 overflow-hidden flex flex-col min-h-0">

                {/* Filters */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-end gap-4 mb-6 shrink-0">
                    <div className="flex-1">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Search Invoices</label>
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full h-10 pl-9 pr-4 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold outline-none focus:border-blue-500 transition-all"
                                placeholder="Search by Invoice # or Customer..."
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">From Date</label>
                        <input
                            type="date"
                            value={dateRange.from}
                            onChange={e => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">To Date</label>
                        <input
                            type="date"
                            value={dateRange.to}
                            onChange={e => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
                        />
                    </div>

                    <button onClick={fetchSales} className="h-10 px-4 bg-slate-100 text-slate-600 rounded-lg font-bold border border-slate-200 hover:bg-slate-200 transition-colors flex items-center gap-2">
                        <FiRefreshCw />
                    </button>
                </div>

                {/* Table */}
                <div className="bg-white border border-slate-200 rounded-xl flex-1 overflow-hidden flex flex-col shadow-sm">
                    <div className="overflow-auto flex-1">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 shadow-sm">
                                <tr>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest w-16 text-center">#</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Date</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Invoice No</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Customer</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center">Items</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Amout</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center">Status</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan="8" className="p-8 text-center text-slate-400 text-sm font-medium">Loading sales data...</td>
                                    </tr>
                                ) : filteredSales.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="p-8 text-center text-slate-400 text-sm font-medium">No sales found for this period.</td>
                                    </tr>
                                ) : (
                                    filteredSales.map((sale, idx) => (
                                        <tr key={sale.id} className="hover:bg-slate-50 transition-colors group">
                                            <td className="p-3 text-center text-xs font-bold text-slate-400">{idx + 1}</td>
                                            <td className="p-3 text-sm font-bold text-slate-600">{new Date(sale.saleDate).toLocaleDateString()}</td>
                                            <td className="p-3 text-sm font-mono font-bold text-slate-800">{sale.invoiceNumber}</td>
                                            <td className="p-3">
                                                <div className="text-sm font-bold text-slate-900">{sale.customerName || sale.customer?.name || 'Walk-in'}</div>
                                                <div className="text-[10px] font-bold text-slate-400">{sale.customer?.phone || '-'}</div>
                                            </td>
                                            <td className="p-3 text-center text-sm font-bold text-slate-600 bg-slate-50/50">{sale.totalItems || sale.items?.length}</td>
                                            <td className="p-3 text-right text-sm font-black text-slate-900">₹{parseFloat(sale.totalAmount).toLocaleString()}</td>
                                            <td className="p-3 text-center">
                                                <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wide ${sale.status === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                                    {sale.status || 'Paid'}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right">
                                                <button
                                                    onClick={() => initiatePrint(sale)}
                                                    className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-lg shadow-sm hover:bg-slate-50 hover:text-blue-600 transition-all flex items-center gap-2 ml-auto"
                                                >
                                                    <FiPrinter /> Print
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Print Selection Modal */}
            {showPrintModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200 p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-slate-900">Select Print Format</h3>
                            <button onClick={() => setShowPrintModal(false)} className="text-slate-400 hover:text-slate-600">
                                <FiX size={20} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <button
                                onClick={() => confirmPrint('tax')}
                                className="w-full p-4 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all text-left flex items-center gap-4 group"
                            >
                                <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg group-hover:scale-110 transition-transform">
                                    T
                                </div>
                                <div>
                                    <p className="font-bold text-slate-800">Tax Invoice</p>
                                    <p className="text-xs text-slate-500">Detailed GST invoice with metal breakdown</p>
                                </div>
                            </button>

                            <button
                                onClick={() => confirmPrint('estimate')}
                                className="w-full p-4 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all text-left flex items-center gap-4 group"
                            >
                                <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-lg group-hover:scale-110 transition-transform">
                                    E
                                </div>
                                <div>
                                    <p className="font-bold text-slate-800">Estimate Print</p>
                                    <p className="text-xs text-slate-500">Simplified format (Sale vs Other)</p>
                                </div>
                            </button>

                            <button
                                onClick={() => confirmPrint('dynamic')}
                                className="w-full p-4 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all text-left flex items-center gap-4 group"
                            >
                                <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-lg group-hover:scale-110 transition-transform">
                                    D
                                </div>
                                <div>
                                    <p className="font-bold text-slate-800">Default Layout</p>
                                    <p className="text-xs text-slate-500">Uses system configured print layout</p>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Hidden Print Components */}
            <div style={{ display: 'none' }}>
                {printType === 'tax' ? (
                    <TaxInvoicePrint ref={componentRef} data={{ sale: selectedSale, company: companyProfile, settings: invoiceSettings }} />
                ) : printType === 'estimate' ? (
                    <EstimatePrint ref={componentRef} data={{ sale: selectedSale, company: companyProfile }} />
                ) : (
                    <DynamicInvoice ref={componentRef} printData={selectedSale} companyProfile={companyProfile} invoiceSettings={invoiceSettings} />
                )}
            </div>
        </div>
    );
}
