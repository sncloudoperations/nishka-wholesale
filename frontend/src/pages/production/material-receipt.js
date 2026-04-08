import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiTrash2, FiSave, FiUser, FiFileText, FiTarget, FiEdit2, FiPrinter } from 'react-icons/fi';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { toast } from 'react-toastify';
import MaterialReceiptPreviewModal from '@/components/MaterialReceiptPreviewModal';

export default function MaterialReceipt() {
    const [receipts, setReceipts] = useState([]);
    const [workers, setWorkers] = useState([]);
    const [products, setProducts] = useState([]);
    const [jobCards, setJobCards] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [showPrint, setShowPrint] = useState(false);
    const [printData, setPrintData] = useState(null);

    const [formData, setFormData] = useState({
        receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
        date: new Date().toISOString().split('T')[0],
        workerId: '',
        jobCardId: '',
        issueId: '',
        wastageWeight: '',
        pureWeight: '',
        remarks: '',
        items: [{ productId: '', weight: '', quantity: 1, baseTouch: '', pureWeight: '', isSemiFinished: false }],
        branchId: '', // Added for admin
    });

    const [pendingIssues, setPendingIssues] = useState([]);

    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        workerId: '',
        jobCardId: '',
        status: ''
    });

    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);


    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            fetchBranches(); // Fetch for everyone to get bill dates
        }
        fetchInitialData();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (error) {
            console.error('Error fetching branches:', error);
        }
    };


    const fetchInitialData = async () => {
        try {
            const queryParams = new URLSearchParams();
            if (filters.startDate) queryParams.append('startDate', filters.startDate);
            if (filters.endDate) queryParams.append('endDate', filters.endDate);
            if (filters.workerId) queryParams.append('workerId', filters.workerId);
            if (filters.jobCardId) queryParams.append('jobCardId', filters.jobCardId);
            if (filters.status) queryParams.append('status', filters.status);

            const [receiptRes, workerRes, productRes, jcRes] = await Promise.all([
                api.get(`/production/receipts?${queryParams.toString()}`),
                api.get('/users?role=worker'),
                api.get('/products'),
                api.get('/production/job-cards')
            ]);
            setReceipts(receiptRes.data);
            setWorkers(workerRes.data);
            setProducts(productRes.data);
            setJobCards(jcRes.data);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchPendingIssues = async () => {
        if (!formData.workerId) {
            setPendingIssues([]);
            return;
        }
        try {
            const res = await api.get(`/production/pending-issues?workerId=${formData.workerId}${formData.jobCardId ? `&jobCardId=${formData.jobCardId}` : ''}`);
            setPendingIssues(res.data);
        } catch (error) {
            console.error('Error fetching pending issues:', error);
        }
    };

    useEffect(() => {
        fetchPendingIssues();
        // Set default date from branch if modal is opening for new entry
        if (showModal && !editingId) {
            const bId = formData.branchId || user?.branchId;
            if (bId) {
                const branch = branches.find(b => b.id === parseInt(bId));
                if (branch?.billDate) {
                    setFormData(prev => ({ ...prev, date: new Date(branch.billDate).toISOString().split('T')[0] }));
                }
            }
        }
    }, [formData.workerId, formData.jobCardId, showModal, formData.branchId, user, branches]);

    useEffect(() => {
        fetchInitialData();
    }, [filters]);

    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { productId: '', weight: '', quantity: 1, baseTouch: '', pureWeight: '', isSemiFinished: false }]
        });
    };

    const removeItem = (idx) => {
        const newItems = formData.items.filter((_, i) => i !== idx);
        const totalPure = newItems.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0);
        setFormData({ ...formData, items: newItems, pureWeight: totalPure.toFixed(3) });
    };

    const updateItem = (idx, field, value) => {
        const newItems = [...formData.items];
        newItems[idx][field] = value;

        // Auto-calculate pure weight if weight or baseTouch changes
        if (field === 'weight' || field === 'baseTouch' || field === 'pureWeight' || field === 'productId') {
            // Fetch baseTouch from product if productId changes
            if (field === 'productId' && value) {
                const prod = products.find(p => p.id === parseInt(value));
                if (prod && prod.baseTouch !== undefined) {
                    newItems[idx].baseTouch = prod.baseTouch;
                }
            }

            const weight = parseFloat(newItems[idx].weight || 0);
            const baseTouch = parseFloat(newItems[idx].baseTouch || 0);
            if (field !== 'pureWeight' && weight && baseTouch) {
                newItems[idx].pureWeight = (weight * baseTouch / 100).toFixed(3);
            }

            // Recalculate total pure weight
            const totalPure = newItems.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0);
            setFormData(prev => ({ ...prev, items: newItems, pureWeight: totalPure.toFixed(3) }));
        } else {
            setFormData({ ...formData, items: newItems });
        }
    };

    const handlePrint = (receipt) => {
        setPrintData(receipt);
        setShowPrint(true);
    };

    const handleEdit = (receipt) => {
        setEditingId(receipt.id);
        setFormData({
            receiptNumber: receipt.receiptNumber,
            date: new Date(receipt.date).toISOString().split('T')[0],
            workerId: receipt.workerId,
            jobCardId: receipt.jobCardId || '',
            wastageWeight: receipt.wastageWeight,
            pureWeight: receipt.pureWeight,
            remarks: receipt.remarks || '',
            items: receipt.items.map(item => ({
                productId: item.productId,
                weight: item.weight,
                quantity: item.quantity,
                baseTouch: item.baseTouch || '',
                pureWeight: item.pureWeight || '',
                isSemiFinished: item.isSemiFinished || false
            })),
            branchId: receipt.branchId
        });
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Cancel Receipt', 'Are you sure you want to cancel this material receipt? This action cannot be undone.');
        if (result.isConfirmed) {
            try {
                await api.delete(`/production/receipts/${id}`);
                toast.success('Material receipt cancelled successfully');
                fetchInitialData();
            } catch (error) {
                console.error('Error deleting receipt:', error);
                toast.error(error.response?.data?.error || 'Failed to cancel receipt');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation: Prevent over-receipt
        if (formData.issueId) {
            const issue = pendingIssues.find(i => i.id === parseInt(formData.issueId));
            if (issue) {
                const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                const totalPreviouslyReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED' && r.id !== editingId).reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0;
                const balance = totalIssued - totalPreviouslyReceived;
                const currentTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);
                
                if (currentTotal > balance + 0.001) { // 0.001 margin for float precision
                    toast.error(`Entered weight (${currentTotal.toFixed(3)}g) exceeds available balance (${balance.toFixed(3)}g)`);
                    return;
                }
            }
        }

        try {
            if (editingId) {
                await api.put(`/production/receipts/${editingId}`, formData);
                toast.success('Material receipt updated successfully');
            } else {
                await api.post('/production/receipts', formData);
                toast.success('Material receipt saved successfully');
            }
            setShowModal(false);
            setEditingId(null);
            fetchInitialData();
            setFormData({
                receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
                date: new Date().toISOString().split('T')[0],
                workerId: '',
                jobCardId: '',
                issueId: '',
                wastageWeight: '',
                pureWeight: '',
                remarks: '',
                items: [{ productId: '', weight: '', quantity: 1, baseTouch: '', pureWeight: '', isSemiFinished: false }]
            });
        } catch (error) {
            console.error('Error saving receipt:', error);
            const msg = error.response?.data?.error || error.response?.data?.message || 'Failed to save receipt';
            toast.error(`Error: ${msg}`);
        }
    };

    return (
        <div className="p-6 w-full mx-auto max-w-full min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Material Receipt</h1>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Receive finished or semi-finished items from smiths</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 bg-primary text-white hover:opacity-90 px-6 py-2.5 rounded-xl transition-all font-bold shadow-sm"
                    >
                        <FiPlus /> New Receipt
                    </button>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="p-4 rounded-xl border shadow-sm mb-6" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Start Date</label>
                        <input
                            type="date"
                            className="w-full px-3 py-2 border rounded-lg text-xs h-[38px] outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.startDate}
                            onChange={e => setFilters({ ...filters, startDate: e.target.value })}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>End Date</label>
                        <input
                            type="date"
                            className="w-full px-3 py-2 border rounded-lg text-xs h-[38px] outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.endDate}
                            onChange={e => setFilters({ ...filters, endDate: e.target.value })}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Worker</label>
                        <select
                            className="w-full px-3 py-2 border rounded-lg text-xs h-[38px] outline-none focus:ring-1 focus:ring-primary/30 transition-all font-bold"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.workerId}
                            onChange={e => setFilters({ ...filters, workerId: e.target.value })}
                        >
                            <option value="">All Workers</option>
                            {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Status</label>
                        <select
                            className="w-full px-3 py-2 border rounded-lg text-xs h-[38px] outline-none focus:ring-1 focus:ring-primary/30 transition-all font-bold"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.status}
                            onChange={e => setFilters({ ...filters, status: e.target.value })}
                        >
                            <option value="">All Status</option>
                            <option value="RECEIVED">Received</option>
                            <option value="CANCELLED">Cancelled</option>
                        </select>
                    </div>
                    <div className="flex items-center pb-1">
                        <button
                            onClick={() => setFilters({ startDate: '', endDate: '', workerId: '', jobCardId: '', status: '' })}
                            className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors px-2 py-1"
                        >
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            <div className="rounded-[2rem] border shadow-xl overflow-hidden mb-8" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                <div className="overflow-x-auto text-[13px]">
                    <table className="w-full text-left border-collapse">
                        <thead className="border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <tr>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Receipt No</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Date</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Worker</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Job Card</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Issue Wt</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Recd Wt</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Wastage</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Semi Finished</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Status</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                            </tr>
                        </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                        {receipts.map((receipt) => (
                            <tr key={receipt.id} className={receipt.status === 'CANCELLED' ? 'bg-gray-50 opacity-60' : ''}>
                                <td className={`px-6 py-4 font-bold ${receipt.status === 'CANCELLED' ? 'text-gray-400 line-through' : 'text-primary'}`}>{receipt.receiptNumber}</td>
                                <td className="px-6 py-4">{new Date(receipt.date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px]"><FiUser /></div>
                                    {receipt.worker.name}
                                </td>
                                <td className="px-6 py-4">{receipt.jobCard?.jobCardNumber || '-'}</td>
                                <td className="px-6 py-4 font-bold text-gray-600">
                                    {receipt.issue?.items?.reduce((sum, i) => sum + parseFloat(i.weight || 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 font-bold text-primary">
                                    {receipt.items?.reduce((sum, i) => sum + parseFloat(i.weight || 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 text-red-500 font-bold">{receipt.wastageWeight}g</td>
                                <td className="px-6 py-4 text-center">
                                    {receipt.items.some(i => i.isSemiFinished) ? (
                                        <span className="text-purple-600 font-bold bg-purple-50 px-2 py-1 rounded-md">
                                            {receipt.items.filter(i => i.isSemiFinished).reduce((sum, i) => sum + parseFloat(i.weight || 0), 0).toFixed(3)}g
                                        </span>
                                    ) : (
                                        <span className="text-gray-400">-</span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${receipt.status === 'CANCELLED' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                        {receipt.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex justify-center gap-2">
                                        {receipt.status !== 'CANCELLED' && (
                                            <>
                                                <button onClick={() => handleEdit(receipt)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Edit">
                                                    <FiEdit2 size={16} />
                                                </button>
                                                <button onClick={() => handlePrint(receipt)} className="p-1.5 text-primary hover:bg-primary/5 rounded transition-colors" title="Print Invoice">
                                                    <FiPrinter size={16} />
                                                </button>
                                                <button onClick={() => handleDelete(receipt.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors" title="Cancel/Delete">
                                                    <FiTrash2 size={16} />
                                                </button>
                                            </>
                                        )}
                                        {receipt.status === 'CANCELLED' && (
                                            <span className="text-[10px] text-gray-400 font-bold italic">No Actions</span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}

                        {/* Grid Summary Row */}
                        {receipts.length > 0 && (
                            <tr className="bg-slate-50 font-black border-t-2 border-slate-200">
                                <td className="px-6 py-4 text-primary uppercase tracking-wider text-xs">Total Summary</td>
                                <td className="px-6 py-4 text-gray-500 font-bold">{receipts.filter(r => r.status !== 'CANCELLED').length} Active</td>
                                <td className="px-6 py-4"></td>
                                <td className="px-6 py-4 text-gray-700 font-black text-base">
                                    {receipts.reduce((sum, r) => sum + (r.status !== 'CANCELLED' ? (r.issue?.items?.reduce((s, i) => s + parseFloat(i.weight || 0), 0) || 0) : 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 text-primary font-black text-base">
                                    {receipts.reduce((sum, r) => sum + (r.status !== 'CANCELLED' ? r.items.reduce((s, i) => s + parseFloat(i.weight || 0), 0) : 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 text-red-600 font-black text-base">
                                    {receipts.reduce((sum, r) => sum + (r.status !== 'CANCELLED' ? parseFloat(r.wastageWeight || 0) : 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 text-center text-purple-600 font-black text-base">
                                    {receipts.reduce((sum, r) => sum + (r.status !== 'CANCELLED' ? r.items.filter(i => i.isSemiFinished).reduce((s, i) => s + parseFloat(i.weight || 0), 0) : 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4"></td>
                                <td className="px-6 py-4"></td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>

        {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden border flex flex-col animate-in fade-in zoom-in duration-200" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <form onSubmit={handleSubmit} className="flex flex-col h-full min-h-0">
                            <div className="px-6 py-4 border-b flex justify-between items-center" style={{ borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>
                                        {editingId ? 'Edit Material Receipt' : 'New Material Receipt'}
                                    </h2>
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                        {formData.receiptNumber}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setShowModal(false); setEditingId(null); }}
                                    className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                                >
                                    <FiPlus className="rotate-45" size={24} style={{ color: 'var(--text-secondary)' }} />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto flex-1 min-h-0 custom-scrollbar whitespace-normal">
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Receipt No</label>
                                        <input readOnly className="w-full px-3 py-2 bg-gray-50 border rounded-lg outline-none" value={formData.receiptNumber} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Receipt Date</label>
                                        <input type="date" className="w-full px-3 py-2 border rounded-lg" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">From Worker</label>
                                        <select required className="w-full px-3 py-2 border rounded-lg" value={formData.workerId} onChange={e => setFormData({ ...formData, workerId: e.target.value })}>
                                            <option value="">Select Worker</option>
                                            {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Job Card</label>
                                        <select className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-1 focus:ring-primary" value={formData.jobCardId} onChange={e => setFormData({ ...formData, jobCardId: e.target.value, issueId: '' })}>
                                            <option value="">No Job Card</option>
                                            {jobCards.map(jc => <option key={jc.id} value={jc.id}>{jc.jobCardNumber}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase text-primary">Issue Ref</label>
                                        <select className="w-full px-3 py-2 border border-primary/30 rounded-lg outline-none focus:ring-1 focus:ring-primary" value={formData.issueId} onChange={e => {
                                            const issueId = e.target.value;
                                            const issue = pendingIssues.find(i => i.id === parseInt(issueId));
                                            if (issue) {
                                                const totalIssuedWt = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                                                const totalPureWt = issue.items.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0);
                                                setFormData({
                                                    ...formData,
                                                    issueId: issueId,
                                                    jobCardId: issue.jobCardId || '',
                                                    remarks: `Against Issue: ${issue.issueNumber}`,
                                                    pureWeight: totalPureWt.toFixed(3)
                                                });
                                            } else {
                                                setFormData({ ...formData, issueId: '' });
                                            }
                                        }}>
                                            <option value="">Select Issue</option>
                                            {pendingIssues.map(issue => (
                                                <option key={issue.id} value={issue.id}>
                                                    {issue.issueNumber} ({new Date(issue.date).toLocaleDateString()}) - Bal: {
                                                        (issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0) -
                                                            (issue.receipts?.filter(r => r.status !== 'CANCELLED').reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0)
                                                        ).toFixed(3)
                                                    }g
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase text-blue-500">Balance Weight</label>
                                        <div className="w-full px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg font-bold text-blue-600">
                                            {formData.issueId ? (
                                                (() => {
                                                    const issue = pendingIssues.find(i => i.id === parseInt(formData.issueId));
                                                    if (!issue) return '0.000g';
                                                    const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                                                    const totalReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED').reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0;
                                                    return (totalIssued - totalReceived).toFixed(3) + 'g';
                                                })()
                                            ) : '0.000g'}
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase text-red-500">Remaining Bal.</label>
                                        <div className={`w-full px-3 py-2 border rounded-lg font-bold ${(() => {
                                            if (!formData.issueId) return 'bg-gray-50 border-gray-100 text-gray-400';
                                            const issue = pendingIssues.find(i => i.id === parseInt(formData.issueId));
                                            if (!issue) return 'bg-gray-50 border-gray-100 text-gray-400';
                                            const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                                            const totalReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED').reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0;
                                            const balance = totalIssued - totalReceived;
                                            const currentTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);
                                            const remaining = balance - currentTotal;
                                            return remaining >= 0 ? 'bg-green-50 border-green-100 text-green-600' : 'bg-red-50 border-red-100 text-red-600 animate-pulse';
                                        })()}`}>
                                            {formData.issueId ? (
                                                (() => {
                                                    const issue = pendingIssues.find(i => i.id === parseInt(formData.issueId));
                                                    if (!issue) return '0.000g';
                                                    const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                                                    const totalReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED').reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0;
                                                    const balance = totalIssued - totalReceived;
                                                    const currentTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);
                                                    return (balance - currentTotal).toFixed(3) + 'g';
                                                })()
                                            ) : '0.000g'}
                                        </div>
                                    </div>
                                    {user?.role === 'admin' && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-500 uppercase text-primary">Target Branch</label>
                                            <select required className="w-full px-3 py-2 border border-primary/30 rounded-lg outline-none focus:ring-1 focus:ring-primary" value={formData.branchId} onChange={e => setFormData({ ...formData, branchId: e.target.value })}>
                                                <option value="">Select Branch</option>
                                                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                            </select>
                                        </div>
                                    )}
                                </div>


                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-xs font-bold text-gray-500 uppercase text-primary">Received Materials</h3>
                                        <button type="button" onClick={addItem} className="text-primary text-xs font-bold hover:underline flex items-center gap-1">
                                            <FiPlus /> Add Item
                                        </button>
                                    </div>
                                    <div className="border border-gray-100 rounded-lg overflow-hidden">
                                        <table className="w-full">
                                            <thead className="bg-gray-50 text-[10px] font-bold text-gray-500 uppercase">
                                                <tr>
                                                    <th className="px-4 py-2 text-left">Item Name</th>
                                                    <th className="px-4 py-2 text-left">Quantity</th>
                                                    <th className="px-4 py-2 text-left">Base Touch</th>
                                                    <th className="px-4 py-2 text-left">Weight (g)</th>
                                                    <th className="px-4 py-2 text-left">Pure Weight</th>
                                                    <th className="px-4 py-2 text-center">Semi Finished</th>
                                                    <th className="px-4 py-2"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-50">
                                                {formData.items.map((item, idx) => (
                                                    <tr key={idx}>
                                                        <td className="px-2 py-2">
                                                            <select className="w-full px-2 py-1 text-sm border-none bg-transparent outline-none" value={item.productId} onChange={e => updateItem(idx, 'productId', e.target.value)}>
                                                                <option value="">Select Item</option>
                                                                {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                                            </select>
                                                        </td>
                                                        <td className="px-2 py-2">
                                                            <input type="number" className="w-full px-2 py-1 text-sm border-none bg-transparent outline-none" value={item.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} />
                                                        </td>
                                                        <td className="px-2 py-2">
                                                            <input type="number" step="0.01" className="w-full px-2 py-1 text-sm border-none bg-transparent outline-none" value={item.baseTouch} onChange={e => updateItem(idx, 'baseTouch', e.target.value)} placeholder="0.00" />
                                                        </td>
                                                        <td className="px-2 py-2">
                                                            <input type="number" step="0.001" className="w-full px-2 py-1 text-sm border-none bg-transparent outline-none" value={item.weight} onChange={e => updateItem(idx, 'weight', e.target.value)} placeholder="0.000" />
                                                        </td>
                                                        <td className="px-2 py-2">
                                                            <input type="number" step="0.001" className="w-full px-2 py-1 text-sm border-none bg-transparent font-bold text-primary outline-none" value={item.pureWeight} onChange={e => updateItem(idx, 'pureWeight', e.target.value)} placeholder="0.000" />
                                                        </td>
                                                        <td className="px-2 py-2 text-center">
                                                            <label className="relative inline-flex items-center cursor-pointer">
                                                                <input type="checkbox" className="sr-only peer" checked={item.isSemiFinished} onChange={e => updateItem(idx, 'isSemiFinished', e.target.checked)} />
                                                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                                                            </label>
                                                        </td>
                                                        <td className="px-2 py-2 text-center">
                                                            <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600 transition-colors">
                                                                <FiTrash2 />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            <tfoot className="bg-gray-50/50 border-t border-gray-100 font-bold text-xs">
                                                <tr>
                                                    <td className="px-4 py-2 text-gray-400 uppercase tracking-wider text-[10px]">Totals</td>
                                                    <td className="px-4 py-2 text-gray-700">
                                                        {formData.items.reduce((sum, item) => sum + parseInt(item.quantity || 0), 0)}
                                                    </td>
                                                    <td className="px-4 py-2"></td>
                                                    <td className="px-4 py-2 text-primary">
                                                        {formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0).toFixed(3)}g
                                                    </td>
                                                    <td className="px-4 py-2 text-primary">
                                                        {formData.items.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0).toFixed(3)}g
                                                    </td>
                                                    <td className="px-4 py-2"></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-6">
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Summary & Remarks</label>
                                        <textarea className="w-full px-3 py-2 border rounded-lg h-24 outline-none focus:ring-1 focus:ring-primary resize-none text-sm" value={formData.remarks} onChange={e => setFormData({ ...formData, remarks: e.target.value })} placeholder="Notes on received material..." />
                                    </div>
                                    <div className="bg-gray-50 p-4 rounded-xl space-y-4">
                                        <h4 className="text-xs font-bold text-gray-500 uppercase border-b pb-2 text-primary">Total Recieved Summary</h4>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Total Weight (g)</span>
                                            <div className="text-lg font-black text-primary">
                                                {formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0).toFixed(3)}g
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center border-t border-gray-100 pt-2">
                                            <span className="text-sm text-gray-600 font-bold">Total Pure Wt (g)</span>
                                            <div className="text-lg font-black text-primary">
                                                {formData.items.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0).toFixed(3)}g
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center border-t border-gray-100 pt-2 font-black">
                                            <span className="text-sm text-gray-600">Remaining Balance</span>
                                            <div className={`${(() => {
                                                if (!formData.issueId) return 'text-gray-400';
                                                const issue = pendingIssues.find(i => i.id === parseInt(formData.issueId));
                                                if (!issue) return 'text-gray-400';
                                                const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                                                const totalReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED').reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0;
                                                const balance = totalIssued - totalReceived;
                                                const currentTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);
                                                return (balance - currentTotal) >= 0 ? 'text-green-600' : 'text-red-600';
                                            })()}`}>
                                                {formData.issueId ? (
                                                    (() => {
                                                        const issue = pendingIssues.find(i => i.id === parseInt(formData.issueId));
                                                        if (!issue) return '0.000g';
                                                        const totalIssued = issue.items.reduce((sum, item) => sum + parseFloat(item.weight), 0);
                                                        const totalReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED').reduce((sum, r) => sum + r.items.reduce((s, i) => s + parseFloat(i.weight), 0), 0) || 0;
                                                        const balance = totalIssued - totalReceived;
                                                        const currentTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);
                                                        return (balance - currentTotal).toFixed(3) + 'g';
                                                    })()
                                                ) : '0.000g'}
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center border-t border-gray-100 pt-2">
                                            <span className="text-sm text-gray-600 font-bold text-purple-600">Total Semi Finished (g)</span>
                                            <div className="text-lg font-black text-purple-600">
                                                {formData.items.filter(i => i.isSemiFinished).reduce((sum, item) => sum + parseFloat(item.weight || 0), 0).toFixed(3)}g
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 pt-4 pb-2">
                                    {editingId && (
                                        <button type="button" onClick={() => handlePrint({ ...formData, id: editingId, items: formData.items.map(it => ({ ...it, product: products.find(p => p.id === parseInt(it.productId)) })), worker: workers.find(w => w.id === parseInt(formData.workerId)), issue: pendingIssues.find(i => i.id === parseInt(formData.issueId)), jobCard: jobCards.find(jc => jc.id === parseInt(formData.jobCardId)), branch: branches.find(b => b.id === parseInt(formData.branchId)) })} className="px-6 py-2 border rounded-lg font-bold text-primary hover:bg-primary/5 transition-colors border-primary/30 flex items-center gap-2">
                                            <FiPrinter /> Print
                                        </button>
                                    )}
                                    <button type="button" onClick={() => { setShowModal(false); setEditingId(null); }} className="px-6 py-2 border rounded-lg font-bold text-gray-600 hover:bg-gray-50 transition-colors">Cancel</button>
                                    <button type="submit" className="px-6 py-2 bg-primary hover:bg-primary-dark text-white rounded-lg font-bold shadow-lg transition-all flex items-center gap-2">
                                        <FiSave /> {editingId ? 'Update Receipt' : 'Save Receipt'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {showPrint && <MaterialReceiptPreviewModal receipt={printData} onClose={() => setShowPrint(false)} />}
        </div>
    );
}

