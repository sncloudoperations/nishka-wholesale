import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiTrash2, FiSave, FiList, FiCalendar, FiPrinter, FiX, FiRefreshCw, FiChevronDown, FiAlertCircle, FiEye } from 'react-icons/fi';
import ConfirmationModal from '@/components/ConfirmationModal';
import ProfessionalModal from '@/components/ProfessionalModal';
import VoucherPrint from '@/components/VoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function VendorInvoice() {
    const { theme } = useTheme();
    const [ledgers, setLedgers] = useState([]);
    const [charges, setCharges] = useState([]);
    const [tdsRules, setTdsRules] = useState([]);
    const [company, setCompany] = useState(null);
    const [activeTab, setActiveTab] = useState('create');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [printVoucher, setPrintVoucher] = useState(null);
    const [autoPrint, setAutoPrint] = useState(true);

    // Form State
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        partyId: '',
        orgInvoiceNo: '',
        orgInvoiceDate: '',
        placeOfSupply: '',
        narration: '',
        partyAddress: '',
        partyGstin: '',
        pinCode: '',
        paymentMode: 'CASH',
        paymentRef: '',
        isInterstate: false
    });

    const [items, setItems] = useState([
        { description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 5, gstAmount: 0, tdsId: '', tdsRate: 0, tdsAmount: 0, totalAmount: 0, otherChargeId: '', ledgerId: '' }
    ]);

    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);
    const [suppliers, setSuppliers] = useState([]);

    // Filter State
    const [filters, setFilters] = useState({
        search: '',
        startDate: '',
        endDate: ''
    });

    useEffect(() => {
        fetchMasterData();
        fetchHistory();
    }, []);

    const fetchMasterData = async () => {
        try {
            // Use sequential or more explicit fetching to avoid index mismatch
            const ledgers = await api.get('/accounting/ledgers').then(res => res.data).catch(() => []);
            const charges = await api.get('/other-charges').then(res => res.data).catch(() => []);
            const tds = await api.get('/tds').then(res => res.data).catch(() => []);
            const companyData = await api.get('/company').then(res => res.data).catch(() => null);
            const supplierData = await api.get('/suppliers').then(res => res.data).catch(() => []);

            setLedgers(ledgers);
            setCharges(charges);
            setTdsRules(tds.filter(rule => rule.isActive));
            setCompany(companyData);
            setSuppliers(Array.isArray(supplierData) ? supplierData : []);

            if (companyData?.state) {
                setFormData(prev => ({ ...prev, placeOfSupply: companyData.state }));
            }
        } catch (err) {
            console.error('Master data load error:', err);
            toast.error('Failed to load master data');
        }
    };

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/accounting/vouchers');
            // Filter only Vendor Invoices
            setVouchers(res.data.filter(v => v.voucherType === 'VENDOR_INVOICE'));
        } catch (err) {
            toast.error('Failed to load history');
        } finally {
            setLoading(false);
        }
    };

    const addItem = () => {
        setItems([...items, { description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 5, gstAmount: 0, tdsId: '', tdsRate: 0, tdsAmount: 0, totalAmount: 0, otherChargeId: '', ledgerId: '' }]);
    };

    const removeItem = (idx) => {
        if (items.length > 1) setItems(items.filter((_, i) => i !== idx));
    };

    const updateItem = (idx, field, value) => {
        const newItems = [...items];
        const item = { ...newItems[idx] };

        if (field === 'otherChargeId') {
            const charge = charges.find(c => c.id == value);
            if (charge) {
                item.otherChargeId = value;
                item.description = charge.name;
                item.hsnCode = charge.hsnCode || '';
                item.gstPercent = parseFloat(charge.gstPercent) || 0;
                item.rate = parseFloat(charge.defaultRate) || 0;
                item.ledgerId = charge.ledgerId || '';
            }
        } else {
            item[field] = value;
        }

        // Calculations
        const qty = parseFloat(item.quantity) || 0;
        const rate = parseFloat(item.rate) || 0;
        const gstP = parseFloat(item.gstPercent) || 0;

        item.amount = qty * rate;
        item.gstAmount = (item.amount * gstP) / 100;

        // Row-Level TDS Calculation
        if (field === 'tdsId' || field === 'quantity' || field === 'rate' || field === 'amount') {
            const rule = tdsRules.find(r => r.id == item.tdsId);
            if (rule) {
                item.tdsRate = formData.partyGstin ? rule.rateWithPan : rule.rateWithoutPan;
                item.tdsAmount = (item.amount * item.tdsRate) / 100;
            } else {
                item.tdsRate = 0;
                item.tdsAmount = 0;
            }
        }

        item.totalAmount = item.amount + item.gstAmount;

        newItems[idx] = item;
        setItems(newItems);
    };

    const totalTaxable = items.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalGst = items.reduce((sum, item) => sum + (item.gstAmount || 0), 0);
    const totalBillAmount = items.reduce((sum, item) => sum + (item.totalAmount || 0), 0);
    const totalTdsAmount = items.reduce((sum, item) => sum + (item.tdsAmount || 0), 0);

    const netPayable = totalBillAmount - totalTdsAmount;

    const filteredVouchers = vouchers.filter(v => {
        const matchesSearch = !filters.search ||
            v.voucherNumber.toLowerCase().includes(filters.search.toLowerCase()) ||
            v.narration?.toLowerCase().includes(filters.search.toLowerCase()) ||
            v.entries.some(e =>
                (e.debitLedger?.name || '').toLowerCase().includes(filters.search.toLowerCase()) ||
                (e.creditLedger?.name || '').toLowerCase().includes(filters.search.toLowerCase())
            );

        const voucherDate = new Date(v.date);
        const matchesStartDate = !filters.startDate || voucherDate >= new Date(filters.startDate);
        const matchesEndDate = !filters.endDate || voucherDate <= new Date(filters.endDate);

        return matchesSearch && matchesStartDate && matchesEndDate;
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.partyId) return toast.error('Please select a vendor');
        if (items.some(i => !i.description || !i.rate)) return toast.error('Please enter description and rate for all rows');

        setIsSubmitting(true);
        try {
            const res = await api.post('/accounting/vouchers/vendor-invoice', {
                ...formData,
                items
            });
            toast.success('Vendor Invoice Posted Successfully');
            setAutoPrint(true);
            setPrintVoucher(res.data);
            resetForm();
            setActiveTab('history');
            fetchHistory();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to post invoice');
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({
            date: new Date().toISOString().split('T')[0],
            partyId: '',
            orgInvoiceNo: '',
            orgInvoiceDate: '',
            placeOfSupply: company?.state || '',
            narration: '',
            partyAddress: '',
            partyGstin: '',
            pinCode: '',
            paymentMode: 'CASH',
            paymentRef: '',
            isInterstate: false
        });
        setItems([{ description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 5, gstAmount: 0, tdsId: '', tdsRate: 0, tdsAmount: 0, totalAmount: 0, otherChargeId: '', ledgerId: '' }]);
    };

    const handleDelete = async () => {
        try {
            await api.delete(`/accounting/vouchers/${deleteId}`);
            toast.success('Invoice Deleted');
            fetchHistory();
        } catch (err) {
            toast.error('Failed to delete invoice');
        } finally {
            setIsDeleteModalOpen(false);
            setDeleteId(null);
        }
    };

    const handleVendorChange = (id) => {
        const vendor = suppliers.find(s => s.id == id);
        if (vendor) {
            // Robust state comparison
            const vState = (vendor.state || '').trim().toUpperCase();
            const companyState = (company?.state || '').trim().toUpperCase();

            // Only auto-toggle if both states are known
            const isInter = vState && companyState ? (vState !== companyState) : formData.isInterstate;

            setFormData(prev => ({
                ...prev,
                partyId: id,
                partyAddress: vendor.address || '',
                partyGstin: vendor.gstNumber || '',
                placeOfSupply: vendor.state || company?.state || '',
                isInterstate: isInter
            }));

            // Update items if needed? Usually no, but let's keep it simple.
        } else {
            setFormData(prev => ({ ...prev, partyId: id }));
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/50 p-4 md:p-8">
            {/* Header */}
            <div className="w-full mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-800 tracking-tight flex items-center gap-3">
                        <div className="p-2.5 rounded-2xl shadow-xl transform -rotate-1" style={{ backgroundColor: theme.primaryColor, shadowColor: `${theme.primaryColor}20` }}>
                            <FiBook className="text-white" size={24} />
                        </div>
                        VENDOR INVOICING
                    </h1>
                    <p className="text-slate-500 text-[11px] font-semibold mt-1 ml-14 uppercase tracking-wider">Record expense and service bills from vendors</p>
                </div>

                <div className="flex bg-white/80 backdrop-blur-sm p-1 rounded-xl border border-slate-200 shadow-sm w-fit">
                    <button
                        onClick={() => setActiveTab('create')}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider transition-all ${activeTab === 'create' ? 'text-white shadow-md' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
                        style={activeTab === 'create' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        <FiPlus /> NEW INVOICE
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider transition-all ${activeTab === 'history' ? 'text-white shadow-md' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
                        style={activeTab === 'history' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        <FiList /> HISTORY
                    </button>
                </div>
            </div>

            <div className="w-full">
                {activeTab === 'create' ? (
                    <form onSubmit={handleSubmit} className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Basic Details */}
                        <div className="bg-white rounded-xl p-6 md:p-8 shadow-md border border-slate-200">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                <SearchableSelect
                                    label="VENDOR / SUPPLIER"
                                    options={suppliers.map(s => ({ value: s.id, label: `${s.name} (${s.phone || 'N/A'})` }))}
                                    value={formData.partyId}
                                    onChange={(val) => handleVendorChange(val)}
                                    placeholder="Search vendor..."
                                    className="md:col-span-2 text-[11px] font-semibold uppercase"
                                    required
                                    icon={<FiPlus style={{ color: theme.primaryColor }} />}
                                />

                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                        <FiCalendar style={{ color: theme.primaryColor }} /> DATE
                                    </label>
                                    <input
                                        type="date"
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 transition-all outline-none"
                                        style={{ '--tw-ring-color': `${theme.primaryColor}30` }}
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                        <FiBook style={{ color: theme.primaryColor }} /> BILL NUMBER
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.orgInvoiceNo}
                                        onChange={(e) => setFormData({ ...formData, orgInvoiceNo: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 transition-all placeholder:text-slate-300 outline-none"
                                        style={{ '--tw-ring-color': `${theme.primaryColor}30` }}
                                        placeholder="E.G. BILL/123"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1">INTERSTATE INVOICE</label>
                                    <div
                                        onClick={() => setFormData({ ...formData, isInterstate: !formData.isInterstate })}
                                        className={`w-full bg-slate-50 rounded-xl px-5 py-3.5 flex items-center justify-between cursor-pointer transition-all border-2 ${formData.isInterstate ? 'border-emerald-500 bg-emerald-50/30' : 'border-transparent bg-slate-100'}`}
                                    >
                                        <span className={`text-[11px] font-semibold uppercase ${formData.isInterstate ? 'text-emerald-700' : 'text-slate-400'}`}>
                                            {formData.isInterstate ? 'YES (IGST)' : 'NO (CGST+SGST)'}
                                        </span>
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${formData.isInterstate ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'}`}>
                                            {formData.isInterstate && <div className="w-2 h-2 rounded-full bg-white" />}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-6">
                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1">GSTIN</label>
                                    <input
                                        type="text"
                                        value={formData.partyGstin}
                                        onChange={(e) => setFormData({ ...formData, partyGstin: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 focus:ring-indigo-500/20 transition-all outline-none"
                                        placeholder="PARTY GSTIN"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1">ADDRESS</label>
                                    <input
                                        type="text"
                                        value={formData.partyAddress}
                                        onChange={(e) => setFormData({ ...formData, partyAddress: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 focus:ring-indigo-500/20 transition-all outline-none"
                                        placeholder="VENDOR ADDRESS"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1">PAYMENT MODE</label>
                                    <select
                                        value={formData.paymentMode}
                                        onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 transition-all outline-none"
                                        style={{ '--tw-ring-color': `${theme.primaryColor}30` }}
                                    >
                                        <option value="CASH">CASH</option>
                                        <option value="BANK">BANK / CHEQUE</option>
                                        <option value="UPI">UPI / ONLINE</option>
                                        <option value="CREDIT">CREDIT (PAY LATER)</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1">PAYMENT REF / ACC NO</label>
                                    <input
                                        type="text"
                                        value={formData.paymentRef}
                                        onChange={(e) => setFormData({ ...formData, paymentRef: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 transition-all outline-none"
                                        style={{ '--tw-ring-color': `${theme.primaryColor}30` }}
                                        placeholder="ACC NO / REFERENCE"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Charges Table */}
                        <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
                            <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/30">
                                <h3 className="text-[11px] font-semibold text-slate-700 flex items-center gap-2 uppercase tracking-wider">
                                    <div className="w-2 h-2 rounded-full bg-primary"></div>
                                    BILL ITEMS
                                </h3>
                                <button
                                    type="button"
                                    onClick={addItem}
                                    className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest px-4 py-2 rounded-lg transition-all hover:scale-105 active:scale-95"
                                    style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}10` }}
                                >
                                    <FiPlus /> ADD ITEM
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-primary-dark">
                                        <tr className="border-b border-white/10">
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest">Description / Service</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-20">HSN</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-16 text-center">Qty</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-28 text-center">Rate</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-16 text-center">GST%</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-40">Posting Ledger</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-24">TDS Sec</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-36 text-right">Row Total</th>
                                            <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest w-10"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {items.map((item, idx) => (
                                            <tr key={idx} className="group hover:bg-slate-50/50 transition-all duration-300">
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <div className="flex flex-col gap-1.5">
                                                        <select
                                                            value={item.otherChargeId}
                                                            onChange={(e) => updateItem(idx, 'otherChargeId', e.target.value)}
                                                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-slate-800 uppercase focus:ring-2 focus:ring-indigo-500/10 outline-none"
                                                        >
                                                            <option value="">-- PREDEFINED SERVICES --</option>
                                                            {charges.map(c => (
                                                                <option key={c.id} value={c.id}>{c.name}</option>
                                                            ))}
                                                        </select>
                                                        <input
                                                            type="text"
                                                            value={item.description}
                                                            onChange={(e) => updateItem(idx, 'description', e.target.value)}
                                                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-slate-600 uppercase focus:border-indigo-400 transition-all outline-none"
                                                            placeholder="MANUAL DESCRIPTION..."
                                                        />
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <input
                                                        type="text"
                                                        value={item.hsnCode}
                                                        onChange={(e) => updateItem(idx, 'hsnCode', e.target.value)}
                                                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-center text-slate-700 outline-none"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        value={item.quantity}
                                                        onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-center text-slate-700 outline-none"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        value={item.rate}
                                                        onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                                                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-center text-slate-700 outline-none"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        value={item.gstPercent}
                                                        onChange={(e) => updateItem(idx, 'gstPercent', e.target.value)}
                                                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-center text-slate-700 outline-none"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <select
                                                        value={item.ledgerId}
                                                        onChange={(e) => updateItem(idx, 'ledgerId', e.target.value)}
                                                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-indigo-700 uppercase outline-none"
                                                    >
                                                        <option value="">SELECT LEDGER...</option>
                                                        {ledgers.map(l => (
                                                            <option key={l.id} value={l.id}>{l.name}</option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="px-4 py-3 border-r border-slate-100">
                                                    <select
                                                        value={item.tdsId}
                                                        onChange={(e) => updateItem(idx, 'tdsId', e.target.value)}
                                                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-700 uppercase outline-none"
                                                    >
                                                        <option value="">N/A</option>
                                                        {tdsRules.map(r => (
                                                            <option key={r.id} value={r.id}>{r.sectionCode}</option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="px-4 py-3 text-right bg-slate-50/50">
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-[11px] font-semibold text-slate-900 tabular-nums uppercase">₹{item.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        <div className="flex gap-1.5">
                                                            <span className="text-[9px] font-semibold text-slate-400 tabular-nums uppercase">Tax: ₹{item.gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                            {item.tdsAmount > 0 && <span className="text-[9px] font-semibold text-red-500 tabular-nums uppercase">TDS: ₹{item.tdsAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-2 py-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => removeItem(idx)}
                                                        className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                                        disabled={items.length === 1}
                                                    >
                                                        <FiTrash2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="bg-slate-50/50 p-6 flex justify-end">
                                <div className="w-full md:w-80 space-y-3">
                                    <div className="flex justify-between text-[11px] font-semibold">
                                        <span className="text-slate-500 uppercase tracking-wider">Sub Total</span>
                                        <span className="text-slate-700 tabular-nums">₹{totalTaxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    {formData.isInterstate ? (
                                        <div className="flex justify-between text-[11px] font-semibold border-b border-slate-100 pb-2">
                                            <span className="text-slate-500 uppercase tracking-wider">IGST Amount</span>
                                            <span className="tabular-nums font-bold" style={{ color: theme.primaryColor }}>₹{totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="flex justify-between text-[11px] font-semibold pb-1">
                                                <span className="text-slate-500 uppercase tracking-wider">CGST Amount</span>
                                                <span className="tabular-nums font-bold" style={{ color: theme.primaryColor }}>₹{(totalGst / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                            </div>
                                            <div className="flex justify-between text-[11px] font-semibold border-b border-slate-100 pb-2">
                                                <span className="text-slate-500 uppercase tracking-wider">SGST Amount</span>
                                                <span className="tabular-nums font-bold" style={{ color: theme.primaryColor }}>₹{(totalGst / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                            </div>
                                        </>
                                    )}
                                    <div className="flex justify-between text-[11px] font-semibold pt-1">
                                        <span className="text-red-500 uppercase tracking-wider">Total TDS Deduction</span>
                                        <span className="font-bold text-red-500 tabular-nums">- ₹{totalTdsAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="pt-3 border-t-2 border-slate-200 flex justify-between">
                                        <span className="font-semibold text-slate-800 uppercase tracking-widest text-base">Net Payable</span>
                                        <span className="font-semibold text-xl tabular-nums" style={{ color: theme.primaryColor }}>₹{netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Narration & Actions */}
                        <div className="flex flex-col md:flex-row items-start gap-6">
                            <div className="flex-1 w-full bg-white rounded-xl p-6 shadow-md border border-slate-200">
                                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1 block mb-2">Narration / Remarks</label>
                                <textarea
                                    value={formData.narration}
                                    onChange={(e) => setFormData({ ...formData, narration: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-4 text-slate-700 text-[11px] font-semibold uppercase focus:ring-2 focus:ring-indigo-500/20 transition-all min-h-[100px] outline-none"
                                    placeholder="ENTER ANY ADDITIONAL DETAILS HERE..."
                                ></textarea>
                            </div>
                            <div className="w-full md:w-64 space-y-4">
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="w-full text-white font-semibold uppercase tracking-widest py-5 rounded-xl shadow-lg flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    <FiSave size={20} />
                                    {isSubmitting ? 'POSTING...' : 'POST INVOICE'}
                                </button>
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="w-full bg-white hover:bg-slate-50 text-slate-500 font-semibold uppercase tracking-widest py-5 rounded-xl border border-slate-200 transition-all active:scale-95"
                                >
                                    RESET FORM
                                </button>
                            </div>
                        </div>
                    </form>
                ) : (
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Filters */}
                        <div className="bg-white rounded-xl p-6 shadow-md border border-slate-200 mb-6 flex flex-wrap gap-4 items-end">
                            <div className="flex-grow">
                                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1 block mb-2">SEARCH INVOICES</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="VOUCHER #, OR VENDOR NAME..."
                                        value={filters.search}
                                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-slate-700 text-[11px] font-semibold uppercase outline-none focus:ring-2 focus:ring-indigo-500/20"
                                    />
                                </div>
                            </div>
                            <div className="w-48">
                                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1 block mb-2">START DATE</label>
                                <input
                                    type="date"
                                    value={filters.startDate}
                                    onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3 text-[11px] font-semibold uppercase outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />
                            </div>
                            <div className="w-48">
                                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest ml-1 block mb-2">END DATE</label>
                                <input
                                    type="date"
                                    value={filters.endDate}
                                    onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-5 py-3 text-[11px] font-semibold uppercase outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />
                            </div>
                            <button
                                onClick={fetchHistory}
                                className="bg-slate-100 hover:bg-slate-200 text-slate-600 p-3.5 rounded-lg transition-all border border-slate-200 shadow-sm"
                                title="Refresh History"
                            >
                                <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                            </button>
                        </div>

                        {/* History Table */}
                        <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200">
                                            <th className="px-6 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-widest">VOUCHER DETAILS</th>
                                            <th className="px-6 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-widest">BRANCH</th>
                                            <th className="px-6 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-widest">REFERENCE</th>
                                            <th className="px-6 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-widest text-right">AMOUNT</th>
                                            <th className="px-6 py-5 text-[11px] font-semibold text-slate-500 uppercase tracking-widest text-center">ACTIONS</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredVouchers.map((v) => (
                                            <tr key={v.id} className="group hover:bg-slate-50/50 transition-all duration-300">
                                                <td className="px-6 py-5">
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] font-semibold text-slate-800 uppercase">{v.voucherNumber}</span>
                                                        <span className="text-[11px] font-semibold text-slate-400 uppercase">{new Date(v.date).toLocaleDateString('en-GB')}</span>
                                                        <span className="text-[11px] font-semibold mt-1 uppercase tracking-tight truncate max-w-[250px] p-1 bg-slate-50 rounded italic" style={{ color: theme.primaryColor }}>{v.narration || 'NO NARRATION'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <span className="text-[11px] font-semibold text-slate-700 uppercase">{v.branch?.name || '-'}</span>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] font-semibold text-slate-600 uppercase">{v.orgInvoiceNo || '-'}</span>
                                                        <span className="text-[11px] font-semibold text-slate-400 uppercase">BILL REF</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5 text-right">
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-base font-semibold text-slate-800 tabular-nums uppercase">₹{parseFloat(v.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        <span className="text-[11px] font-semibold text-emerald-500 uppercase tracking-wider">Posted</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5 text-center">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => { setAutoPrint(false); setPrintVoucher(v); }}
                                                            className="p-2.5 rounded-lg hover:text-white transition-all shadow-sm border border-slate-100"
                                                            style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}10` }}
                                                            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.primaryColor; e.currentTarget.style.color = 'white'; }}
                                                            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = `${theme.primaryColor}10`; e.currentTarget.style.color = theme.primaryColor; }}
                                                            title="View / Details"
                                                        >
                                                            <FiEye size={18} />
                                                        </button>
                                                        <button
                                                            onClick={() => { setAutoPrint(true); setPrintVoucher(v); }}
                                                            className="p-2.5 bg-slate-50 text-slate-600 rounded-lg border border-slate-200 hover:bg-slate-800 hover:text-white transition-all shadow-sm"
                                                            title="Direct Print"
                                                        >
                                                            <FiPrinter size={18} />
                                                        </button>
                                                        <button
                                                            onClick={() => { setDeleteId(v.id); setIsDeleteModalOpen(true); }}
                                                            className="p-2.5 bg-red-50 text-red-500 rounded-lg border border-red-100 hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                                            title="Delete"
                                                        >
                                                            <FiTrash2 size={18} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        {filteredVouchers.length === 0 && (
                                            <tr>
                                                <td colSpan="5" className="px-6 py-20 text-center">
                                                    <div className="flex flex-col items-center justify-center text-slate-300">
                                                        <FiAlertCircle size={48} className="mb-4 opacity-20" />
                                                        <p className="text-lg font-semibold uppercase tracking-widest opacity-30">No invoices found</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Print Component */}
            {printVoucher && (
                <VoucherPrint
                    voucher={printVoucher}
                    autoPrint={autoPrint}
                    onClose={() => setPrintVoucher(null)}
                />
            )}

            {/* Modals */}
            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirm={handleDelete}
                title="Delete Vendor Invoice?"
                message="This will permanently remove this record from the accounts ledger."
            />
        </div>
    );
}
