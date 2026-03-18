import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiTrash2, FiSave, FiList, FiEdit2, FiSearch, FiCalendar, FiPrinter, FiX } from 'react-icons/fi';
import ProfessionalModal from '@/components/ProfessionalModal';
import AccountingVoucherPrint from '@/components/AccountingVoucherPrint';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm, showConfirm, showSuccess, showError } from '@/utils/sweetAlert';

export default function JournalEntry() {
    const [ledgers, setLedgers] = useState([]);
    const [activeTab, setActiveTab] = useState('history');
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        narration: '',
        reference: '',
        branchId: ''
    });
    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);

    // Grid Entries State: Unified array of objects
    const [entries, setEntries] = useState([
        { ledgerId: '', debitAmount: '', creditAmount: '', description: '' },
        { ledgerId: '', debitAmount: '', creditAmount: '', description: '' }
    ]);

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
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
                const u = JSON.parse(storedUser);
                setUser(u);
                setFormData(prev => ({ ...prev, branchId: u.branchId }));
            }

            const [ledgerRes, branchRes] = await Promise.all([
                api.get('/accounting/ledgers'),
                api.get('/branches')
            ]);
            setLedgers(ledgerRes.data);
            setBranches(branchRes.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load initial data');
        }
    };

    const fetchHistory = async () => {
        setHistoryLoading(true);
        try {
            const res = await api.get('/accounting/vouchers?voucherType=JOURNAL');
            setVouchers(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load voucher history');
        } finally {
            setHistoryLoading(false);
        }
    };

    const addRow = () => {
        setEntries([...entries, { ledgerId: '', debitAmount: '', creditAmount: '', description: '' }]);
    };

    const removeRow = (index) => {
        if (entries.length > 2) {
            setEntries(entries.filter((_, i) => i !== index));
        }
    };

    const updateEntry = (index, field, value) => {
        const updated = [...entries];

        // If updating debit, clear credit and vice versa
        if (field === 'debitAmount' && value !== '') {
            updated[index].creditAmount = '';
        } else if (field === 'creditAmount' && value !== '') {
            updated[index].debitAmount = '';
        }

        updated[index][field] = value;
        setEntries(updated);
    };

    const totalDebit = entries.reduce((sum, e) => sum + (parseFloat(e.debitAmount) || 0), 0);
    const totalCredit = entries.reduce((sum, e) => sum + (parseFloat(e.creditAmount) || 0), 0);
    const difference = Math.abs(totalDebit - totalCredit);
    const isBalanced = difference < 0.01 && totalDebit > 0;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!isBalanced) {
            toast.error(`Voucher is not balanced. Current Difference: ₹${difference.toFixed(2)}`);
            return;
        }

        // Validate that all rows have a ledger and an amount
        const invalidRows = entries.filter(e => !e.ledgerId || (!e.debitAmount && !e.creditAmount));
        if (invalidRows.length > 0) {
            toast.error('Please ensure all rows have a ledger and an amount (Debit or Credit)');
            return;
        }

        // Open professional confirmation instead of immediate submit
        setIsSaveModalOpen(true);
    };

    const confirmSave = async () => {
        setIsSaveModalOpen(false);
        setIsSubmitting(true);
        try {
            const apiEntries = entries.map(e => ({
                ledgerId: e.ledgerId,
                type: e.debitAmount ? 'DEBIT' : 'CREDIT',
                amount: parseFloat(e.debitAmount || e.creditAmount),
                description: e.description
            }));

            let res;
            if (editId) {
                const updatePayload = {
                    ...formData,
                    entries: apiEntries,
                    totalAmount: totalDebit
                };
                res = await api.put(`/accounting/vouchers/${editId}`, updatePayload);
                showSuccess('Updated!', 'Journal entry updated successfully!');
            } else {
                res = await api.post('/accounting/vouchers/journal', {
                    ...formData,
                    branchId: formData.branchId,
                    entries: apiEntries
                });
                showSuccess('Success!', `Journal entry ${res.data.voucherNumber} created successfully!`);
            }

            const savedVoucher = res.data;
            const printResult = await showConfirm('Print Voucher?', 'Journal entry saved. Do you want to print the voucher?', 'info', 'Yes, Print');
            if (printResult.isConfirmed) {
                const fullVoucher = await api.get(`/accounting/vouchers/${savedVoucher.id}`);
                setPrintVoucher(fullVoucher.data);
            }

            resetForm();
            setActiveTab('history');
            fetchHistory();
            fetchLedgers();
        } catch (err) {
            showError('Error!', err.response?.data?.error || 'Failed to save journal entry');
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setFormData({
            date: new Date().toISOString().split('T')[0],
            narration: '',
            reference: '',
            branchId: user?.branchId || ''
        });
        setEntries([
            { ledgerId: '', debitAmount: '', creditAmount: '', description: '' },
            { ledgerId: '', debitAmount: '', creditAmount: '', description: '' }
        ]);
        setEditId(null);
    };

    const handleEdit = (v) => {
        setEditId(v.id);
        setFormData({
            date: new Date(v.date).toISOString().split('T')[0],
            narration: v.narration || '',
            reference: v.reference || ''
        });

        // Map original API entries back to grid format
        const gridEntries = v.entries.map(e => ({
            ledgerId: e.debitLedgerId || e.creditLedgerId,
            debitAmount: e.debitLedgerId ? e.amount : '',
            creditAmount: e.creditLedgerId ? e.amount : '',
            description: e.description || ''
        }));
        setEntries(gridEntries);
        setActiveTab('create');
    };

    const handleDeleteClick = async (id) => {
        const result = await showDeleteConfirm('Confirm Cancellation', 'Are you sure you want to void this journal entry? This will immediately reverse all ledger impacts.');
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

    // Filter vouchers based on search
    const filteredVouchers = vouchers.filter(v =>
        v.voucherNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.narration?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.entries?.some(e => e.debitLedger?.name?.toLowerCase().includes(searchTerm.toLowerCase()) || e.creditLedger?.name?.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    return (
        <div className="w-full p-4 md:p-6 min-h-screen bg-slate-50/50">
            {printVoucher && (
                <AccountingVoucherPrint
                    voucher={printVoucher}
                    onClose={() => setPrintVoucher(null)}
                />
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-4">
                    <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-sm flex items-center gap-2">
                        <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Branch</label>
                        <select
                            className="bg-transparent text-[11px] font-semibold text-slate-700 outline-none min-w-[150px] uppercase"
                            value={formData.branchId}
                            onChange={e => setFormData({ ...formData, branchId: e.target.value })}
                            disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                        >
                            <option value="">Select Branch</option>
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-800 flex items-center gap-3">
                        Journal Voucher
                    </h1>
                    <p className="text-slate-500 text-[11px] font-semibold uppercase mt-1">{filteredVouchers.length} vouchers</p>
                </div>

                <div className="flex gap-3">
                    <button
                        onClick={() => { setActiveTab('create'); if (!editId) resetForm(); }}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-[11px] uppercase flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm"
                    >
                        <FiPlus size={16} /> Add Journal
                    </button>
                </div>
            </header>

            {activeTab === 'history' && (
                <div className="mb-4">
                    <div className="relative max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search journals by number, reference, or ledger..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-[11px] font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            )}

            {activeTab === 'create' ? (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex justify-between items-center mb-4">
                        <button
                            onClick={() => { setActiveTab('history'); resetForm(); }}
                            className="text-slate-500 hover:text-slate-800 font-semibold text-[11px] uppercase flex items-center gap-2"
                        >
                            ← Back to Journals List
                        </button>
                    </div>
                    <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
                        {/* Status Bar */}
                        <div className={`px-6 py-2 flex justify-between items-center ${isBalanced ? 'bg-primary' : 'bg-red-600'} transition-colors duration-500`}>
                            <div className="flex items-center gap-4">
                                <span className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Transaction Status:</span>
                                <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                                    {isBalanced ? 'READY TO POST (BALANCED)' : `UNBALANCED (DIFF: ₹${difference.toFixed(2)})`}
                                </span>
                            </div>
                            {editId && (
                                <button onClick={resetForm} className="text-[11px] font-semibold text-white uppercase tracking-wider hover:underline flex items-center gap-1">
                                    <FiX size={14} /> Cancel Editing
                                </button>
                            )}
                        </div>

                        <form onSubmit={handleSubmit} className="p-6">
                            {/* Meta Grid */}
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
                                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-[11px] font-semibold uppercase transition-all"
                                        value={formData.reference}
                                        onChange={e => setFormData({ ...formData, reference: e.target.value })}
                                        placeholder="Ex: BN-1002"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Voucher Serial</label>
                                    <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 h-[46px]">
                                        <div className="w-6 h-6 rounded bg-white border border-slate-200 flex items-center justify-center font-semibold text-xs text-slate-800">
                                            #
                                        </div>
                                        <span className="text-[11px] font-semibold text-slate-700 uppercase">{editId ? 'Editing Mode' : 'Auto Allocation'}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Entry Table Grid */}
                            <div className="border border-primary-light rounded-lg mb-6 shadow-sm overflow-hidden">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-primary-dark">
                                            <th className="px-5 py-3 text-[11px] font-semibold text-white uppercase tracking-wider w-[40%]">Account Particulars</th>
                                            <th className="px-5 py-3 text-[11px] font-semibold text-white uppercase tracking-wider w-[18%] text-right bg-primary-dark/80">Debit (Dr)</th>
                                            <th className="px-5 py-3 text-[11px] font-semibold text-white uppercase tracking-wider w-[18%] text-right bg-primary-dark/80">Credit (Cr)</th>
                                            <th className="px-5 py-3 text-[11px] font-semibold text-white uppercase tracking-wider w-[18%]">Line Narration</th>
                                            <th className="px-5 py-3 text-center w-[6%] text-white/40">#</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {entries.map((entry, idx) => {
                                            const selectedLedger = ledgers.find(l => l.id == entry.ledgerId);
                                            return (
                                                <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-3 py-2">
                                                        <div className="flex flex-col gap-1">
                                                            <SearchableSelect
                                                                options={ledgers.map(l => ({ value: l.id, label: `${l.name} (${l.group?.name})` }))}
                                                                value={entry.ledgerId}
                                                                onChange={val => updateEntry(idx, 'ledgerId', val)}
                                                                placeholder="Select Account..."
                                                                className="h-10"
                                                            />
                                                            {selectedLedger && (
                                                                <div className="flex items-center gap-2 pl-2">
                                                                    <div className={`w-1.5 h-1.5 rounded-full ${selectedLedger.currentBalance >= 0 ? 'bg-primary' : 'bg-red-500'}`} />
                                                                    <span className="text-[11px] font-semibold text-slate-400 uppercase">
                                                                        Balance: ₹{Math.abs(selectedLedger.currentBalance).toFixed(2)} {selectedLedger.currentBalance >= 0 ? 'Dr' : 'Cr'}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 bg-red-50/10 group-hover:bg-red-50/30 transition-colors">
                                                        <div className="relative">
                                                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-red-300">₹</span>
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                className="w-full pl-5 pr-2 py-2 bg-transparent border border-transparent focus:border-red-500 focus:ring-0 rounded-lg text-[11px] font-semibold text-red-600 text-right tabular-nums transition-all outline-none"
                                                                value={entry.debitAmount}
                                                                onChange={e => updateEntry(idx, 'debitAmount', e.target.value)}
                                                                placeholder="0.00"
                                                            />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 bg-primary-light/10 group-hover:bg-primary-light/30 transition-colors">
                                                        <div className="relative">
                                                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-primary-light">₹</span>
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                className="w-full pl-5 pr-2 py-2 bg-transparent border border-transparent focus:border-primary focus:ring-0 rounded-lg text-[11px] font-semibold text-primary text-right tabular-nums transition-all outline-none"
                                                                value={entry.creditAmount}
                                                                onChange={e => updateEntry(idx, 'creditAmount', e.target.value)}
                                                                placeholder="0.00"
                                                            />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 border-x border-slate-100">
                                                        <input
                                                            type="text"
                                                            className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-primary focus:border-primary rounded-lg text-[11px] font-semibold uppercase text-slate-600 p-2 transition-all outline-none italic"
                                                            value={entry.description}
                                                            onChange={e => updateEntry(idx, 'description', e.target.value)}
                                                            placeholder="Line narration..."
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => removeRow(idx)}
                                                            className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-all"
                                                            disabled={entries.length <= 2}
                                                        >
                                                            <FiTrash2 size={16} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-primary-dark text-white">
                                            <td className="px-5 py-3">
                                                <button
                                                    type="button"
                                                    onClick={addRow}
                                                    className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-2 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-all border border-white/10"
                                                >
                                                    <FiPlus size={12} /> Add Line Item
                                                </button>
                                            </td>
                                            <td className="px-5 py-3 text-right bg-primary-dark/80">
                                                <div className="flex flex-col text-right">
                                                    <span className="text-[9px] font-semibold text-white/50 uppercase tracking-widest">Total DR</span>
                                                    <span className="text-sm font-semibold tabular-nums">₹{totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3 text-right bg-primary-dark/80">
                                                <div className="flex flex-col text-right">
                                                    <span className="text-[9px] font-semibold text-white/50 uppercase tracking-widest">Total CR</span>
                                                    <span className="text-sm font-semibold tabular-nums">₹{totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                            </td>
                                            <td colSpan="2" className="px-5 py-3 bg-primary-darker/20">
                                                <div className="flex flex-col items-center">
                                                    <span className="text-[9px] font-semibold text-white/50 uppercase tracking-widest">Difference</span>
                                                    <span className={`text-sm font-semibold tabular-nums ${difference === 0 ? 'text-primary' : 'text-orange-400'}`}>
                                                        ₹{difference.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Narration */}
                            <div className="mb-8">
                                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Main Narration / Remarks</label>
                                <textarea
                                    required
                                    rows="2"
                                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary text-[11px] font-semibold uppercase text-slate-800 transition-all resize-none italic"
                                    value={formData.narration}
                                    onChange={e => setFormData({ ...formData, narration: e.target.value })}
                                    placeholder="Enter the overall purpose or description of this journal entry..."
                                />
                            </div>

                            {/* Action Row */}
                            <div className="flex flex-col md:flex-row items-center gap-6 pt-6 border-t border-slate-100">
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !isBalanced}
                                    className="w-full md:w-auto px-8 py-4 bg-primary text-white rounded-xl font-semibold text-[11px] uppercase tracking-widest hover:bg-primary-dark hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    <FiSave size={18} />
                                    {isSubmitting ? 'PROCESSING...' : (editId ? 'UPDATE VOUCHER' : 'POST JOURNAL ENTRY')}
                                </button>

                                <div className="hidden md:block flex-grow" />

                                <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full ${isBalanced ? 'bg-primary' : 'bg-red-500'}`} />
                                    <span className={`text-[11px] font-semibold uppercase tracking-wider ${isBalanced ? 'text-primary' : 'text-red-500'}`}>
                                        {isBalanced ? 'Integrity Check Passed' : 'Manual Balancing Required'}
                                    </span>
                                </div>
                            </div>
                        </form>
                    </div>

                    {/* Pro Tip */}
                    <div className="bg-slate-800 rounded-xl p-3 flex items-center gap-3 border-l-4 border-primary shadow-sm">
                        <div className="w-6 h-6 rounded bg-primary/20 flex items-center justify-center text-primary font-bold text-xs">!</div>
                        <p className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                            Journal entries must balance to zero. Ensure total debits equal total credits before posting.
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
                                        <th style={{ width: '10%' }} className="text-center px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Branch</th>
                                        <th style={{ width: '15%' }} className="text-center px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Voucher No</th>
                                        <th style={{ width: '43%' }} className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-left">Particulars / Narration</th>
                                        <th style={{ width: '15%' }} className="text-right px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Amount (₹)</th>
                                        <th style={{ width: '5%' }} className="text-center px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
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
                                                No ledger activity found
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
                                                <td className="px-6 py-4 text-center">
                                                    <span className="text-[11px] font-semibold text-slate-600 uppercase">{v.branch?.name || '-'}</span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="text-[11px] font-semibold text-slate-900 font-mono bg-slate-100 px-2 py-1 rounded border border-slate-200">{v.voucherNumber}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col gap-2 max-w-sm">
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {v.entries.map((e, idx) => (
                                                                <span key={idx} className={`text-[11px] font-semibold px-2 py-0.5 rounded uppercase border ${e.debitLedgerId ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-primary-light/10 text-primary border-primary/20'}`}>
                                                                    {e.debitLedger?.name || e.creditLedger?.name}
                                                                </span>
                                                            ))}
                                                        </div>
                                                        {v.narration && (
                                                            <p className="text-[11px] font-semibold text-slate-500 italic truncate bg-slate-50 p-1 rounded uppercase" title={v.narration}>
                                                                "{v.narration}"
                                                            </p>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-base font-semibold text-slate-900 font-mono tracking-tight">
                                                        ₹{parseFloat(v.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            onClick={() => setPrintVoucher(v)}
                                                            className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                                                            title="Print Voucher"
                                                        >
                                                            <FiPrinter size={15} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleEdit(v)}
                                                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                                            title="Adjustment / Edit"
                                                        >
                                                            <FiEdit2 size={15} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteClick(v.id)}
                                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                            title="Void Voucher"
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
                title={editId ? "Update Journal Entry" : "Post Journal Entry"}
                message={editId ? "Confirm that you want to apply these adjustments to the existing voucher." : "This will create a new journal entry and update ledger balances immediately."}
                confirmText={editId ? "Update Now" : "Post Entry"}
                details={[
                    { label: 'Voucher Date', value: formData.date },
                    { label: 'Account Items', value: entries.filter(e => e.ledgerId).length },
                    { label: 'Total Value', value: `₹${totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
                    { label: 'Status', value: 'BALANCED' }
                ]}
            />
        </div>
    );
}
