import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { FiX, FiPrinter, FiDownload, FiPackage, FiInfo, FiFileText } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import SalesInvoicePrint from './SalesInvoicePrint';

export default function InvoicePreviewModal({ saleId, onClose, companyProfile }) {
    const [sale, setSale] = useState(null);
    const [loading, setLoading] = useState(true);
    const componentRef = useRef();

    const handlePrint = useReactToPrint({
        contentRef: componentRef,
    });

    useEffect(() => {
        if (saleId) {
            fetchSaleDetails();
        }
    }, [saleId]);

    const fetchSaleDetails = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/sales/${saleId}`);
            setSale(res.data);
        } catch (err) {
            toast.error("Failed to fetch invoice details");
            onClose();
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                <div className="bg-white rounded-3xl p-8 flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-bold text-slate-600">Loading invoice details...</p>
                </div>
            </div>
        );
    }

    if (!sale) return null;

    return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center shrink-0">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="bg-primary/10 text-primary text-[10px] font-black uppercase px-2 py-0.5 rounded">Invoice Details</span>
                            <span className="text-slate-400 text-[10px] font-bold">#{sale.invoiceNumber}</span>
                        </div>
                        <h2 className="text-xl font-black text-slate-800">Invoice Information</h2>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => handlePrint()}
                            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg text-sm"
                        >
                            <FiPrinter /> Print Invoice
                        </button>
                        <button onClick={onClose} className="w-10 h-10 rounded-full bg-slate-200 text-slate-500 hover:bg-slate-300 font-bold transition flex items-center justify-center">
                            <FiX size={20} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    {/* Basic Info Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest flex items-center gap-1.5"><FiInfo size={12}/> Basic Info</p>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Invoice No</span>
                                    <span className="text-xs text-slate-800 font-black">{sale.invoiceNumber}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Date</span>
                                    <span className="text-xs text-slate-800 font-bold">{new Date(sale.saleDate).toLocaleDateString('en-IN')}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Status</span>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${sale.balanceAmount > 0 ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'}`}>
                                        {sale.balanceAmount > 0 ? 'Partial / Credit' : 'Fully Paid'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest flex items-center gap-1.5">👤 Customer Info</p>
                            <div className="space-y-1">
                                <p className="text-sm font-black text-slate-800">{sale.customer?.name || 'Walk-in Customer'}</p>
                                <p className="text-xs text-slate-500 font-bold">{sale.customer?.phone || '-'}</p>
                                <p className="text-[10px] text-slate-400 leading-tight mt-2">{sale.customer?.address || 'No address provided'}</p>
                            </div>
                        </div>

                        <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10">
                            <p className="text-[10px] font-black text-primary/60 uppercase mb-2 tracking-widest flex items-center gap-1.5">💰 Payment Status</p>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Total Amount</span>
                                    <span className="text-sm text-slate-800 font-black">₹{parseFloat(sale.totalAmount).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Paid Amount</span>
                                    <span className="text-sm text-primary font-black">₹{parseFloat(sale.paidAmount).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between border-t border-primary/10 pt-2">
                                    <span className="text-xs text-slate-500 font-black uppercase">Balance Due</span>
                                    <span className="text-base text-red-600 font-black">₹{parseFloat(sale.balanceAmount).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Items Table */}
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-1.5"><FiPackage size={12}/> Line Items ({sale.items?.length || 0})</p>
                        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                                    <tr>
                                        <th className="px-6 py-4">Item Description</th>
                                        <th className="px-4 py-4 text-center">Purity</th>
                                        <th className="px-4 py-4 text-right">Qty</th>
                                        <th className="px-4 py-4 text-right">Weight</th>
                                        <th className="px-4 py-4 text-right">Metal Rate</th>
                                        <th className="px-6 py-4 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {sale.items?.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-800">{item.product?.name || 'Jewellery Item'}</div>
                                                <div className="text-[10px] text-slate-400 uppercase font-black">{item.product?.hsnCode ? `HSN: ${item.product.hsnCode}` : ''}</div>
                                            </td>
                                            <td className="px-4 py-4 text-center font-bold text-slate-600">{item.purity || '-'}</td>
                                            <td className="px-4 py-4 text-right font-medium text-slate-700">{item.quantity}</td>
                                            <td className="px-4 py-4 text-right font-bold text-slate-800">{parseFloat(item.netWeight).toFixed(3)}g</td>
                                            <td className="px-4 py-4 text-right font-medium text-slate-500">₹{parseFloat(item.metalRate).toLocaleString()}</td>
                                            <td className="px-6 py-4 text-right font-black text-slate-900">₹{parseFloat(item.total).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Summary Boxes */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                             <h4 className="text-[10px] font-black text-slate-400 uppercase mb-4 tracking-widest underline decoration-primary/30 underline-offset-4">Transaction Details</h4>
                             <div className="space-y-4">
                                 <div className="flex items-center gap-3">
                                     <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-primary shadow-sm">
                                         <FiInfo size={14}/>
                                     </div>
                                     <div>
                                         <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Salesman</p>
                                         <p className="text-sm font-black text-slate-700">{sale.salesman?.name || 'Not assigned'}</p>
                                     </div>
                                 </div>
                                 <div className="flex items-center gap-3">
                                     <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-primary shadow-sm">
                                         <FiInfo size={14}/>
                                     </div>
                                     <div>
                                         <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Payment Method</p>
                                         <p className="text-sm font-black text-slate-700">{sale.paymentMethod || 'Cash'}</p>
                                     </div>
                                 </div>
                             </div>
                        </div>

                        <div className="space-y-3">
                             <div className="flex justify-between px-2">
                                 <span className="text-xs text-slate-500 font-medium">Sub Total</span>
                                 <span className="text-sm text-slate-700 font-bold">₹{parseFloat(sale.subTotal).toLocaleString()}</span>
                             </div>
                             <div className="flex justify-between px-2">
                                 <span className="text-xs text-slate-500 font-medium">Tax Amount</span>
                                 <span className="text-sm text-slate-700 font-bold">₹{parseFloat(sale.taxAmount).toLocaleString()}</span>
                             </div>
                             <div className="flex justify-between px-2">
                                 <span className="text-xs text-slate-500 font-medium">Other Charges</span>
                                 <span className="text-sm text-slate-700 font-bold">₹{parseFloat(sale.otherCharges || 0).toLocaleString()}</span>
                             </div>
                             {sale.roundOffAmount !== 0 && (
                                 <div className="flex justify-between px-2">
                                     <span className="text-xs text-slate-500 font-medium">Round Off</span>
                                     <span className="text-sm text-slate-700 font-bold">₹{parseFloat(sale.roundOffAmount).toFixed(2)}</span>
                                 </div>
                             )}
                             <div className="flex justify-between items-center p-4 bg-slate-900 rounded-2xl text-white shadow-xl">
                                 <span className="text-xs font-black uppercase tracking-widest">Grand Total</span>
                                 <span className="text-2xl font-black">₹{Math.round(sale.totalAmount).toLocaleString()}</span>
                             </div>
                        </div>
                    </div>
                </div>

                {/* Hidden components for printing */}
                <div style={{ display: 'none' }}>
                    <SalesInvoicePrint
                        ref={componentRef}
                        data={{
                            sale: sale,
                            company: companyProfile,
                            settings: companyProfile?.invoiceSettings
                        }}
                    />
                </div>
            </div>
        </div>
    );
}
