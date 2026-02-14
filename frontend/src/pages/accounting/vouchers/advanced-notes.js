import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiTrash2, FiSave, FiList, FiCalendar, FiPrinter, FiX, FiRefreshCw, FiChevronDown, FiAlertCircle } from 'react-icons/fi';
import ConfirmationModal from '@/components/ConfirmationModal';
import ProfessionalModal from '@/components/ProfessionalModal';
import VoucherPrint from '@/components/VoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function AdvancedNotes() {
    const { theme } = useTheme();
    const [ledgers, setLedgers] = useState([]);
    const [charges, setCharges] = useState([]);
    const [company, setCompany] = useState(null);
    const [activeTab, setActiveTab] = useState('create');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [printVoucher, setPrintVoucher] = useState(null);

    // Form State
    const [formData, setFormData] = useState({
        voucherType: 'DEBIT_NOTE', // DEBIT_NOTE or CREDIT_NOTE
        entryType: 'PURCHASE',    // SALES, PURCHASE, SALES_RETURN, PURCHASE_RETURN
        date: new Date().toISOString().split('T')[0],
        partyId: '',
        orgInvoiceNo: '',
        orgInvoiceDate: '',
        placeOfSupply: '',
        isReverseCharge: false,
        narration: ''
    });

    const [items, setItems] = useState([
        { otherChargeId: '', description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, totalAmount: 0 }
    ]);

    // History State
    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);

    useEffect(() => {
        fetchMasterData();
        fetchHistory();
    }, []);

    const fetchMasterData = async () => {
        try {
            const [ledgerRes, chargeRes, companyRes] = await Promise.all([
                api.get('/accounting/ledgers'),
                api.get('/other-charges'),
                api.get('/company')
            ]);
            setLedgers(ledgerRes.data);
            setCharges(chargeRes.data);
            setCompany(companyRes.data);
            if (companyRes.data?.state) {
                setFormData(prev => ({ ...prev, placeOfSupply: companyRes.data.state }));
            }
        } catch (err) {
            toast.error('Failed to load master data');
        }
    };

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/accounting/vouchers');
            // Filter only notes that have items (advanced notes)
            setVouchers(res.data.filter(v => ['DEBIT_NOTE', 'CREDIT_NOTE'].includes(v.voucherType)));
        } catch (err) {
            toast.error('Failed to load history');
        } finally {
            setLoading(false);
        }
    };

    const addItem = () => {
        setItems([...items, { otherChargeId: '', description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, totalAmount: 0 }]);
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
        item.totalAmount = item.amount + item.gstAmount;

        newItems[idx] = item;
        setItems(newItems);
    };

    const totalTaxable = items.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalGst = items.reduce((sum, item) => sum + (item.gstAmount || 0), 0);
    const totalAmount = items.reduce((sum, item) => sum + (item.totalAmount || 0), 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.partyId) return toast.error('Please select a party');
        if (items.some(i => !i.otherChargeId || !i.rate)) return toast.error('Please select charges and enter rates for all rows');

        setIsSubmitting(true);
        try {
            const res = await api.post('/accounting/vouchers/advanced-note', {
                ...formData,
                items
            });
            toast.success('Note Posted Successfully');
            setPrintVoucher(res.data);
            resetForm();
            setActiveTab('history');
            fetchHistory();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to post note');
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({
            voucherType: 'DEBIT_NOTE',
            entryType: 'PURCHASE',
            date: new Date().toISOString().split('T')[0],
            partyId: '',
            orgInvoiceNo: '',
            orgInvoiceDate: '',
            placeOfSupply: company?.state || '',
            isReverseCharge: false,
            narration: ''
        });
        setItems([{ otherChargeId: '', description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, totalAmount: 0 }]);
    };

    return (
        <div className="max-w-[1600px] mx-auto p-4 md:p-6 min-h-screen bg-slate-50/50 pb-20">
            {printVoucher && (
                <VoucherPrint voucher={printVoucher} onClose={() => setPrintVoucher(null)} />
            )}

            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-lg transform -rotate-1">
                            <FiBook className="text-white" size={20} />
                        </div>
                        Advanced Note Console
                    </h1>
                    <p className="text-slate-400 text-[10px] font-black mt-1 ml-13 uppercase tracking-widest">Debit/Credit Notes with Automated Tax Posting</p>
                </div>

                <div className="flex bg-white/80 backdrop-blur-sm p-1 rounded-xl border border-slate-200 shadow-sm w-fit h-fit">
                    <button
                        onClick={() => setActiveTab('create')}
                        className={`px-5 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'create' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-800'}`}
                    >
                        <FiPlus size={14} /> NEW NOTE
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-5 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'history' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-800'}`}
                    >
                        <FiList size={14} /> HISTORY
                    </button>
                </div>
            </header>

            {activeTab === 'create' ? (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Meta Grid */}
                        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 p-6 overflow-hidden relative">
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Note Type</label>
                                    <div className="flex p-1 bg-slate-50 border border-slate-200 rounded-xl h-[46px]">
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, voucherType: 'DEBIT_NOTE' })}
                                            className={`flex-1 rounded-lg text-[10px] font-black uppercase transition-all ${formData.voucherType === 'DEBIT_NOTE' ? 'bg-white text-indigo-600 shadow-sm border border-slate-100' : 'text-slate-400'}`}
                                        >
                                            Debit Note
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, voucherType: 'CREDIT_NOTE' })}
                                            className={`flex-1 rounded-lg text-[10px] font-black uppercase transition-all ${formData.voucherType === 'CREDIT_NOTE' ? 'bg-white text-indigo-600 shadow-sm border border-slate-100' : 'text-slate-400'}`}
                                        >
                                            Credit Note
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Entry Reversal Type</label>
                                    <select
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-xs font-black text-slate-700 uppercase"
                                        value={formData.entryType}
                                        onChange={(e) => setFormData({ ...formData, entryType: e.target.value })}
                                    >
                                        <option value="PURCHASE">Purchase (Debit Balance)</option>
                                        <option value="SALES">Sales (Credit Balance)</option>
                                        <option value="PURCHASE_RETURN">Purchase Return</option>
                                        <option value="SALES_RETURN">Sales Return</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Note Date</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-xs font-black text-slate-700"
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Party / Vendor</label>
                                    <SearchableSelect
                                        options={ledgers.map(l => ({ value: l.id, label: `${l.name} (${l.group?.name})` }))}
                                        value={formData.partyId}
                                        onChange={(val) => setFormData({ ...formData, partyId: val })}
                                        className="h-[46px]"
                                        placeholder="Select Party..."
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-6 pt-6 border-t border-slate-50">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Org. Invoice No</label>
                                    <input
                                        type="text"
                                        placeholder="EX: INV-2024-001"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-xs font-bold"
                                        value={formData.orgInvoiceNo}
                                        onChange={(e) => setFormData({ ...formData, orgInvoiceNo: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Org. Invoice Date</label>
                                    <input
                                        type="date"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-xs font-bold text-slate-700"
                                        value={formData.orgInvoiceDate}
                                        onChange={(e) => setFormData({ ...formData, orgInvoiceDate: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Place of Supply (State)</label>
                                    <input
                                        type="text"
                                        placeholder="EX: KERALA"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-xs font-bold uppercase"
                                        value={formData.placeOfSupply}
                                        onChange={(e) => setFormData({ ...formData, placeOfSupply: e.target.value })}
                                    />
                                </div>
                                <div className="flex items-center pt-6">
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${formData.isReverseCharge ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300 group-hover:border-indigo-400'}`}>
                                            {formData.isReverseCharge && <FiX className="text-white rotate-45" size={14} />}
                                        </div>
                                        <input
                                            type="checkbox"
                                            className="hidden"
                                            checked={formData.isReverseCharge}
                                            onChange={(e) => setFormData({ ...formData, isReverseCharge: e.target.checked })}
                                        />
                                        <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Reverse Charge Application</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-hidden">
                            <table className="w-full border-collapse">
                                <thead>
                                    <tr className="bg-slate-800">
                                        <th className="px-4 py-3 text-[9px] font-black text-white/60 uppercase tracking-widest text-left w-[30%]">Charge / Service Item</th>
                                        <th className="px-4 py-3 text-[9px] font-black text-white/60 uppercase tracking-widest text-center w-[12%]">HSN/SAC</th>
                                        <th className="px-4 py-3 text-[9px] font-black text-white/60 uppercase tracking-widest text-right w-[8%]">Qty</th>
                                        <th className="px-4 py-3 text-[9px] font-black text-white/60 uppercase tracking-widest text-right w-[12%]">Rate (₹)</th>
                                        <th className="px-4 py-3 text-[9px] font-black text-white/60 uppercase tracking-widest text-right w-[12%]">GST %</th>
                                        <th className="px-4 py-3 text-[9px] font-black text-white/60 uppercase tracking-widest text-right w-[12%]">Total (₹)</th>
                                        <th className="px-4 py-3 text-center w-[5%]">
                                            <FiTrash2 className="mx-auto" />
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {items.map((item, idx) => (
                                        <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                                            <td className="p-2">
                                                <SearchableSelect
                                                    options={charges.map(c => ({ value: c.id, label: `${c.name} (${c.hsnCode || 'No HSN'})` }))}
                                                    value={item.otherChargeId}
                                                    onChange={(val) => updateItem(idx, 'otherChargeId', val)}
                                                    variant="grid"
                                                    placeholder="Search Master..."
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input
                                                    className="w-full bg-transparent border-0 text-center text-[10px] font-bold text-slate-500 focus:ring-0"
                                                    value={item.hsnCode} readOnly
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input
                                                    type="number"
                                                    className="w-full bg-slate-50/50 border border-transparent group-hover:border-slate-200 rounded px-2 py-1.5 text-right text-xs font-bold focus:ring-1 focus:ring-indigo-500 focus:bg-white outline-none"
                                                    value={item.quantity}
                                                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-full bg-slate-50/50 border border-transparent group-hover:border-slate-200 rounded px-2 py-1.5 text-right text-xs font-black text-indigo-700 focus:ring-1 focus:ring-indigo-500 focus:bg-white outline-none tabular-nums"
                                                    value={item.rate}
                                                    onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <div className="flex items-center justify-end gap-1 px-2 text-xs font-bold text-slate-400">
                                                    {item.gstPercent}%
                                                </div>
                                            </td>
                                            <td className="p-2 bg-indigo-50/20">
                                                <div className="text-right text-xs font-black text-slate-900 tabular-nums pr-2">
                                                    {item.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </div>
                                            </td>
                                            <td className="p-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => removeItem(idx)}
                                                    className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                                                >
                                                    <FiTrash2 size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50 border-t border-slate-200">
                                        <td colSpan="3" className="p-4">
                                            <button
                                                type="button"
                                                onClick={addItem}
                                                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:bg-slate-100 transition-all flex items-center gap-2 shadow-sm"
                                            >
                                                <FiPlus /> Add Line Entry
                                            </button>
                                        </td>
                                        <td colSpan="4" className="p-4 bg-white">
                                            <div className="max-w-[300px] ml-auto space-y-2">
                                                <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400">
                                                    <span>Taxable Amount</span>
                                                    <span className="text-slate-900 tabular-nums">₹{totalTaxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400">
                                                    <span>GST Amount ({company?.state === formData.placeOfSupply ? 'CGST+SGST' : 'IGST'})</span>
                                                    <span className="text-slate-900 tabular-nums">₹{totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                                                    <span className="text-xs font-black uppercase tracking-widest text-slate-800">Final Note Total</span>
                                                    <span className="text-lg font-black text-indigo-600 tabular-nums">₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Footer Section */}
                        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 p-6">
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Narration / Detailed Remarks</label>
                            <textarea
                                rows="3"
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-xs font-medium text-slate-700 italic"
                                placeholder="Enter detailed reason for this adjustment..."
                                value={formData.narration}
                                onChange={(e) => setFormData({ ...formData, narration: e.target.value })}
                            ></textarea>

                            <div className="flex items-center justify-between mt-8 pt-8 border-t border-slate-50">
                                <div className="flex items-center gap-2 text-red-500">
                                    <FiAlertCircle size={14} />
                                    <span className="text-[9px] font-black uppercase tracking-widest">Postings will immediately affect party and tax ledgers</span>
                                </div>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="px-10 py-4 rounded-xl bg-indigo-600 text-white font-black text-xs uppercase tracking-widest shadow-lg hover:shadow-indigo-600/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3"
                                >
                                    <FiSave size={18} />
                                    {isSubmitting ? 'PROCESSING REGISTRY...' : 'POST ADVANCED NOTE'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100">
                                    <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-[12%]">Date</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-[12%]">Voucher No</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-[30%]">Party / Account</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-[15%]">Entry Type</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right w-[15%]">Amount</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center w-[16%]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-12 text-center">
                                            <FiRefreshCw className="animate-spin mx-auto text-indigo-600 mb-2" size={24} />
                                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Querying History Registry...</p>
                                        </td>
                                    </tr>
                                ) : vouchers.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-20 text-center">
                                            <FiBook className="mx-auto text-slate-200 mb-4" size={48} />
                                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest">No advanced notes found in history</p>
                                        </td>
                                    </tr>
                                ) : (
                                    vouchers.map(v => (
                                        <tr key={v.id} className="hover:bg-indigo-50/30 transition-colors">
                                            <td className="px-6 py-4 text-xs font-bold text-slate-500">
                                                {new Date(v.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight ${v.voucherType === 'DEBIT_NOTE' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                    {v.voucherNumber}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-black text-slate-800 uppercase tracking-tight">
                                                        {v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.debitLedger?.name ||
                                                            v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.creditLedger?.name || 'Unknown Party'}
                                                    </span>
                                                    <span className="text-[9px] font-bold text-slate-400 italic">REF: {v.reference || 'N/A'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{v.entryType || 'MANUAL'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="text-xs font-black text-slate-900 tabular-nums">₹{parseFloat(v.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => setPrintVoucher(v)}
                                                        className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all shadow-sm"
                                                        title="Print Detailed Note"
                                                    >
                                                        <FiPrinter size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setDeleteId(v.id);
                                                            setIsDeleteModalOpen(true);
                                                        }}
                                                        className="p-2 rounded-lg bg-red-50 text-red-400 hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                                        title="Void Transaction"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirm={async () => {
                    try {
                        await api.delete(`/accounting/vouchers/${deleteId}`);
                        toast.success('Voucher Voided Successfully');
                        fetchHistory();
                    } catch (err) {
                        toast.error('Failed to void voucher');
                    } finally {
                        setIsDeleteModalOpen(false);
                    }
                }}
                title="Void Advanced Note?"
                message="This action will permanently reverse all ledger entries associated with this advanced note. This cannot be undone."
            />
        </div>
    );
}
