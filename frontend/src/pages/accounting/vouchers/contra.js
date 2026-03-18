import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiRefreshCw, FiSave, FiList, FiPlus, FiTrash2, FiEdit2, FiSearch, FiCalendar, FiPrinter } from 'react-icons/fi';
import ProfessionalModal from '@/components/ProfessionalModal';
import AccountingVoucherPrint from '@/components/AccountingVoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm, showConfirm, showSuccess, showError } from '@/utils/sweetAlert';

export default function ContraEntry() {
    const [ledgers, setLedgers] = useState([]);
    const [activeTab, setActiveTab] = useState('history');
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        fromAccount: '',
        toAccount: '',
        amount: '',
        narration: '',
        reference: '',
        branchId: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    // History State
    const [vouchers, setVouchers] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [editId, setEditId] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

    // Branch State
    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);
    const isGlobal = user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE');

    // Print State
    const [printVoucher, setPrintVoucher] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            api.get('/branches').then(res => {
                setBranches(res.data);
                const bId = u.branchId?.toString() || res.data[0]?.id?.toString() || '';
                setFormData(prev => ({ ...prev, branchId: bId }));
            });
        }
    }, []);

    useEffect(() => {
        if (formData.branchId) {
            fetchLedgers();
            fetchHistory();
        }
    }, [formData.branchId]);

    const fetchLedgers = async () => {
        try {
            const res = await api.get(`/accounting/ledgers?branchId=${formData.branchId}`);
            setLedgers(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load ledgers');
        }
    };

    const fetchHistory = async () => {
        setHistoryLoading(true);
        try {
            const res = await api.get(`/accounting/vouchers?voucherType=CONTRA&branchId=${formData.branchId}`);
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
        if (formData.fromAccount === formData.toAccount) {
            return toast.error('From and To accounts cannot be the same');
        }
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
                    voucherType: 'CONTRA'
                });
                showSuccess('Updated!', 'Contra entry updated successfully!');
            } else {
                res = await api.post('/accounting/vouchers/contra', formData);
                showSuccess('Success!', `Contra entry ${res.data.voucherNumber} created successfully!`);
            }

            const savedVoucher = res.data;
            const printResult = await showConfirm('Print Voucher?', 'Entry saved. Do you want to print the voucher?', 'info', 'Yes, Print');
            if (printResult.isConfirmed) {
                const fullVoucher = await api.get(`/accounting/vouchers/${savedVoucher.id}`);
                setPrintVoucher(fullVoucher.data);
            }

            resetForm();
            setActiveTab('history');
            fetchHistory();
            fetchLedgers();
        } catch (err) {
            showError('Error!', err.response?.data?.error || 'Failed to save contra entry');
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({
            date: new Date().toISOString().split('T')[0],
            fromAccount: '',
            toAccount: '',
            amount: '',
            narration: '',
            reference: '',
            branchId: user?.branchId?.toString() || branches[0]?.id?.toString() || ''
        });
        setEditId(null);
    };

    const handleEdit = (v) => {
        setEditId(v.id);
        const debitEntry = v.entries.find(e => e.debitLedgerId);
        const creditEntry = v.entries.find(e => e.creditLedgerId);

        setFormData({
            date: new Date(v.date).toISOString().split('T')[0],
            fromAccount: creditEntry?.creditLedgerId || '',
            toAccount: debitEntry?.debitLedgerId || '',
            amount: v.totalAmount,
            narration: v.narration || '',
            reference: v.reference || '',
            branchId: v.branchId?.toString() || ''
        });
        setActiveTab('create');
    };

    const handleDeleteClick = async (id) => {
        const result = await showDeleteConfirm('Confirm Cancellation', 'Are you sure you want to void this contra entry? This will immediately reverse all ledger impacts.');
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

    // Filter cash and bank ledgers
    const cashBankLedgers = ledgers.filter(l =>
        (l.group?.name === 'Bank Accounts' || l.group?.name === 'Cash-in-Hand' || l.group?.name === 'Current Assets') &&
        (l.name.toLowerCase().includes('cash') || l.name.toLowerCase().includes('bank') || l.name.toLowerCase().includes('paytm') || l.name.toLowerCase().includes('upi'))
    );

    const selectedFromAccount = ledgers.find(l => l.id == formData.fromAccount);
    const selectedToAccount = ledgers.find(l => l.id == formData.toAccount);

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
                        Contra Entry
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
                        <FiPlus size={16} /> Add Contra
                    </button>
                </div>
            </header>

            {activeTab === 'history' && (
                <div className="mb-4">
                    <div className="relative max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search contra entries by number, reference, or ledger..."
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
                            ← Back to Contra List
                        </button>
                    </div>
                    <div className="bg-white rounded-xl shadow-md border border-slate-200">
                        {/* Status / Header Bar */}
                        <div className={`px-6 py-2 flex justify-between items-center ${editId ? 'bg-primary-dark/90' : 'bg-primary'} transition-colors rounded-t-xl`}>
                            <div className="flex items-center gap-4">
                                <span className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Type:</span>
                                <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                                    {editId ? 'AMENDMENT MODE' : 'INTERNAL BANK/CASH CONTRA'}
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
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Reference No. (Optional)</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-[11px] font-semibold uppercase transition-all font-mono"
                                        value={formData.reference}
                                        onChange={e => setFormData({ ...formData, reference: e.target.value })}
                                        placeholder="EX: BK-1002, IMPS, etc."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 text-primary">Transfer Amount (₹)</label>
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

                            <div className="flex flex-col md:flex-row items-center gap-6 mb-8">
                                <div className="flex-1 w-full p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                            Transfer From (Credit)
                                        </label>
                                        {selectedFromAccount && (
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${selectedFromAccount.currentBalance >= 0 ? 'bg-primary' : 'bg-red-500'}`} />
                                                <span className="text-[11px] font-semibold text-slate-500">
                                                    Bal: ₹{Math.abs(selectedFromAccount.currentBalance).toFixed(2)} {selectedFromAccount.currentBalance >= 0 ? 'Dr' : 'Cr'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <SearchableSelect
                                        options={cashBankLedgers.map(l => ({ value: l.id, label: l.name }))}
                                        value={formData.fromAccount}
                                        onChange={val => setFormData({ ...formData, fromAccount: val })}
                                        placeholder="Select Source Account..."
                                    />
                                    <p className="text-[11px] font-semibold text-slate-400 mt-2 uppercase italic">Funds will be deducted from this ledger.</p>
                                </div>

                                <div className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white shadow-sm border border-slate-100 -mx-5 z-10 text-primary">
                                    <FiRefreshCw size={18} />
                                </div>

                                <div className="flex-1 w-full p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                            Transfer To (Debit)
                                        </label>
                                        {selectedToAccount && (
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${selectedToAccount.currentBalance >= 0 ? 'bg-primary' : 'bg-red-500'}`} />
                                                <span className="text-[11px] font-semibold text-slate-500">
                                                    Bal: ₹{Math.abs(selectedToAccount.currentBalance).toFixed(2)} {selectedToAccount.currentBalance >= 0 ? 'Dr' : 'Cr'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <SearchableSelect
                                        options={cashBankLedgers.map(l => ({ value: l.id, label: l.name }))}
                                        value={formData.toAccount}
                                        onChange={val => setFormData({ ...formData, toAccount: val })}
                                        placeholder="Select Destination Account..."
                                    />
                                    <p className="text-[11px] font-semibold text-slate-400 mt-2 uppercase italic">Funds will be added to this ledger.</p>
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
                                    placeholder="E.g. Cash deposited in bank, internal fund transfer, etc..."
                                />
                            </div>

                            <div className="flex items-center gap-4 pt-6 border-t border-slate-100">
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex-1 bg-primary text-white py-3.5 rounded-lg font-semibold text-[11px] uppercase tracking-widest hover:bg-primary-dark shadow-md hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    <FiSave size={16} />
                                    {isSubmitting ? 'PROCESSING...' : (editId ? 'UPDATE ENTRY' : 'POST CONTRA ENTRY')}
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
                            Contra entries are internal transfers. They do not affect the net worth of the business, only its liquidity distribution.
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
                                                No contra history detected
                                            </td>
                                        </tr>
                                    ) : (
                                        vouchers.map(v => {
                                            const debitEntry = v.entries.find(e => e.debitLedgerId);
                                            const creditEntry = v.entries.find(e => e.creditLedgerId);
                                            return (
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
                                                        <div className="flex flex-col gap-2">
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-primary-light/10 text-primary border border-primary/20 uppercase tracking-wider w-16 text-center">DEBIT TO</span>
                                                                <span className="text-[11px] font-semibold text-slate-800 uppercase">{debitEntry?.debitLedger?.name || 'Unknown'}</span>
                                                            </div>
                                                            <div className="flex items-center gap-3">
                                                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-100 uppercase tracking-wider w-16 text-center">CREDIT FROM</span>
                                                                <span className="text-[11px] font-semibold text-slate-800 uppercase">{creditEntry?.creditLedger?.name || 'Unknown'}</span>
                                                            </div>
                                                            {v.narration && (
                                                                <p className="text-[11px] font-semibold text-slate-500 italic truncate max-w-sm mt-1 bg-slate-50 p-1 rounded uppercase" title={v.narration}>
                                                                    "{v.narration}"
                                                                </p>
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
                                                                <span className="px-2 py-0.5 rounded-full bg-primary-light/10 text-primary text-[11px] font-semibold uppercase tracking-widest border border-primary/20">Balanced</span>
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
                                                                onClick={() => handleDeleteClick(v.id)}
                                                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                                title="Void"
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
                </div>
            )}

            <ProfessionalModal
                isOpen={isSaveModalOpen}
                onClose={() => setIsSaveModalOpen(false)}
                onConfirm={confirmSave}
                type="primary"
                title={editId ? "Update Contra Entry" : "Post Contra Entry"}
                message={editId ? "Confirm that you want to apply these adjustments to the existing entry." : "This will create a new contra entry and update ledger balances immediately."}
                confirmText={editId ? "Update Now" : "Post Contra"}
                details={[
                    { label: 'Voucher Date', value: formData.date },
                    { label: 'Transfer From', value: ledgers.find(l => l.id == formData.fromAccount)?.name || 'N/A' },
                    { label: 'Transfer To', value: ledgers.find(l => l.id == formData.toAccount)?.name || 'N/A' },
                    { label: 'Amount', value: `₹${parseFloat(formData.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` }
                ]}
            />
        </div>
    );
}
