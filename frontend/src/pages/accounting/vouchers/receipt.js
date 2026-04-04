import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiDollarSign, FiSave, FiList, FiPlus, FiTrash2, FiEdit2, FiSearch, FiCalendar, FiPrinter, FiMessageSquare } from 'react-icons/fi';
import ProfessionalModal from '@/components/ProfessionalModal';
import AccountingVoucherPrint from '@/components/AccountingVoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm, showConfirm, showSuccess, showError } from '@/utils/sweetAlert';

export default function ReceiptVoucher() {
    const [ledgers, setLedgers] = useState([]);
    const [activeTab, setActiveTab] = useState('history');
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        receiptAccount: '',
        incomeAccount: '',
        amount: '',
        narration: '',
        reference: '',
        branchId: ''
    });
    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // History State
    const [vouchers, setVouchers] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [editId, setEditId] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

    // Print State
    const [printVoucher, setPrintVoucher] = useState(null);

    useEffect(() => {
        fetchLedgers();
        fetchHistory();
    }, []);

    const fetchLedgers = async () => {
        try {
            const [ledgerRes, branchRes] = await Promise.all([
                api.get('/accounting/ledgers'),
                api.get('/branches')
            ]);
            setLedgers(ledgerRes.data);
            setBranches(branchRes.data);

            const u = JSON.parse(localStorage.getItem('user') || '{}');
            setUser(u);

            const isGlobal = u.role === 'admin' && (!u.branchId || u.branchType === 'HEAD_OFFICE');

            if (isGlobal) {
                if (branchRes.data.length > 0 && !formData.branchId) {
                    setFormData(prev => ({ ...prev, branchId: branchRes.data[0].id.toString() }));
                }
            } else {
                if (u.branchId) {
                    setFormData(prev => ({ ...prev, branchId: u.branchId.toString() }));
                }
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to load data');
        }
    };

    const fetchHistory = async () => {
        setHistoryLoading(true);
        try {
            const res = await api.get('/accounting/vouchers?voucherType=RECEIPT');
            setVouchers(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load voucher history');
        } finally {
            setHistoryLoading(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setIsSaveModalOpen(true);
    };

    const confirmSave = async () => {
        setIsSaveModalOpen(false);
        setIsSubmitting(true);
        try {
            let res;
            if (editId) {
                res = await api.put(`/accounting/vouchers/${editId}`, {
                    ...formData,
                    voucherType: 'RECEIPT'
                });
                showSuccess('Updated!', 'Receipt voucher updated successfully!');
            } else {
                res = await api.post('/accounting/vouchers/receipt', {
                    ...formData,
                    branchId: parseInt(formData.branchId)
                });
                showSuccess('Success!', `Receipt voucher ${res.data.voucherNumber} created successfully!`);

                // WhatsApp Integration for Receipts
                const wsSettings = await api.get('/whatsapp/settings').then(r => r.data).catch(() => null);
                if (wsSettings && wsSettings.isActive && wsSettings.apiKey && selectedIncomeAccount) {
                    // Try to find if this ledger is a customer
                    const custRes = await api.get('/customers').catch(() => ({ data: [] }));
                    const customer = custRes.data.find(c => c.name === selectedIncomeAccount.name);
                    const phone = customer?.phone;

                    if (phone) {
                        let msg = wsSettings.paymentTemplate || 'Hello [[customer_name]], we have received your payment of [[total_amount]]. Reference: [[reference]].';
                        msg = msg.replace(/\[\[customer_name\]\]/g, customer.name)
                            .replace(/\[\[total_amount\]\]/g, `₹${parseFloat(formData.amount).toFixed(2)}`)
                            .replace(/\[\[reference\]\]/g, res.data.voucherNumber || formData.reference || 'N/A')
                            .replace(/\[\[company_name\]\]/g, 'Our Store');

                        try {
                            await api.post('/whatsapp/send', { mobile: phone, message: msg });
                            toast.info('WhatsApp Receipt Sent!');
                        } catch (wsErr) {
                            console.error('WhatsApp failed:', wsErr);
                        }
                    }
                }
            }

            const savedVoucher = res.data;
            const printResult = await showConfirm('Print Voucher?', 'Do you want to print this voucher now?', 'info', 'Yes, Print');
            if (printResult.isConfirmed) {
                const fullVoucher = await api.get(`/accounting/vouchers/${savedVoucher.id}`);
                setPrintVoucher(fullVoucher.data);
            }

            resetForm();
            setActiveTab('history');
            fetchHistory();
            fetchLedgers();
        } catch (err) {
            showError('Error!', err.response?.data?.error || 'Failed to save receipt voucher');
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({
            date: new Date().toISOString().split('T')[0],
            receiptAccount: '',
            incomeAccount: '',
            amount: '',
            narration: '',
            reference: ''
        });
        setEditId(null);
    };

    const handleEdit = (v) => {
        setEditId(v.id);
        const debitEntry = v.entries.find(e => e.debitLedgerId);
        const creditEntry = v.entries.find(e => e.creditLedgerId);

        setFormData({
            date: new Date(v.date).toISOString().split('T')[0],
            receiptAccount: debitEntry?.debitLedgerId || '',
            incomeAccount: creditEntry?.creditLedgerId || '',
            amount: v.totalAmount,
            narration: v.narration || '',
            reference: v.reference || '',
            branchId: v.branchId?.toString() || ''
        });
        setActiveTab('create');
    };

    const handleDeleteClick = async (id) => {
        const result = await showDeleteConfirm('Confirm Cancellation', 'Are you sure you want to void this receipt voucher? This will immediately reverse all ledger impacts.');
        if (result.isConfirmed) {
            try {
                await api.delete(`/accounting/vouchers/${id}`);
                showSuccess('Voided!', 'Voucher deleted successfully');
                fetchHistory();
            } catch (err) {
                showError('Error!', 'Failed to delete voucher');
            }
        }
    };

    const handlePrint = (v) => {
        setPrintVoucher(v);
    };

    // Filter ledgers by type
    const cashBankLedgers = ledgers.filter(l =>
        (l.group?.name === 'Bank Accounts' || l.group?.name === 'Cash-in-Hand' || l.group?.name === 'Current Assets') &&
        (l.name.toLowerCase().includes('cash') || l.name.toLowerCase().includes('bank') || l.name.toLowerCase().includes('paytm') || l.name.toLowerCase().includes('upi'))
    );

    // Show ALL ledgers for the party/income side to ensure nothing is hidden
    const incomeLedgers = ledgers;

    const isGlobal = user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE');

    const selectedReceiptAccount = ledgers.find(l => l.id == formData.receiptAccount);
    const selectedIncomeAccount = ledgers.find(l => l.id == formData.incomeAccount);

    // Filter vouchers based on search
    const filteredVouchers = vouchers.filter(v =>
        v.voucherNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.narration?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.entries?.some(e => e.debitLedger?.name?.toLowerCase().includes(searchTerm.toLowerCase()) || e.creditLedger?.name?.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    return (
        <div className="w-full p-4 md:p-6 animate-in fade-in duration-500">
            {printVoucher && (
                <AccountingVoucherPrint
                    voucher={printVoucher}
                    onClose={() => setPrintVoucher(null)}
                />
            )}

            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-800 flex items-center gap-3">
                        Receipt Voucher
                    </h1>
                    <p className="text-slate-500 text-[11px] font-semibold uppercase mt-1">{filteredVouchers.length} vouchers</p>
                </div>

                <div className="flex gap-3">
                    <select
                        value={formData.branchId}
                        onChange={e => setFormData({ ...formData, branchId: e.target.value })}
                        disabled={!isGlobal}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-[11px] uppercase flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm disabled:opacity-70"
                    >
                        <option value="">Select Branch</option>
                        {branches.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                    </select>

                    <button
                        onClick={() => { setActiveTab('create'); if (!editId) resetForm(); }}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-[11px] uppercase flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm"
                    >
                        <FiPlus size={16} /> Add Receipt
                    </button>
                </div>
            </header>

            {activeTab === 'history' && (
                <div className="mb-4">
                    <div className="relative max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search receipts by number, reference, or ledger..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-[11px] font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            )}

            {activeTab === 'create' ? (
                <div className="space-y-4">
                    <div className="flex justify-between items-center mb-4">
                        <button
                            onClick={() => { setActiveTab('history'); resetForm(); }}
                            className="text-slate-500 hover:text-slate-800 font-semibold text-[11px] uppercase flex items-center gap-2"
                        >
                            ← Back to Receipts List
                        </button>
                    </div>
                    <div className="bg-white rounded-xl shadow-md border border-slate-200">
                        {/* Status / Header Bar */}
                        <div className={`px-6 py-2 flex justify-between items-center ${editId ? 'bg-primary-dark/90' : 'bg-primary'} transition-colors rounded-t-xl`}>
                            <div className="flex items-center gap-4">
                                <span className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Type:</span>
                                <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                                    {editId ? 'AMENDMENT MODE' : 'OFFICIAL RECEIPT VOUCHER'}
                                </span>
                            </div>
                            {editId && (
                                <button onClick={resetForm} className="text-[11px] font-semibold text-white uppercase tracking-wider hover:underline flex items-center gap-1">
                                    <FiTrash2 size={14} /> Cancel Editing
                                </button>
                            )}
                        </div>

                        <form onSubmit={handleSubmit} className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Voucher Date</label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none group-focus-within:text-primary transition-colors">
                                            <FiCalendar size={18} className="text-slate-400 group-focus-within:text-primary" />
                                        </div>
                                        <input
                                            required
                                            type="date"
                                            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-[11px] font-semibold uppercase transition-all"
                                            value={formData.date}
                                            onChange={e => setFormData({ ...formData, date: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Reference / Receipt No.</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-[11px] font-semibold uppercase transition-all font-mono"
                                        value={formData.reference}
                                        onChange={e => setFormData({ ...formData, reference: e.target.value })}
                                        placeholder="EX: RCP-1002, IMPS, etc."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 text-primary">Receipt Amount (₹)</label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-primary">₹</span>
                                        <input
                                            required
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            className="w-full pl-8 pr-4 py-3 bg-primary-light/30 border border-primary-light rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent focus:bg-white text-lg font-semibold text-primary tabular-nums transition-all"
                                            value={formData.amount}
                                            onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                            Revenue Source (Credit)
                                        </label>
                                        {selectedIncomeAccount && (
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${selectedIncomeAccount.currentBalance >= 0 ? 'bg-primary' : 'bg-red-500'}`} />
                                                <span className="text-[11px] font-semibold text-slate-500">
                                                    Bal: ₹{Math.abs(selectedIncomeAccount.currentBalance).toFixed(2)} {selectedIncomeAccount.currentBalance >= 0 ? 'Dr' : 'Cr'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <SearchableSelect
                                        options={incomeLedgers.map(l => ({ value: l.id, label: `${l.name} (${l.group?.name})` }))}
                                        value={formData.incomeAccount}
                                        onChange={val => setFormData({ ...formData, incomeAccount: val })}
                                        placeholder="Select Income/Party Ledger..."
                                    />
                                    <p className="text-[11px] font-semibold text-slate-400 mt-2 uppercase italic">The account from which funds are coming (Payer).</p>
                                </div>

                                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                            Deposit Account (Debit)
                                        </label>
                                        {selectedReceiptAccount && (
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${selectedReceiptAccount.currentBalance >= 0 ? 'bg-primary' : 'bg-red-500'}`} />
                                                <span className="text-[11px] font-semibold text-slate-500">
                                                    Bal: ₹{Math.abs(selectedReceiptAccount.currentBalance).toFixed(2)} {selectedReceiptAccount.currentBalance >= 0 ? 'Dr' : 'Cr'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <SearchableSelect
                                        options={cashBankLedgers.map(l => ({ value: l.id, label: l.name }))}
                                        value={formData.receiptAccount}
                                        onChange={val => setFormData({ ...formData, receiptAccount: val })}
                                        placeholder="Select Cash/Bank Ledger..."
                                    />
                                    <p className="text-[11px] font-semibold text-slate-400 mt-2 uppercase italic">The account receiving the funds.</p>
                                </div>
                            </div>

                            <div className="mb-8">
                                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Detailed Narration</label>
                                <textarea
                                    required
                                    rows="2"
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent focus:bg-white text-[11px] font-semibold uppercase text-slate-800 transition-all resize-none italic"
                                    value={formData.narration}
                                    onChange={e => setFormData({ ...formData, narration: e.target.value })}
                                    placeholder="Enter receipt details, invoice source, etc..."
                                />
                            </div>

                            <div className="flex items-center gap-4 pt-6 border-t border-slate-100">
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex-1 bg-primary text-white py-3.5 rounded-lg font-semibold text-[11px] uppercase tracking-widest hover:bg-primary-dark shadow-md hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    <FiSave size={16} />
                                    {isSubmitting ? 'PROCESSING...' : (editId ? 'UPDATE VOUCHER' : 'POST RECEIPT')}
                                </button>
                                {editId && (
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="px-8 py-3.5 rounded-lg font-semibold text-[11px] uppercase tracking-widest border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all"
                                    >
                                        CANCEL
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 flex items-center gap-3 border-l-4 border-primary shadow-sm">
                        <div className="w-6 h-6 rounded bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">!</div>
                        <p className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                            Receipt vouchers increase cash/bank balances immediately. Verify physical cash or bank confirmation before posting.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="table-modern w-full">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200">
                                        <th style={{ width: '12%' }} className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-left">Date</th>
                                        <th style={{ width: '10%' }} className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-left">Branch</th>
                                        <th style={{ width: '15%' }} className="text-center px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Voucher No</th>
                                        <th style={{ width: '38%' }} className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-left">Transaction Detail</th>
                                        <th style={{ width: '15%' }} className="text-right px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Amount (₹)</th>
                                        <th style={{ width: '10%' }} className="text-center px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {historyLoading ? (
                                        <tr>
                                            <td colSpan="6" className="px-6 py-16 text-center text-slate-400">
                                                <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent mx-auto mb-4"></div>
                                                <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Syncing Registry...</span>
                                            </td>
                                        </tr>
                                    ) : vouchers.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="px-6 py-16 text-center text-slate-400 font-semibold uppercase tracking-widest text-[11px]">
                                                No receipt history detected
                                            </td>
                                        </tr>
                                    ) : (
                                        vouchers.map(v => (
                                            <tr key={v.id} className="hover:bg-slate-50/50 transition-colors group border-b border-slate-100 last:border-0">
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] font-semibold text-slate-800 tracking-tight uppercase">
                                                            {new Date(v.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                        </span>
                                                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-tighter">
                                                            REF: {v.reference || '-'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-[11px] font-semibold text-slate-600 uppercase">{v.branch?.name || '-'}</span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="text-[11px] font-semibold text-slate-900 font-mono bg-slate-100 px-2 py-1 rounded border border-slate-200">{v.voucherNumber}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col gap-1.5 min-w-[320px]">
                                                        {v.entries.map((e, idx) => (
                                                            <div key={idx} className="flex items-start gap-3">
                                                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border uppercase tracking-widest w-16 text-center flex-shrink-0 ${e.debitLedgerId ? 'bg-primary-light/10 text-primary border-primary/20' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                                                                    {e.debitLedgerId ? 'DEBIT' : 'CREDIT'}
                                                                </span>
                                                                <span className="text-[11px] font-semibold text-slate-800 mt-0.5 truncate max-w-[180px] uppercase" title={e.debitLedger?.name || e.creditLedger?.name || 'Unknown'}>
                                                                    {e.debitLedger?.name || e.creditLedger?.name || 'Unknown'}
                                                                </span>
                                                                <span className="text-[11px] font-semibold text-slate-500 mt-0.5 ml-auto font-mono whitespace-nowrap">
                                                                    ₹{parseFloat(e.amount || v.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                </span>
                                                            </div>
                                                        ))}
                                                        {v.narration && (
                                                            <div className="mt-1 bg-slate-50/80 p-2 rounded border border-slate-100">
                                                                <p className="text-[11px] font-semibold text-slate-500 italic line-clamp-2 uppercase" title={v.narration}>
                                                                    "{v.narration}"
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex flex-col items-end gap-1.5">
                                                        <span className="text-base font-semibold text-slate-900 font-mono tracking-tight">
                                                            ₹{parseFloat(v.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </span>
                                                        {v.status === 'CANCELLED' ? (
                                                            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-semibold uppercase tracking-widest border border-red-200">Reversed</span>
                                                        ) : (
                                                            <span className="px-2 py-0.5 rounded-full bg-primary-light/10 text-primary text-[11px] font-semibold uppercase tracking-widest border border-primary/20">Received</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => setPrintVoucher(v)}
                                                            className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded transition-colors"
                                                            title="Print"
                                                        >
                                                            <FiPrinter size={14} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleEdit(v)}
                                                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                            title="Edit"
                                                        >
                                                            <FiEdit2 size={14} />
                                                        </button>
                                                        <button
                                                            onClick={async () => {
                                                                const wsSettings = await api.get('/whatsapp/settings').then(r => r.data).catch(() => null);
                                                                if (!wsSettings?.apiKey) return toast.error('WhatsApp not configured');

                                                                const creditEntry = v.entries.find(e => e.creditLedgerId);
                                                                const custRes = await api.get('/customers').catch(() => ({ data: [] }));
                                                                const customer = custRes.data.find(c => c.name === creditEntry?.creditLedger?.name);
                                                                const phone = customer?.phone;

                                                                if (!phone) return toast.error('Customer phone missing');

                                                                let msg = wsSettings.paymentTemplate || '';
                                                                msg = msg.replace(/\[\[customer_name\]\]/g, customer.name)
                                                                    .replace(/\[\[total_amount\]\]/g, `₹${parseFloat(v.totalAmount).toFixed(2)}`)
                                                                    .replace(/\[\[reference\]\]/g, v.voucherNumber)
                                                                    .replace(/\[\[company_name\]\]/g, 'Our Store');

                                                                try {
                                                                    await api.post('/whatsapp/send', { mobile: phone, message: msg });
                                                                    toast.success('WhatsApp Sent!');
                                                                } catch (err) {
                                                                    toast.error('WhatsApp failed');
                                                                }
                                                            }}
                                                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                                                            title="Send WhatsApp"
                                                        >
                                                            <FiMessageSquare size={14} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteClick(v.id)}
                                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                            title="Void"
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
                </div>
            )}

            <ProfessionalModal
                isOpen={isSaveModalOpen}
                onClose={() => setIsSaveModalOpen(false)}
                onConfirm={confirmSave}
                type="primary"
                title={editId ? "Update Receipt Voucher" : "Post Receipt Voucher"}
                message={editId ? "Confirm that you want to apply these adjustments to the existing voucher." : "This will create a new receipt voucher and update ledger balances immediately."}
                confirmText={editId ? "Update Now" : "Post Receipt"}
                details={[
                    { label: 'Voucher Date', value: formData.date },
                    { label: 'Received To', value: ledgers.find(l => l.id == formData.receiptAccount)?.name || 'N/A' },
                    { label: 'Amount', value: `₹${parseFloat(formData.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
                    { label: 'Reference', value: formData.reference || 'N/A' }
                ]}
            />
        </div>
    );
}
