import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiTrash2, FiSave, FiList, FiCalendar, FiPrinter, FiX, FiRefreshCw, FiChevronDown, FiAlertCircle, FiEye } from 'react-icons/fi';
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
    const [autoPrint, setAutoPrint] = useState(true);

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
        narration: '',
        partyAddress: '',
        partyGstin: '',
        pinCode: ''
    });

    const [items, setItems] = useState([
        { otherChargeId: '', description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, totalAmount: 0 }
    ]);

    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);
    const [customers, setCustomers] = useState([]);
    const [suppliers, setSuppliers] = useState([]);

    // Filter State
    const [filters, setFilters] = useState({
        search: '',
        startDate: '',
        endDate: '',
        type: 'ALL' // ALL, DEBIT_NOTE, CREDIT_NOTE
    });

    useEffect(() => {
        fetchMasterData();
        fetchHistory();
    }, []);

    const fetchMasterData = async () => {
        try {
            const [ledgerRes, chargeRes, companyRes] = await Promise.all([
                api.get('/accounting/ledgers').catch(() => ({ data: [] })),
                api.get('/other-charges').catch(() => ({ data: [] })),
                api.get('/company').catch(() => ({ data: null }))
            ]);

            setLedgers(ledgerRes.data);
            setCharges(chargeRes.data);
            setCompany(companyRes.data);

            if (companyRes.data?.state) {
                setFormData(prev => ({ ...prev, placeOfSupply: companyRes.data.state }));
            }

            // Fetch parties separately with explicit checks and logging
            api.get('/customers')
                .then(res => {
                    if (Array.isArray(res.data)) setCustomers(res.data);
                    else console.warn('Customers API did not return an array', res.data);
                })
                .catch(err => console.error('Customer fetch error:', err));

            api.get('/suppliers')
                .then(res => {
                    if (Array.isArray(res.data)) setSuppliers(res.data);
                    else console.warn('Suppliers API did not return an array', res.data);
                })
                .catch(err => console.error('Supplier fetch error:', err));

        } catch (err) {
            console.error('Master data load error:', err);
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
        setItems([...items, { otherChargeId: '', description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, totalAmount: 0, ledgerId: '' }]);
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
        item.totalAmount = item.amount + item.gstAmount;

        newItems[idx] = item;
        setItems(newItems);
    };

    const totalTaxable = items.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalGst = items.reduce((sum, item) => sum + (item.gstAmount || 0), 0);
    const totalAmount = items.reduce((sum, item) => sum + (item.totalAmount || 0), 0);

    // Filtering Logic
    const filteredVouchers = vouchers.filter(v => {
        const matchesSearch = !filters.search ||
            v.voucherNumber.toLowerCase().includes(filters.search.toLowerCase()) ||
            v.narration?.toLowerCase().includes(filters.search.toLowerCase()) ||
            v.entries.some(e =>
                (e.debitLedger?.name || '').toLowerCase().includes(filters.search.toLowerCase()) ||
                (e.creditLedger?.name || '').toLowerCase().includes(filters.search.toLowerCase())
            );

        const matchesType = filters.type === 'ALL' || v.voucherType === filters.type;

        const voucherDate = new Date(v.date);
        const matchesStartDate = !filters.startDate || voucherDate >= new Date(filters.startDate);
        const matchesEndDate = !filters.endDate || voucherDate <= new Date(filters.endDate);

        return matchesSearch && matchesType && matchesStartDate && matchesEndDate;
    });

    const totalHistoryAmount = filteredVouchers.reduce((sum, v) => sum + parseFloat(v.totalAmount || 0), 0);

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
            setAutoPrint(true);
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
            partyAddress: '',
            partyGstin: '',
            pinCode: ''
        });
        setItems([{ otherChargeId: '', description: '', hsnCode: '', quantity: 1, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0, totalAmount: 0, ledgerId: '' }]);
    };

    return (
        <div className="w-full p-4 md:p-6 min-h-screen bg-slate-50/50 pb-20">
            {printVoucher && (
                <VoucherPrint
                    voucher={printVoucher}
                    autoPrint={autoPrint}
                    onClose={() => setPrintVoucher(null)}
                />
            )}

            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-800 flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transform -rotate-1"
                            style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || theme.primaryColor}dd)` }}
                        >
                            <FiBook className="text-white" size={20} />
                        </div>
                        ADVANCED NOTE CONSOLE
                    </h1>
                    <p className="text-slate-400 text-[11px] font-semibold mt-1 ml-13 uppercase tracking-widest">Debit/Credit Notes with Automated Tax Posting</p>
                </div>

                <div className="flex bg-white/80 backdrop-blur-sm p-1 rounded-xl border border-slate-200 shadow-sm w-fit h-fit">
                    <button
                        onClick={() => setActiveTab('create')}
                        className={`px-5 py-2 rounded-lg text-[11px] font-semibold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'create' ? 'text-white shadow-md' : 'text-slate-400 hover:text-slate-800'}`}
                        style={activeTab === 'create' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        <FiPlus size={14} /> NEW NOTE
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-5 py-2 rounded-lg text-[11px] font-semibold uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'history' ? 'text-white shadow-md' : 'text-slate-400 hover:text-slate-800'}`}
                        style={activeTab === 'history' ? { backgroundColor: theme.primaryColor } : {}}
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
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">NOTE TYPE</label>
                                    <div className="flex p-1 bg-slate-50 border border-slate-200 rounded-xl h-[46px]">
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, voucherType: 'DEBIT_NOTE' })}
                                            className={`flex-1 rounded-lg text-[11px] font-semibold uppercase transition-all ${formData.voucherType === 'DEBIT_NOTE' ? 'bg-white shadow-sm border border-slate-100' : 'text-slate-400'}`}
                                            style={formData.voucherType === 'DEBIT_NOTE' ? { color: theme.primaryColor } : {}}
                                        >
                                            DEBIT NOTE
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, voucherType: 'CREDIT_NOTE' })}
                                            className={`flex-1 rounded-lg text-[11px] font-semibold uppercase transition-all ${formData.voucherType === 'CREDIT_NOTE' ? 'bg-white shadow-sm border border-slate-100' : 'text-slate-400'}`}
                                            style={formData.voucherType === 'CREDIT_NOTE' ? { color: theme.primaryColor } : {}}
                                        >
                                            CREDIT NOTE
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">ENTRY REVERSAL TYPE</label>
                                    <SearchableSelect
                                        options={[
                                            { value: 'PURCHASE', label: 'PURCHASE (DEBIT BALANCE)' },
                                            { value: 'SALES', label: 'SALES (CREDIT BALANCE)' },
                                            { value: 'PURCHASE_RETURN', label: 'PURCHASE RETURN' },
                                            { value: 'SALES_RETURN', label: 'SALES RETURN' }
                                        ]}
                                        value={formData.entryType}
                                        onChange={(val) => setFormData({ ...formData, entryType: val })}
                                        className="h-[46px] text-[11px] font-semibold uppercase"
                                        placeholder="SELECT REVERSAL TYPE..."
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">NOTE DATE</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold text-slate-700 uppercase"
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                    />
                                </div>

                                <div className="md:col-span-2">
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">PARTY / VENDOR DETAILS</label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <SearchableSelect
                                            options={[
                                                { value: 'all', label: 'ALL LEDGERS' },
                                                { value: 'customer', label: 'CUSTOMER MASTER' },
                                                { value: 'supplier', label: 'SUPPLIER MASTER' }
                                            ]}
                                            value={formData.partyType || 'all'}
                                            onChange={(val) => setFormData({ ...formData, partyType: val, partyId: '' })}
                                            placeholder="TYPE..."
                                            fixed={true}
                                            className="h-[46px] text-[11px] font-semibold uppercase"
                                        />
                                        <SearchableSelect
                                            options={
                                                formData.partyType === 'customer'
                                                    ? customers.map(p => {
                                                        const l = ledgers.find(led => led.name === p.name);
                                                        return { value: l?.id || '', label: l ? p.name : `${p.name} (NO LEDGER)`, data: p, hasLedger: !!l };
                                                    })
                                                    : formData.partyType === 'supplier'
                                                        ? suppliers.map(p => {
                                                            const l = ledgers.find(led => led.name === p.name);
                                                            return { value: l?.id || '', label: l ? p.name : `${p.name} (NO LEDGER)`, data: p, hasLedger: !!l };
                                                        })
                                                        : ledgers.map(l => ({ value: l.id, label: `${l.name} (${l.group?.name || 'LEDGER'})`, ledger: l }))
                                            }
                                            value={formData.partyId}
                                            onChange={(val, option) => {
                                                if (formData.partyType && formData.partyType !== 'all' && !option?.hasLedger && formData.partyType !== 'all') {
                                                    if (val === '') {
                                                        toast.warning(`No accounting ledger found for ${option?.label || 'selected party'}. Please create a ledger first.`);
                                                        return;
                                                    }
                                                }
                                                const newState = { ...formData, partyId: val };
                                                const master = option?.data || [...customers, ...suppliers].find(p => p.name === option?.ledger?.name || p.name === option?.label);
                                                if (master?.state) newState.placeOfSupply = master.state;
                                                if (master?.address) newState.partyAddress = master.address;
                                                if (master?.gstin || master?.gstNumber) newState.partyGstin = master.gstin || master.gstNumber;
                                                if (master?.pincode) newState.pinCode = master.pincode;
                                                setFormData(newState);
                                            }}
                                            placeholder="SELECT PARTY..."
                                            fixed={true}
                                            className="h-[46px] text-[11px] font-semibold uppercase"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-6 pt-6 border-t border-slate-50">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">ORG. INVOICE NO</label>
                                    <input
                                        type="text"
                                        placeholder="EX: INV-2024-001"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold uppercase"
                                        value={formData.orgInvoiceNo}
                                        onChange={(e) => setFormData({ ...formData, orgInvoiceNo: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">ORG. INVOICE DATE</label>
                                    <input
                                        type="date"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold text-slate-700 uppercase"
                                        value={formData.orgInvoiceDate}
                                        onChange={(e) => setFormData({ ...formData, orgInvoiceDate: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">PLACE OF SUPPLY (STATE)</label>
                                    <input
                                        type="text"
                                        placeholder="EX: KERALA"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold uppercase"
                                        value={formData.placeOfSupply}
                                        onChange={(e) => setFormData({ ...formData, placeOfSupply: e.target.value })}
                                    />
                                </div>
                                <div className="flex items-center pt-6">
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${formData.isReverseCharge ? 'bg-primary border-primary' : 'border-slate-300 group-hover:border-primary'}`}>
                                            {formData.isReverseCharge && <FiX className="text-white rotate-45" size={14} />}
                                        </div>
                                        <input
                                            type="checkbox"
                                            className="hidden"
                                            checked={formData.isReverseCharge}
                                            onChange={(e) => setFormData({ ...formData, isReverseCharge: e.target.checked })}
                                        />
                                        <span className="text-[11px] font-semibold uppercase text-slate-500 tracking-widest">REVERSE CHARGE APPLICATION</span>
                                    </label>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6 pt-6 border-t border-slate-50">
                                <div className="md:col-span-1">
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">PARTY ADDRESS</label>
                                    <textarea
                                        rows="1"
                                        placeholder="PARTY FULL ADDRESS..."
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold uppercase"
                                        value={formData.partyAddress}
                                        onChange={(e) => setFormData({ ...formData, partyAddress: e.target.value })}
                                    ></textarea>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">PARTY GSTIN</label>
                                    <input
                                        type="text"
                                        placeholder="GST NUMBER"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold uppercase"
                                        value={formData.partyGstin}
                                        onChange={(e) => setFormData({ ...formData, partyGstin: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">PIN CODE</label>
                                    <input
                                        type="text"
                                        placeholder="PINCODE"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold uppercase"
                                        value={formData.pinCode}
                                        onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-hidden">
                            <table className="w-full border-collapse">
                                <thead className="bg-primary-dark">
                                    <tr>
                                        <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest text-left w-[30%]">CHARGE / SERVICE ITEM</th>
                                        <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest text-center w-[15%]">HSN/SAC</th>
                                        <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest text-right w-[8%]">QTY</th>
                                        <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest text-right w-[12%]">RATE (₹)</th>
                                        <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest text-right w-[10%]">GST %</th>
                                        <th className="px-4 py-4 text-[11px] font-semibold text-white uppercase tracking-widest text-right w-[12%]">TOTAL (₹)</th>
                                        <th className="px-4 py-4 text-center w-[5%] border-l border-white/10">
                                            <FiTrash2 className="mx-auto" />
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {items.map((item, idx) => (
                                        <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                                            <td className="p-2">
                                                <SearchableSelect
                                                    options={charges.map(c => ({ value: c.id, label: `${c.name} (${c.hsnCode || 'NO HSN'})` }))}
                                                    value={item.otherChargeId}
                                                    onChange={(val) => updateItem(idx, 'otherChargeId', val)}
                                                    variant="grid"
                                                    placeholder="SEARCH MASTER..."
                                                    className="text-[11px] font-semibold uppercase"
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input
                                                    className="w-full bg-transparent border-0 text-center text-[11px] font-semibold text-slate-500 focus:ring-0 uppercase"
                                                    value={item.hsnCode} readOnly
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input
                                                    type="number"
                                                    className="w-full bg-slate-50/50 border border-transparent group-hover:border-slate-200 rounded px-2 py-1.5 text-right text-[11px] font-semibold focus:ring-1 focus:ring-primary focus:bg-white outline-none"
                                                    value={item.quantity}
                                                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-full bg-slate-50/50 border border-transparent group-hover:border-slate-200 rounded px-2 py-1.5 text-right text-[11px] font-semibold text-primary focus:ring-1 focus:ring-primary focus:bg-white outline-none tabular-nums"
                                                    value={item.rate}
                                                    onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                                                />
                                            </td>
                                            <td className="p-2">
                                                <div className="flex items-center justify-end gap-1 px-2 text-[11px] font-semibold text-slate-400">
                                                    {item.gstPercent}%
                                                </div>
                                            </td>
                                            <td className="p-2 bg-primary-light/5">
                                                <div className="text-right text-[11px] font-semibold text-slate-900 tabular-nums pr-2 uppercase">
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
                                                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold uppercase tracking-widest hover:bg-slate-100 transition-all flex items-center gap-2 shadow-sm"
                                                style={{ color: theme.primaryColor }}
                                            >
                                                <FiPlus /> ADD LINE ENTRY
                                            </button>
                                        </td>
                                        <td colSpan="4" className="p-4 bg-white">
                                            <div className="max-w-[300px] ml-auto space-y-2">
                                                <div className="flex justify-between items-center text-[11px] font-semibold uppercase text-slate-400">
                                                    <span>TAXABLE AMOUNT</span>
                                                    <span className="text-slate-900 tabular-nums">₹{totalTaxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex justify-between items-center text-[11px] font-semibold uppercase text-slate-400">
                                                    <span>GST AMOUNT ({company?.state === formData.placeOfSupply ? 'CGST+SGST' : 'IGST'})</span>
                                                    <span className="text-slate-900 tabular-nums">₹{totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                                                    <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-800">FINAL NOTE TOTAL</span>
                                                    <span className="text-lg font-semibold tabular-nums" style={{ color: theme.primaryColor }}>₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Footer Section */}
                        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 p-6">
                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2 px-1">NARRATION / DETAILED REMARKS</label>
                            <textarea
                                rows="3"
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary transition-all text-[11px] font-semibold text-slate-700 uppercase"
                                placeholder="ENTER DETAILED REASON FOR THIS ADJUSTMENT..."
                                value={formData.narration}
                                onChange={(e) => setFormData({ ...formData, narration: e.target.value })}
                            ></textarea>

                            <div className="flex items-center justify-between mt-8 pt-8 border-t border-slate-100">
                                <div className="flex items-center gap-2 text-rose-500">
                                    <FiAlertCircle size={14} />
                                    <span className="text-[10px] font-semibold uppercase tracking-widest">Postings will immediately affect party and tax ledgers</span>
                                </div>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="px-10 py-5 rounded-xl text-white font-semibold text-[11px] uppercase tracking-widest shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3"
                                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 20px -5px ${theme.primaryColor}55` }}
                                >
                                    <FiSave size={18} />
                                    {isSubmitting ? 'PROCESSING REGISTRY...' : 'POST ADVANCED NOTE'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="space-y-4">
                    {/* History Filters */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center gap-4">
                        <div className="relative flex-1 min-w-[200px]">
                            <FiList className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="SEARCH BY NO, PARTY OR REMARKS..."
                                className="w-full pl-9 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-semibold uppercase focus:ring-2 focus:ring-primary transition-all"
                                value={filters.search}
                                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                            />
                        </div>

                        <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
                            <FiCalendar className="ml-2 text-slate-400" size={14} />
                            <input
                                type="date"
                                className="bg-transparent border-none text-[11px] font-semibold uppercase text-slate-600 focus:ring-0 outline-none"
                                value={filters.startDate}
                                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                            />
                            <span className="text-slate-300 text-[11px] font-semibold uppercase">TO</span>
                            <input
                                type="date"
                                className="bg-transparent border-none text-[11px] font-semibold uppercase text-slate-600 focus:ring-0 outline-none pr-2"
                                value={filters.endDate}
                                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                            />
                        </div>

                        <select
                            className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-semibold uppercase text-slate-600 focus:ring-2 focus:ring-primary transition-all appearance-none cursor-pointer"
                            value={filters.type}
                            onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                        >
                            <option value="ALL">ALL TYPES</option>
                            <option value="DEBIT_NOTE">DEBIT NOTES ONLY</option>
                            <option value="CREDIT_NOTE">CREDIT NOTES ONLY</option>
                        </select>
                    </div>

                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200">
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest w-[12%]">DATE</th>
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest w-[12%]">VOUCHER NO</th>
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest w-[10%]">BRANCH</th>
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest w-[20%]">PARTY / ACCOUNT</th>
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest w-[15%]">ENTRY TYPE</th>
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest text-right w-[15%]">AMOUNT</th>
                                        <th className="px-6 py-5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest text-center w-[16%]">ACTIONS</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan="7" className="px-6 py-12 text-center">
                                                <FiRefreshCw className="animate-spin mx-auto text-primary mb-2" size={24} />
                                                <p className="text-[11px] font-semibold uppercase text-slate-400 tracking-widest">Querying History Registry...</p>
                                            </td>
                                        </tr>
                                    ) : filteredVouchers.length === 0 ? (
                                        <tr>
                                            <td colSpan="7" className="px-6 py-20 text-center">
                                                <FiBook className="mx-auto text-slate-200 mb-4" size={48} />
                                                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">No advanced notes match your filters</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredVouchers.map(v => (
                                            <tr key={v.id} className="hover:bg-indigo-50/30 transition-colors group">
                                                <td className="px-6 py-5 text-[11px] font-semibold text-slate-500 uppercase">
                                                    {new Date(v.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                </td>
                                                <td className="px-6 py-5">
                                                    <span className={`px-2 py-1 rounded-lg text-[11px] font-semibold uppercase tracking-tight ${v.voucherType === 'DEBIT_NOTE' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                        {v.voucherNumber}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-tight">{v.branch?.name || '-'}</span>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] font-semibold text-slate-800 uppercase tracking-tight">
                                                            {v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.debitLedger?.name ||
                                                                v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.creditLedger?.name || 'UNKNOWN PARTY'}
                                                        </span>
                                                        <span className="text-[11px] font-semibold text-slate-400 uppercase">REF: {v.reference || 'N/A'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">{v.entryType || 'MANUAL'}</span>
                                                </td>
                                                <td className="px-6 py-5 text-right">
                                                    <span className="text-[11px] font-semibold text-slate-900 tabular-nums uppercase">₹{parseFloat(v.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => {
                                                                setAutoPrint(false);
                                                                setPrintVoucher(v);
                                                            }}
                                                            className="p-2.5 rounded-lg bg-primary-light/10 text-primary border border-primary/20 hover:bg-primary hover:text-white transition-all shadow-sm"
                                                            title="VIEW / PREVIEW NOTE"
                                                        >
                                                            <FiEye size={16} />
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setAutoPrint(true);
                                                                setPrintVoucher(v);
                                                            }}
                                                            className="p-2.5 rounded-lg bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-800 hover:text-white transition-all shadow-sm"
                                                            title="DIRECT PRINT NOTE"
                                                        >
                                                            <FiPrinter size={16} />
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setDeleteId(v.id);
                                                                setIsDeleteModalOpen(true);
                                                            }}
                                                            className="p-2.5 rounded-lg bg-red-50 text-red-400 border border-red-100 hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                                            title="VOID TRANSACTION"
                                                        >
                                                            <FiTrash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                                {!loading && filteredVouchers.length > 0 && (
                                    <tfoot className="border-t-2 border-slate-200 bg-slate-50">
                                        <tr>
                                            <td colSpan="5" className="px-6 py-5 text-right text-[11px] font-semibold text-slate-400 uppercase tracking-widest">GRAND SUMMATION</td>
                                            <td className="px-6 py-5 text-right border-l border-slate-200 bg-white">
                                                <span className="text-base font-semibold text-slate-900 tabular-nums" style={{ color: theme.primaryColor }}>
                                                    ₹{totalHistoryAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </span>
                                            </td>
                                            <td className="bg-white"></td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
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
                title="VOID ADVANCED NOTE?"
                message="This action will permanently reverse all ledger entries associated with this advanced note. This cannot be undone."
            />
        </div>
    );
}
