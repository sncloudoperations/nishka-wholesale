import { useState, useEffect } from 'react';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiTrash2, FiSave, FiList, FiCalendar, FiShoppingCart, FiX, FiCheckSquare, FiPrinter } from 'react-icons/fi';
import ConfirmationModal from '@/components/ConfirmationModal';
import ProfessionalModal from '@/components/ProfessionalModal';
import VoucherPrint from '@/components/VoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';

export default function DebitCreditNoteEntry() {
    const { theme } = useTheme();
    const [ledgers, setLedgers] = useState([]);
    const [charges, setCharges] = useState([]);
    const [company, setCompany] = useState(null);
    const [activeTab, setActiveTab] = useState('create');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [printVoucher, setPrintVoucher] = useState(null);

    // Form State
    const [formData, setFormData] = useState({
        voucherType: 'DEBIT_NOTE',
        entryType: 'PURCHASE',
        date: new Date().toISOString().split('T')[0],
        partyId: '',
        orgInvoiceNo: '',
        orgInvoiceDate: '',
        placeOfSupply: '',
        isReverseCharge: false,
        narration: '',
        pinCode: '',
        partyAddress: '',
        partyGstin: ''
    });

    // Temp Item State
    const [tempItem, setTempItem] = useState({
        otherChargeId: '',
        description: '',
        hsnCode: '',
        amount: '',
        gstPercent: 0,
        totalAmount: 0,
        ledgerId: ''
    });

    const [items, setItems] = useState([]);

    // History State
    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);
    const [parties, setParties] = useState({ customers: [], suppliers: [] });

    useEffect(() => {
        fetchMasterData();
        fetchHistory();
    }, []);

    const fetchMasterData = async () => {
        try {
            const [ledgerRes, chargeRes, companyRes, custRes, suppRes] = await Promise.all([
                api.get('/accounting/ledgers'),
                api.get('/other-charges'),
                api.get('/company'),
                api.get('/customers'),
                api.get('/suppliers')
            ]);
            setLedgers(ledgerRes.data);
            setCharges(chargeRes.data);
            setCompany(companyRes.data);
            setParties({ customers: custRes.data, suppliers: suppRes.data });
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
            setVouchers(res.data.filter(v => ['DEBIT_NOTE', 'CREDIT_NOTE'].includes(v.voucherType)));
        } catch (err) {
            toast.error('Failed to load history');
        } finally {
            setLoading(false);
        }
    };

    const handleTempItemChange = (field, value) => {
        const updated = { ...tempItem, [field]: value };

        if (field === 'otherChargeId') {
            const charge = charges.find(c => c.id == value);
            if (charge) {
                updated.description = charge.name;
                updated.hsnCode = charge.hsnCode || '';
                updated.gstPercent = parseFloat(charge.gstPercent) || 0;
                updated.ledgerId = charge.ledgerId || '';
            }
        }

        const amt = parseFloat(updated.amount) || 0;
        const gst = parseFloat(updated.gstPercent) || 0;
        updated.totalAmount = amt + (amt * gst / 100);

        setTempItem(updated);
    };

    const addItemToGrid = () => {
        if (!tempItem.otherChargeId || !tempItem.amount) {
            toast.error('Please select an item and enter amount');
            return;
        }

        const amt = parseFloat(tempItem.amount);
        const gstP = parseFloat(tempItem.gstPercent);
        const gstAmt = (amt * gstP) / 100;

        setItems([...items, {
            ...tempItem,
            amount: amt,
            gstAmount: gstAmt,
            totalAmount: amt + gstAmt
        }]);

        // Reset temp item
        setTempItem({
            otherChargeId: '',
            description: '',
            hsnCode: '',
            amount: '',
            gstPercent: 0,
            totalAmount: 0,
            ledgerId: ''
        });
    };

    const removeItem = (idx) => {
        setItems(items.filter((_, i) => i !== idx));
    };

    const totalGrandAmount = items.reduce((sum, item) => sum + item.totalAmount, 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.partyId) return toast.error('Please select a supplier');
        if (items.length === 0) return toast.error('Please add at least one item');

        setIsSubmitting(true);
        try {
            const res = await api.post('/accounting/vouchers/advanced-note', {
                ...formData,
                items: items.map(i => ({
                    ...i,
                    quantity: 1, // Default for other charges in this simplified view
                    rate: i.amount
                }))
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
            narration: '',
            pinCode: '',
            partyAddress: '',
            partyGstin: ''
        });
        setItems([]);
    };

    const selectedParty = ledgers.find(l => l.id == formData.partyId);

    return (
        <div className="max-w-[1600px] mx-auto p-2 bg-white min-h-screen text-[#003f5c]">
            {printVoucher && (
                <VoucherPrint voucher={printVoucher} onClose={() => setPrintVoucher(null)} />
            )}

            <header className="flex justify-between items-center mb-6 px-6 py-4 bg-white rounded-2xl shadow-sm border border-slate-200/60 transition-all duration-300">
                <div className="flex items-center gap-4">
                    <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transform -rotate-1 transition-transform hover:rotate-0"
                        style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || theme.primaryColor}dd)` }}
                    >
                        <FiBook className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase">Debit & Credit Note</h1>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-0.5">Voucher Entry Control</p>
                    </div>
                </div>
                <div className="flex bg-slate-100/80 backdrop-blur-sm p-1.5 rounded-xl border border-slate-200 shadow-inner">
                    <button
                        onClick={() => setActiveTab('create')}
                        className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center gap-2 ${activeTab === 'create' ? 'bg-white text-indigo-600 shadow-md border border-slate-200' : 'text-slate-400 hover:text-slate-600'}`}
                        style={activeTab === 'create' ? { color: theme.primaryColor, borderColor: `${theme.primaryColor}22` } : {}}
                    >
                        <FiPlus size={14} /> ENTRY
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center gap-2 ${activeTab === 'history' ? 'bg-white text-indigo-600 shadow-md border border-slate-200' : 'text-slate-400 hover:text-slate-600'}`}
                        style={activeTab === 'history' ? { color: theme.primaryColor, borderColor: `${theme.primaryColor}22` } : {}}
                    >
                        <FiList size={14} /> HISTORY
                    </button>
                </div>
            </header>

            {activeTab === 'create' ? (
                <div className="px-4">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Reference Image Layout - Row 1 */}
                        <div className="grid grid-cols-4 gap-6 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-1" style={{ background: theme.primaryColor }}></div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Party / Vendor</label>
                                <SearchableSelect
                                    options={ledgers.map(l => ({ value: l.id, label: `${l.name} (${l.group?.name || 'Ledger'})` }))}
                                    value={formData.partyId}
                                    onChange={(val) => {
                                        const ledger = ledgers.find(l => l.id == val);
                                        let extra = { partyId: val, partyAddress: '', partyGstin: '', pinCode: '' };

                                        if (ledger) {
                                            const match = parties.customers.find(c => c.name === ledger.name) ||
                                                parties.suppliers.find(s => s.name === ledger.name);
                                            if (match) {
                                                extra.partyAddress = match.address || '';
                                                extra.partyGstin = (match.gstNumber || match.gstin) || '';
                                                extra.pinCode = match.pincode || '';
                                            }
                                        }
                                        setFormData(prev => ({ ...prev, ...extra }));
                                    }}
                                    placeholder="Select Party..."
                                    className="h-[42px] text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Entry Date</label>
                                <input
                                    type="date"
                                    className="w-full h-[42px] px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Reverse Charge</label>
                                <select
                                    className="w-full h-[42px] px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                    value={formData.isReverseCharge ? 'Yes' : 'No'}
                                    onChange={(e) => setFormData({ ...formData, isReverseCharge: e.target.value === 'Yes' })}
                                >
                                    <option value="No">No</option>
                                    <option value="Yes">Yes</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Entry Type</label>
                                <select
                                    className="w-full h-[42px] px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all uppercase"
                                    value={formData.voucherType}
                                    onChange={(e) => setFormData({ ...formData, voucherType: e.target.value })}
                                >
                                    <option value="DEBIT_NOTE">Debit Note</option>
                                    <option value="CREDIT_NOTE">Credit Note</option>
                                </select>
                            </div>
                        </div>

                        {/* Row 2 */}
                        <div className="grid grid-cols-4 gap-6 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Voucher No</label>
                                <input
                                    type="text"
                                    disabled
                                    placeholder="AUTO-GENERATED"
                                    className="w-full h-[42px] px-4 bg-slate-100 border border-slate-200 rounded-xl text-xs font-black text-slate-400 outline-none"
                                />
                            </div>
                            <div className="flex flex-col">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Credit Note</label>
                                <div className="flex items-center h-[42px]">
                                    <input
                                        type="checkbox"
                                        className="w-5 h-5 cursor-pointer accent-indigo-600"
                                        checked={formData.voucherType === 'CREDIT_NOTE'}
                                        onChange={(e) => setFormData({ ...formData, voucherType: e.target.checked ? 'CREDIT_NOTE' : 'DEBIT_NOTE' })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Org. Invoice No</label>
                                <input
                                    type="text"
                                    className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                    value={formData.orgInvoiceNo}
                                    onChange={(e) => setFormData({ ...formData, orgInvoiceNo: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Pin Code</label>
                                <input
                                    type="text"
                                    className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                    value={formData.pinCode}
                                    onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Row 3 */}
                        <div className="grid grid-cols-4 gap-6 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Address</label>
                                <textarea
                                    rows="1"
                                    className="w-full h-[42px] px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all resize-none"
                                    value={formData.partyAddress}
                                    onChange={(e) => setFormData({ ...formData, partyAddress: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Party GSTIN</label>
                                <input
                                    type="text"
                                    className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none uppercase focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                    value={formData.partyGstin}
                                    onChange={(e) => setFormData({ ...formData, partyGstin: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Narration / Notes</label>
                                <textarea
                                    rows="1"
                                    className="w-full h-[42px] px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all resize-none italic text-slate-500"
                                    value={formData.narration}
                                    onChange={(e) => setFormData({ ...formData, narration: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Org. Invoice Date</label>
                                <input
                                    type="date"
                                    className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all"
                                    value={formData.orgInvoiceDate}
                                    onChange={(e) => setFormData({ ...formData, orgInvoiceDate: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Item Entry Row */}
                        <div className="mt-8 pt-8 bg-slate-50/50 p-6 rounded-2xl border border-slate-200 shadow-inner">
                            <div className="grid grid-cols-6 gap-4 items-end">
                                <div className="col-span-2 space-y-2">
                                    <label className="block text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-1 px-1">Charge / Service Item</label>
                                    <SearchableSelect
                                        options={charges.map(c => ({ value: c.id, label: `${c.name} (${c.hsnCode || 'No HSN'})` }))}
                                        value={tempItem.otherChargeId}
                                        onChange={(val) => handleTempItemChange('otherChargeId', val)}
                                        className="h-[42px] text-xs font-bold bg-white"
                                        placeholder="Search Service..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">HSN/SAC</label>
                                    <input
                                        type="text"
                                        readOnly
                                        className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-400 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all"
                                        value={tempItem.hsnCode}
                                        placeholder="HSN/SAC"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Taxable Amount</label>
                                    <input
                                        type="number"
                                        className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-black text-indigo-700 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all"
                                        value={tempItem.amount}
                                        onChange={(e) => handleTempItemChange('amount', e.target.value)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">GST %</label>
                                    <div className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-black flex items-center text-slate-600">
                                        {tempItem.gstPercent}%
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Grand Total</label>
                                        <div className="w-full h-[42px] px-4 bg-white border border-slate-200 rounded-xl text-xs font-black flex items-center text-indigo-700 shadow-sm border-indigo-100">
                                            ₹{tempItem.totalAmount.toFixed(2)}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addItemToGrid}
                                        className="text-white rounded-xl px-4 h-[42px] flex items-center gap-2 text-[10px] font-black uppercase tracking-widest self-end shadow-md transition-all hover:scale-[1.02] active:scale-95"
                                        style={{ background: theme.primaryColor }}
                                    >
                                        <FiPlus size={16} /> ADD
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Grid Table */}
                        <div className="mt-4 border border-slate-100 rounded overflow-hidden">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="bg-[#003f5c] text-white text-[10px] font-bold uppercase tracking-wider">
                                        <th className="px-4 py-2 w-[50%] text-white">Description</th>
                                        <th className="px-4 py-2 text-right text-white">Amount</th>
                                        <th className="px-4 py-2 text-right text-white">GST %</th>
                                        <th className="px-4 py-2 text-right text-white">GST Amount</th>
                                        <th className="px-4 py-2 text-right text-white">Grand Total</th>
                                        <th className="px-4 py-2 text-center text-white">#</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {items.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="px-4 py-16 text-center text-slate-300 text-xs italic">
                                                No items added to the list
                                            </td>
                                        </tr>
                                    ) : (
                                        items.map((item, idx) => (
                                            <tr key={idx} className="text-xs hover:bg-slate-50">
                                                <td className="px-4 py-2 font-medium">{item.description}</td>
                                                <td className="px-4 py-2 text-right font-mono">{item.amount.toFixed(2)}</td>
                                                <td className="px-4 py-2 text-right font-mono">{item.gstPercent}%</td>
                                                <td className="px-4 py-2 text-right font-mono text-indigo-600">{item.gstAmount.toFixed(2)}</td>
                                                <td className="px-4 py-2 text-right font-bold font-mono">{item.totalAmount.toFixed(2)}</td>
                                                <td className="px-4 py-2 text-center">
                                                    <button onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600">
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer */}
                        <div
                            className="p-4 flex justify-between items-center text-white rounded-2xl shadow-xl transform transition-all duration-500 hover:scale-[1.01]"
                            style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || theme.primaryColor}dd)` }}
                        >
                            <div className="flex items-center gap-6 px-4">
                                <div className="flex flex-col">
                                    <span className="text-[9px] font-black uppercase tracking-[0.2em] opacity-80">Row Items</span>
                                    <span className="text-2xl font-black">{items.length}</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-8 px-4 border-l border-white/20">
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] font-black uppercase tracking-[0.2em] opacity-80">Total Grand Amount</span>
                                    <span className="text-3xl font-black tracking-tighter">₹{totalGrandAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end pt-4 pb-12">
                            <button
                                type="submit"
                                disabled={isSubmitting || items.length === 0}
                                className="text-white px-12 py-4 rounded-xl font-black text-xs uppercase tracking-[0.2em] shadow-2xl transition-all flex items-center gap-3 active:scale-95 disabled:opacity-50"
                                style={{ background: theme.primaryColor, boxShadow: `0 20px 40px -15px ${theme.primaryColor}55` }}
                            >
                                <FiSave size={20} />
                                {isSubmitting ? 'PROCESSING RECORD...' : 'SAVE TRANSACTION'}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="px-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-800">
                                    <th className="px-6 py-4 text-[9px] font-black text-white/60 uppercase tracking-widest w-[12%]">Date</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-white/60 uppercase tracking-widest w-[12%] text-center">Type</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-white/60 uppercase tracking-widest w-[15%]">Voucher No</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-white/60 uppercase tracking-widest w-[30%]">Party / Vendor</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-white/60 uppercase tracking-widest text-right w-[15%]">Amount</th>
                                    <th className="px-6 py-4 text-[9px] font-black text-white/60 uppercase tracking-widest text-center w-[16%]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-12 text-center">
                                            <FiRefreshCw className="animate-spin mx-auto text-indigo-600 mb-2" size={24} style={{ color: theme.primaryColor }} />
                                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest text-center">Querying History Registry...</p>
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
                                    vouchers.map(v => {
                                        const partyName = v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.debitLedger?.name ||
                                            v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.creditLedger?.name || '---';
                                        return (
                                            <tr key={v.id} className="group hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4 text-xs font-bold text-slate-500">
                                                    {new Date(v.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-tight ${v.voucherType === 'DEBIT_NOTE' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                        {v.voucherType.replace('_', ' ')}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-[10px] font-black text-slate-800 uppercase tracking-tight">{v.voucherNumber}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-black text-slate-900 uppercase tracking-tight">{partyName}</span>
                                                        <span className="text-[9px] font-bold text-slate-400 italic">REF: {v.orgInvoiceNo || 'N/A'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-xs font-black text-slate-900 tabular-nums">₹{parseFloat(v.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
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
                                        );
                                    })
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
                        toast.success('Voucher deleted');
                        fetchHistory();
                    } catch (err) { toast.error('Failed to delete'); }
                    finally { setIsDeleteModalOpen(false); }
                }}
                title="Delete Voucher"
                message="Are you sure you want to delete this note?"
            />
        </div>
    );
}
