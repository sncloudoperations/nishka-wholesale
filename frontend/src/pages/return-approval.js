import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { FiCheck, FiX, FiEye, FiClock, FiAlertCircle, FiSearch, FiArrowLeft } from 'react-icons/fi';
import Modal from '@/components/Modal';

export default function ReturnApproval() {
    const { theme } = useTheme();
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedReturn, setSelectedReturn] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('PENDING');

    useEffect(() => {
        fetchReturns();
    }, [filterStatus]);

    const fetchReturns = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/sales-returns?status=${filterStatus}`);
            setReturns(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to fetch return requests');
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (id, action) => {
        try {
            const confirmAction = window.confirm(`Are you sure you want to ${action} this return?`);
            if (!confirmAction) return;

            await api.post(`/sales-returns/${id}/${action}`);
            toast.success(`Return ${action === 'approve' ? 'Approved' : 'Rejected'} successfully`);
            setShowModal(false);
            fetchReturns();
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || `Failed to ${action} return`);
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'PENDING': return 'bg-amber-100 text-amber-700 border-amber-200';
            case 'APPROVED': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'REJECTED': return 'bg-rose-100 text-rose-700 border-rose-200';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    return (
        <div className="px-4 sm:px-6 bg-white rounded-3xl shadow-2xl border border-slate-100 min-h-[calc(100vh-245px)] overflow-hidden">
            <Head>
                <title>Return Approval | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">Sales Return Approvals</h1>
                        <p className="text-slate-500 text-sm">Review and authorize pending stock returns</p>
                    </div>
                    
                    <div className="flex items-center gap-3 bg-slate-50 p-1 rounded-2xl border border-slate-100 shadow-sm">
                        {['PENDING', 'APPROVED', 'REJECTED'].map(s => (
                            <button
                                key={s}
                                onClick={() => setFilterStatus(s)}
                                className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${filterStatus === s ? 'bg-white text-primary shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="mb-6 relative max-w-md">
                    <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by Return # or Customer..."
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all text-sm font-medium"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>

                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {returns.filter(r => 
                            r.returnNo.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            r.customer?.name.toLowerCase().includes(searchTerm.toLowerCase())
                        ).map(ret => (
                            <div key={ret.id} className="group card border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden bg-white rounded-3xl">
                                <div className="p-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <span className={`text-[10px] font-black px-3 py-1 rounded-full border ${getStatusColor(ret.status)}`}>
                                                {ret.status}
                                            </span>
                                            <h3 className="text-lg font-bold text-slate-800 mt-2">{ret.returnNo}</h3>
                                            <p className="text-[10px] text-slate-400 font-mono tracking-tighter">REF: {ret.invoice?.invoiceNumber}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs font-bold text-slate-400 uppercase">Total Worth</p>
                                            <p className="text-xl font-black text-primary">₹ {parseFloat(ret.totalAmount).toFixed(2)}</p>
                                        </div>
                                    </div>

                                    <div className="space-y-3 mb-6">
                                        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
                                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-primary font-bold">{ret.customer?.name?.[0]}</div>
                                            <span>{ret.customer?.name}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                                            <FiClock /> {new Date(ret.createdAt).toLocaleDateString()} at {new Date(ret.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                    </div>

                                    <div className="flex gap-3 pt-4 border-t border-slate-50">
                                        <button 
                                            onClick={() => { setSelectedReturn(ret); setShowModal(true); }}
                                            className="flex-1 py-3 bg-slate-50 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all flex items-center justify-center gap-2"
                                        >
                                            <FiEye /> View Detail
                                        </button>
                                        {ret.status === 'PENDING' && (
                                            <>
                                                <button 
                                                    onClick={() => handleAction(ret.id, 'approve')}
                                                    className="flex-1 py-3 bg-emerald-50 text-emerald-600 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-all flex items-center justify-center gap-2"
                                                >
                                                    <FiCheck /> Approve
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && returns.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-24 opacity-30 text-center">
                        <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                            <FiCheck size={40} className="text-slate-400" />
                        </div>
                        <h3 className="font-black uppercase tracking-widest text-xs mb-2">Queue is Clear</h3>
                        <p className="text-[10px] font-bold text-slate-500">No {filterStatus.toLowerCase()} return requests found.</p>
                    </div>
                )}
            </div>

            {/* Detailed View Modal */}
            {showModal && selectedReturn && (
                <Modal 
                    isOpen={showModal} 
                    onClose={() => setShowModal(false)}
                    title={`Return Request Details: ${selectedReturn.returnNo}`}
                    maxWidth="max-w-4xl"
                >
                    <div className="p-2">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8 bg-slate-50 p-6 rounded-3xl border border-slate-100">
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Customer</p>
                                <p className="text-sm font-bold text-slate-800">{selectedReturn.customer?.name}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Original Invoice</p>
                                <p className="text-sm font-bold text-slate-800">{selectedReturn.invoice?.invoiceNumber}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Return Total</p>
                                <p className="text-sm font-bold text-primary italic font-black">₹ {parseFloat(selectedReturn.totalAmount).toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Current Status</p>
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${getStatusColor(selectedReturn.status)}`}>
                                    {selectedReturn.status}
                                </span>
                            </div>
                        </div>

                        <div className="overflow-hidden border border-slate-100 rounded-3xl mb-8">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase font-black border-b border-slate-100">
                                    <tr>
                                        <th className="px-6 py-4">Product Name</th>
                                        <th className="px-6 py-4 text-center">Return Qty</th>
                                        <th className="px-6 py-4 text-right">Effective Rate</th>
                                        <th className="px-6 py-4 text-right">Tax Amount</th>
                                        <th className="px-6 py-4 text-right">Total Worth</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {selectedReturn.items.map(item => (
                                        <tr key={item.id} className="hover:bg-slate-50/50">
                                            <td className="px-6 py-4 font-bold text-slate-700">{item.product?.name}</td>
                                            <td className="px-6 py-4 text-center font-black text-slate-800">{item.qty}</td>
                                            <td className="px-6 py-4 text-right font-medium text-slate-500">₹ {parseFloat(item.effectiveRate).toFixed(2)}</td>
                                            <td className="px-6 py-4 text-right font-medium text-slate-500">₹ {parseFloat(item.taxAmount).toFixed(2)}</td>
                                            <td className="px-6 py-4 text-right font-black text-primary">₹ {parseFloat(item.total).toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 mb-8">
                            <h4 className="text-[10px] font-black text-amber-800 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <FiAlertCircle /> Reason for Return
                            </h4>
                            <p className="text-sm font-medium text-amber-900 italic leading-relaxed">
                                "{selectedReturn.remarks || 'No reason provided.'}"
                            </p>
                        </div>

                        {selectedReturn.status === 'PENDING' && (
                            <div className="flex gap-4">
                                <button 
                                    onClick={() => handleAction(selectedReturn.id, 'reject')}
                                    className="flex-1 py-4 bg-rose-50 text-rose-600 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-rose-100 active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    <FiX size={18} /> Reject Request
                                </button>
                                <button 
                                    onClick={() => handleAction(selectedReturn.id, 'approve')}
                                    className="flex-1 py-4 bg-primary text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    <FiCheck size={18} /> Approve & Update Stock
                                </button>
                            </div>
                        )}
                    </div>
                </Modal>
            )}
        </div>
    );
}
