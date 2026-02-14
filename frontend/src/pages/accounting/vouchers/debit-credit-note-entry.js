import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiTrash2, FiSave, FiList, FiCalendar, FiShoppingCart, FiX, FiCheckSquare, FiPrinter } from 'react-icons/fi';
import ConfirmationModal from '@/components/ConfirmationModal';
import ProfessionalModal from '@/components/ProfessionalModal';
import VoucherPrint from '@/components/VoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';

export default function DebitCreditNoteEntry() {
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
        totalAmount: 0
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
            totalAmount: 0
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

            <header className="flex justify-between items-center mb-4 px-4 py-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                    <FiBook className="text-[#003f5c]" size={20} />
                    <h1 className="text-lg font-bold">Debit & Credit Note</h1>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setActiveTab('create')}
                        className={`px-4 py-1 text-xs font-bold rounded ${activeTab === 'create' ? 'bg-[#003f5c] text-white' : 'bg-slate-100 text-[#003f5c]'}`}
                    >
                        ENTRY
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-4 py-1 text-xs font-bold rounded ${activeTab === 'history' ? 'bg-[#003f5c] text-white' : 'bg-slate-100 text-[#003f5c]'}`}
                    >
                        HISTORY
                    </button>
                </div>
            </header>

            {activeTab === 'create' ? (
                <div className="px-4">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Reference Image Layout - Row 1 */}
                        <div className="grid grid-cols-4 gap-4">
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Select Supplier</label>
                                <SearchableSelect
                                    options={ledgers.map(l => ({ value: l.id, label: l.name }))}
                                    value={formData.partyId}
                                    onChange={(val) => {
                                        const ledger = ledgers.find(l => l.id == val);
                                        let extra = { partyId: val, partyAddress: '', partyGstin: '' };

                                        // Auto-fill logic: find matching customer or supplier by name
                                        if (ledger) {
                                            const match = parties.customers.find(c => c.name === ledger.name) ||
                                                parties.suppliers.find(s => s.name === ledger.name);
                                            if (match) {
                                                extra.partyAddress = match.address || '';
                                                extra.partyGstin = match.gstin || match.gstNumber || '';
                                                if (match.pincode) extra.pinCode = match.pincode;
                                            }
                                        }
                                        setFormData({ ...formData, ...extra });
                                    }}
                                    placeholder="Select..."
                                    className="h-[32px] text-xs"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Entry Date</label>
                                <input
                                    type="date"
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Tax payable on reverse charge Y/N</label>
                                <select
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.isReverseCharge ? 'Yes' : 'No'}
                                    onChange={(e) => setFormData({ ...formData, isReverseCharge: e.target.value === 'Yes' })}
                                >
                                    <option value="No">No</option>
                                    <option value="Yes">Yes</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Entry Type</label>
                                <select
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.voucherType}
                                    onChange={(e) => setFormData({ ...formData, voucherType: e.target.value })}
                                >
                                    <option value="DEBIT_NOTE">Debit Note</option>
                                    <option value="CREDIT_NOTE">Credit Note</option>
                                </select>
                            </div>
                        </div>

                        {/* Row 2 */}
                        <div className="grid grid-cols-4 gap-4">
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Serial No</label>
                                <input
                                    type="text"
                                    disabled
                                    placeholder="30"
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                />
                            </div>
                            <div className="flex flex-col">
                                <label className="block text-[11px] font-semibold mb-1">Credit Note</label>
                                <div className="flex items-center h-[32px]">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 cursor-pointer"
                                        checked={formData.voucherType === 'CREDIT_NOTE'}
                                        onChange={(e) => setFormData({ ...formData, voucherType: e.target.checked ? 'CREDIT_NOTE' : 'DEBIT_NOTE' })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Original Invoice Number</label>
                                <input
                                    type="text"
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.orgInvoiceNo}
                                    onChange={(e) => setFormData({ ...formData, orgInvoiceNo: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Pin Code</label>
                                <input
                                    type="text"
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.pinCode}
                                    onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Row 3 */}
                        <div className="grid grid-cols-4 gap-4">
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Party Address</label>
                                <textarea
                                    rows="1"
                                    className="w-full h-[32px] px-2 py-1 bg-slate-100 border-none rounded text-xs outline-none resize-none"
                                    value={formData.partyAddress}
                                    onChange={(e) => setFormData({ ...formData, partyAddress: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Party GSTIN</label>
                                <input
                                    type="text"
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.partyGstin}
                                    onChange={(e) => setFormData({ ...formData, partyGstin: e.target.value })}
                                />
                            </div>
                            <div className="col-span-1">
                                <label className="block text-[11px] font-semibold mb-1">Notes</label>
                                <textarea
                                    rows="1"
                                    className="w-full h-[32px] px-2 py-1 bg-slate-100 border-none rounded text-xs outline-none resize-none"
                                    value={formData.narration}
                                    onChange={(e) => setFormData({ ...formData, narration: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-semibold mb-1">Original Invoice Date</label>
                                <input
                                    type="date"
                                    className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                    value={formData.orgInvoiceDate}
                                    onChange={(e) => setFormData({ ...formData, orgInvoiceDate: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Item Entry Row */}
                        <div className="mt-8 pt-4 border-t border-slate-100">
                            <div className="grid grid-cols-6 gap-3 items-end">
                                <div className="col-span-2">
                                    <label className="block text-[11px] font-semibold mb-1">Item</label>
                                    <SearchableSelect
                                        options={charges.map(c => ({ value: c.id, label: c.name }))}
                                        value={tempItem.otherChargeId}
                                        onChange={(val) => handleTempItemChange('otherChargeId', val)}
                                        className="h-[32px] text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold mb-1">HSN / SAC</label>
                                    <input
                                        type="text"
                                        readOnly
                                        className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                        value={tempItem.hsnCode}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold mb-1">Amount</label>
                                    <input
                                        type="number"
                                        className="w-full h-[32px] px-2 bg-slate-100 border-none rounded text-xs outline-none"
                                        value={tempItem.amount}
                                        onChange={(e) => handleTempItemChange('amount', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold mb-1">GST %</label>
                                    <div className="w-full h-[32px] px-2 bg-slate-100 rounded text-xs flex items-center">
                                        {tempItem.gstPercent}%
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <label className="block text-[11px] font-semibold mb-1">Grand Total Amount</label>
                                        <div className="h-[32px] px-2 bg-slate-100 rounded text-xs flex items-center font-bold">
                                            {tempItem.totalAmount.toFixed(2)}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addItemToGrid}
                                        className="bg-[#003f5c] text-white rounded px-3 h-[32px] flex items-center gap-1 text-[10px] font-bold self-end"
                                    >
                                        <FiPlus /> Add Product
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Grid Table */}
                        <div className="mt-4 border border-slate-100 rounded overflow-hidden">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="bg-[#003f5c] text-white text-[10px] font-bold uppercase tracking-wider">
                                        <th className="px-4 py-2 w-[40%] text-white">Description</th>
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
                        <div className="bg-[#003f5c] p-2 flex justify-between items-center text-white rounded">
                            <div className="flex items-center gap-4 px-4 text-[11px] font-bold">
                                <span>Total Quantity</span>
                                <span className="text-lg">{items.length}</span>
                            </div>
                            <div className="flex items-center gap-4 px-4">
                                <span className="text-[11px] font-bold uppercase">Total Grand Amount</span>
                                <span className="text-lg font-black">₹{totalGrandAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        <div className="flex justify-end pt-4">
                            <button
                                type="submit"
                                disabled={isSubmitting || items.length === 0}
                                className="bg-[#003f5c] text-white px-10 py-2 rounded font-bold text-xs uppercase tracking-widest shadow-md hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-2"
                            >
                                <FiSave size={16} />
                                {isSubmitting ? 'PROCESSING...' : 'SAVE VOUCHER'}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="px-4 overflow-x-auto">
                    <table className="w-full text-left border-collapse bg-white">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date</th>
                                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Type</th>
                                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Voucher No</th>
                                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Supplier</th>
                                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Amount</th>
                                <th className="px-6 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="6" className="py-10 text-center text-xs">Loading history...</td></tr>
                            ) : vouchers.length === 0 ? (
                                <tr><td colSpan="6" className="py-10 text-center text-xs">No records found</td></tr>
                            ) : (
                                vouchers.map(v => (
                                    <tr key={v.id} className="text-xs hover:bg-slate-50">
                                        <td className="px-6 py-3">{new Date(v.date).toLocaleDateString()}</td>
                                        <td className="px-6 py-3">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${v.voucherType === 'DEBIT_NOTE' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                {v.voucherType.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 font-bold">{v.voucherNumber}</td>
                                        <td className="px-6 py-3">{v.entries.find(e => v.voucherType === 'DEBIT_NOTE' ? e.debitLedgerId : e.creditLedgerId)?.debitLedger?.name || '---'}</td>
                                        <td className="px-6 py-3 text-right font-bold">₹{parseFloat(v.totalAmount).toLocaleString()}</td>
                                        <td className="px-6 py-3 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button onClick={() => setPrintVoucher(v)} className="p-1 text-[#003f5c]"><FiPrinter size={14} /></button>
                                                <button onClick={() => { setDeleteId(v.id); setIsDeleteModalOpen(true); }} className="p-1 text-red-400"><FiTrash2 size={14} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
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
