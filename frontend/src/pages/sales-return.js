// Refreshing imports for focus mode
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { FiX, FiPrinter, FiSearch, FiSave, FiAlertCircle, FiRefreshCw, FiMaximize, FiMinimize } from 'react-icons/fi';
import DynamicInvoice from '@/components/DynamicInvoice';
import SearchableSelect from '@/components/SearchableSelect';

export default function SalesReturn() {
    const { theme } = useTheme();
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
    
    const [invoiceNo, setInvoiceNo] = useState('');
    const [invoiceData, setInvoiceData] = useState(null);
    const [returnItems, setReturnItems] = useState([]);
    const [reason, setReason] = useState('');
    const [loading, setLoading] = useState(false);
    const [customerBalance, setCustomerBalance] = useState(0);
    const [lastReturn, setLastReturn] = useState(null);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [invoiceSettings, setInvoiceSettings] = useState(null);
    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [branchId, setBranchId] = useState('');
    const [customers, setCustomers] = useState([]);
    const [customerId, setCustomerId] = useState('');

    const componentRef = useRef();

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            const storedUser = JSON.parse(localStorage.getItem('user'));
            setUser(storedUser);
            if (storedUser?.branchId) {
                setBranchId(storedUser.branchId.toString());
            }

            const [compRes, branchRes, allBranchesRes, custRes] = await Promise.all([
                api.get('/company'),
                storedUser?.branchId ? api.get(`/branches/${storedUser.branchId}`) : null,
                api.get('/branches'),
                api.get('/customers?global=true')
            ]);

            setCompanyProfile(compRes.data);
            setBranches(allBranchesRes.data);
            setCustomers(custRes.data);

            if (branchRes?.data?.invoiceSettings) {
                setInvoiceSettings(branchRes.data.invoiceSettings);
            } else if (compRes.data?.invoiceSettings) {
                setInvoiceSettings(compRes.data.invoiceSettings);
            }
        } catch (err) {
            console.error('Error fetching settings:', err);
        }
    };

    const handlePrint = useReactToPrint({
        contentRef: componentRef,
    });

    const handleSearch = async () => {
        if (!invoiceNo) return;
        if (!customerId) {
            toast.warning('Please select a customer first');
            return;
        }
        try {
            setLoading(true);
            const res = await api.get(`/sales?invoiceNumber=${invoiceNo}&branchId=${branchId}&customerId=${customerId}`);
            const invoice = res.data[0]; // Backend now filters efficiently

            if (invoice) {
                setInvoiceData(invoice);
                setReturnItems(invoice.items.map(item => ({ ...item, returnQty: 0 })));

                // Set Customer Balance
                setCustomerBalance(parseFloat(invoice.customer?.balance || 0));
            } else {
                toast.error('Invoice not found for selected criteria');
                setInvoiceData(null);
            }
        } catch (err) {
            console.error(err);
            toast.error('Error fetching invoice');
        } finally {
            setLoading(false);
        }
    };

    const handleQtyChange = (itemId, qty) => {
        setReturnItems(prev => prev.map(item => {
            if (item.id === itemId) {
                const maxQty = item.quantity;
                return { ...item, returnQty: Math.min(Math.max(0, parseInt(qty) || 0), maxQty) };
            }
            return item;
        }));
    };

    const calculateReturnTotal = () => {
        return returnItems.reduce((sum, item) => {
            const netPrice = parseFloat(item.unitPrice) - parseFloat(item.discountAmount || 0);
            return sum + (item.returnQty * netPrice);
        }, 0);
    };

    const submitReturn = async () => {
        const itemsToReturn = returnItems.filter(i => i.returnQty > 0);
        if (itemsToReturn.length === 0) {
            toast.error('No items selected for return');
            return;
        }
        if (!reason) {
            toast.error('Please provide a reason');
            return;
        }

        try {
            const payload = {
                customerName: invoiceData.customerName || invoiceData.customer?.name || 'Walk-in Customer',
                isReturn: true,
                returnReason: reason,
                originalInvoice: invoiceData.invoiceNumber,
                paymentMethod: 'Cash',
                items: itemsToReturn.map(i => ({
                    productId: i.productId,
                    quantity: i.quantity,
                    returnQty: i.returnQty,
                    price: i.unitPrice,
                    discountAmount: i.discountAmount || 0,
                    taxPercent: i.taxPercent || 0
                })).map(i => ({ ...i, quantity: i.returnQty })),
                branchId: parseInt(branchId)
            };

            const { data } = await api.post('/sales', payload);
            setLastReturn(data);
            toast.success('Return Processed Successfully');

            // Clear form
            setInvoiceData(null);
            setInvoiceNo('');
            setReturnItems([]);
            setReason('');

            // Auto print
            setTimeout(() => {
                handlePrint();
            }, 500);

        } catch (err) {
            console.error(err);
            toast.error('Failed to process return');
        }
    };

    const returnTotal = calculateReturnTotal();

    return (
        <div 
            ref={moduleRef}
            className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] px-4 sm:px-6'} bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transition-all duration-500`}
        >
            <Head>
                <title>Sales Return | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="p-4 md:p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-slate-800">Sales Return</h1>
                        <button
                            onClick={() => toggleFullScreen(moduleRef.current)}
                            className="text-slate-400 p-1.5 rounded-lg hover:bg-slate-100 hover:text-primary transition-all flex items-center gap-2 border border-slate-200 shadow-sm"
                            title={isModuleFullscreen ? "Exit Module Full Screen" : "Module Full Screen"}
                        >
                            {isModuleFullscreen ? <FiMinimize size={14} className="animate-pulse text-amber-500" /> : <FiMaximize size={14} />}
                            <span className="text-[10px] font-bold uppercase tracking-tighter">Focus Mode</span>
                        </button>
                    </div>
                    <p className="text-slate-500 text-sm italic">Create credit notes and manage stock returns</p>
                </div>

                <div className="card border-0 shadow-sm max-w-4xl mb-8 p-6 bg-white rounded-2xl border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Select Customer (Party)</label>
                        <SearchableSelect
                            options={customers.map(c => ({ value: c.id.toString(), label: `${c.name} | ${c.phone || ''}` }))}
                            value={customerId}
                            onChange={val => setCustomerId(val)}
                            placeholder="Select Customer first..."
                            className="h-12"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Original Invoice Number</label>
                        <div className="flex gap-4">
                            <input
                                className="input flex-1 py-3 text-lg font-mono border-slate-200 focus:border-primary outline-none transition-all px-4 rounded-xl"
                                placeholder="INV-XXXXXX"
                                value={invoiceNo}
                                onChange={e => setInvoiceNo(e.target.value)}
                                onKeyPress={e => e.key === 'Enter' && handleSearch()}
                            />
                            <button 
                                className="btn btn-primary px-8 flex items-center gap-2 h-12 rounded-xl" 
                                onClick={handleSearch} 
                                disabled={loading}
                            >
                                {loading ? 'Searching...' : <><FiSearch /> Search</>}
                            </button>
                        </div>
                    </div>
                </div>

                {invoiceData && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="lg:col-span-2 space-y-6">
                            <div className="card border-0 shadow-sm p-0 overflow-hidden bg-white rounded-2xl border border-slate-100">
                                <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center font-bold text-slate-700">
                                    <h3>Invoice Items</h3>
                                    <span className="text-[10px] bg-primary/10 text-primary font-black px-3 py-1 rounded-full uppercase tracking-wider">
                                        Original: {invoiceData.invoiceNumber}
                                    </span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-slate-50/50 text-[10px] text-slate-400 uppercase font-black border-b border-slate-100">
                                            <tr>
                                                <th className="px-6 py-3">Product</th>
                                                <th className="px-6 py-3 text-center">Sold</th>
                                                <th className="px-6 py-3 text-right">Price</th>
                                                <th className="px-6 py-3 text-center w-32">Return Qty</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {returnItems.map(item => (
                                                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-6 py-4">
                                                        <div className="font-bold text-slate-800">{item.product?.name || item.name}</div>
                                                        <div className="text-[10px] text-slate-400 font-mono italic">{item.product?.barcode}</div>
                                                    </td>
                                                    <td className="px-6 py-4 text-center font-bold text-slate-600">{item.quantity}</td>
                                                    <td className="px-6 py-4 text-right font-bold text-slate-700">₹ {parseFloat(item.unitPrice).toFixed(2)}</td>
                                                    <td className="px-6 py-4 text-center">
                                                        <input
                                                            type="number"
                                                            className="w-20 py-1.5 px-2 border border-slate-200 rounded-lg text-center font-black focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                                            value={item.returnQty}
                                                            onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                                            min="0"
                                                            max={item.quantity}
                                                        />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="card border-0 shadow-sm p-6 bg-white rounded-2xl border border-slate-100">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Reason for Return</label>
                                <textarea
                                    className="w-full min-h-[100px] p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all text-sm font-medium"
                                    value={reason}
                                    onChange={e => setReason(e.target.value)}
                                    placeholder="Describe why symbols are being returned..."
                                ></textarea>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="card border-0 shadow-sm p-6 bg-white rounded-2xl border border-slate-100 sticky top-6">
                                <h3 className="font-black text-[10px] text-slate-400 uppercase tracking-[0.2em] mb-6 border-b pb-3">Account Summary</h3>
                                <div className="space-y-4">
                                    <div className="flex justify-between text-xs font-bold text-slate-500">
                                        <span>Customer</span>
                                        <span className="text-slate-800">{invoiceData.customer?.name || invoiceData.customerName || 'Walk-in'}</span>
                                    </div>
                                    <div className="flex justify-between text-xs font-bold text-slate-500">
                                        <span>Current Balance</span>
                                        <span className="text-rose-500">₹ {customerBalance.toFixed(2)}</span>
                                    </div>
                                    <div className="pt-4 border-t border-dashed border-slate-200">
                                        <div className="flex justify-between text-xs font-bold text-slate-800">
                                            <span>Return Value</span>
                                            <span className="text-primary">- ₹ {returnTotal.toFixed(2)}</span>
                                        </div>
                                    </div>
                                    <div className="pt-4 border-t border-slate-200">
                                        <div className="flex justify-between items-center">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">New Balance</span>
                                            <span className="text-2xl font-black text-primary">₹ {Math.max(0, customerBalance - returnTotal).toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    className="w-full btn btn-primary mt-8 py-4 rounded-xl shadow-xl shadow-primary/20 flex items-center justify-center gap-3 text-sm font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all"
                                    onClick={submitReturn}
                                >
                                    <FiSave size={18} /> Process & Print
                                </button>
                            </div>

                            <div className="card border-0 shadow-sm p-6 bg-white rounded-2xl border border-slate-100">
                                <h3 className="font-black text-[10px] text-slate-400 uppercase tracking-[0.2em] mb-4">Branch Selection</h3>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Return To Branch</label>
                                <SearchableSelect
                                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                    value={branchId}
                                    onChange={val => setBranchId(val)}
                                    placeholder="Select Branch"
                                    disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                                    className="mb-4"
                                />
                                <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 flex gap-3">
                                    <div className="text-amber-500 drop-shadow-sm">⚠️</div>
                                    <div className="text-[11px] text-amber-800 font-bold leading-relaxed">
                                        Processing this return will automatically increment physical stock for these items.
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {!invoiceData && !loading && (
                    <div className="flex flex-col items-center justify-center py-20 opacity-30">
                        <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-6">
                            <FiSearch size={40} className="text-slate-400" />
                        </div>
                        <p className="text-slate-500 font-black uppercase tracking-widest text-[10px]">Search an invoice number to start</p>
                    </div>
                )}
            </div>

            {/* Hidden Print Component */}
            <div style={{ display: 'none' }}>
                <DynamicInvoice
                    ref={componentRef}
                    printData={{ ...lastReturn, isReturn: true }}
                    companyProfile={companyProfile}
                    invoiceSettings={invoiceSettings}
                />
            </div>
        </div>
    );
}
