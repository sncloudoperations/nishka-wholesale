import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiTrash2, FiSave, FiUser, FiFileText, FiEdit2, FiEye, FiBox, FiPrinter } from 'react-icons/fi';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import SearchableSelect from '@/components/SearchableSelect';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import MaterialIssuePreviewModal from '@/components/MaterialIssuePreviewModal';

export default function MaterialIssue() {
    const { theme } = useTheme();
    const [issues, setIssues] = useState([]);
    const [workers, setWorkers] = useState([]);
    const [products, setProducts] = useState([]);
    const [jobCards, setJobCards] = useState([]);
    const [stones, setStones] = useState([]);
    const [processTypes, setProcessTypes] = useState([]);
    const [bulkStock, setBulkStock] = useState({ metals: [], stones: [] });
    const [showModal, setShowModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [isViewOnly, setIsViewOnly] = useState(false);
    const [showPrint, setShowPrint] = useState(false);
    const [printData, setPrintData] = useState(null);

    const [formData, setFormData] = useState({
        issueNumber: `ISS-${Date.now().toString().slice(-6)}`,
        date: new Date().toISOString().split('T')[0],
        workerId: '',
        jobCardId: '',
        processTypeId: '',
        remarks: '',
        items: [{ productId: '', stoneId: '', weight: '', quantity: 1, type: 'PRODUCT', baseTouch: '', pureWeight: '' }],
        branchId: '', // Added for admin
    });

    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        workerId: '',
        jobCardId: '',
        status: ''
    });

    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [bulkStockLoading, setBulkStockLoading] = useState(false);


    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            fetchBranches(); // Fetch for everyone to get bill dates
        }
        fetchInitialData();
    }, []);

    // Fetch bulk stock when modal opens
    useEffect(() => {
        if (showModal) {
            fetchBulkStock(formData.branchId);
        }
    }, [showModal]);

    // Re-fetch bulk stock when admin changes branch
    useEffect(() => {
        if (showModal && formData.branchId) {
            fetchBulkStock(formData.branchId);
        }
    }, [formData.branchId]);

    // Set default date from branch when opening a new entry
    useEffect(() => {
        if (showModal && !editingId) {
            const bId = formData.branchId || user?.branchId;
            if (bId) {
                const branch = branches.find(b => b.id === parseInt(bId));
                if (branch?.billDate) {
                    setFormData(prev => ({ ...prev, date: new Date(branch.billDate).toISOString().split('T')[0] }));
                }
            }
        }
    }, [showModal, editingId]);

    const fetchBulkStock = async (branchId) => {
        // Read role directly from localStorage to avoid async state race condition
        const storedUser = localStorage.getItem('user');
        const currentUser = storedUser ? JSON.parse(storedUser) : null;
        const isAdmin = currentUser?.role === 'admin';

        if (isAdmin && !branchId) {
            // Admin must select a branch before stock can be loaded
            setBulkStock({ metals: [], stones: [] });
            return;
        }
        setBulkStockLoading(true);
        try {
            const url = `/production/bulk-stock${branchId ? `?branchId=${branchId}` : ''}`;
            const res = await api.get(url);
            setBulkStock(res.data || { metals: [], stones: [] });
        } catch (error) {
            console.error('Error fetching bulk stock:', error);
            toast.error('Failed to load available stock.');
        } finally {
            setBulkStockLoading(false);
        }
    };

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

            const [issueRes, workerRes, productRes, jcRes, stoneRes, ptRes] = await Promise.all([
                api.get(`/production/issues?${queryParams.toString()}`),
                api.get('/users?role=worker'),
                api.get('/products'),
                api.get('/production/job-cards'),
                api.get('/stones'),
                api.get('/process-types')
            ]);
            setIssues(issueRes.data);
            setWorkers(workerRes.data);
            setProducts(productRes.data);
            setJobCards(jcRes.data);
            setStones(stoneRes.data || []);
            setProcessTypes(ptRes.data || []);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInitialData();
    }, [filters]);

    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { productId: '', stoneId: '', weight: '', quantity: 1, type: 'PRODUCT', baseTouch: '', pureWeight: '' }]
        });
    };

    const removeItem = (idx) => {
        const newItems = formData.items.filter((_, i) => i !== idx);
        setFormData({ ...formData, items: newItems });
    };

    const updateItem = (idx, field, value) => {
        const newItems = [...formData.items];
        const isObjectUpdate = typeof field === 'object';
        
        if (isObjectUpdate) {
            Object.assign(newItems[idx], field);
        } else {
            newItems[idx][field] = value;
        }

        const it = newItems[idx];
        
        // Handle type switching - clear redundant data
        if (field === 'type') {
            it.productId = '';
            it.stoneId = '';
            it.weight = '';
            it.quantity = 1;
            it.baseTouch = '';
            it.pureWeight = '';
        }

        // If productId changes, enforce baseTouch from product's baseTouch
        // BUT ONLY if baseTouch wasn't already provided (e.g. from stock selection)
        let currentProdId = it.productId;
        let shouldUpdateBaseTouchFromProduct = false;

        if (field === 'productId') {
            currentProdId = value;
            shouldUpdateBaseTouchFromProduct = true;
        } else if (isObjectUpdate && field.productId && field.baseTouch === undefined) {
            currentProdId = field.productId;
            shouldUpdateBaseTouchFromProduct = true;
        }

        if (shouldUpdateBaseTouchFromProduct && currentProdId) {
            const prod = products.find(p => p.id === parseInt(currentProdId));
            if (prod && prod.baseTouch !== undefined) {
                it.baseTouch = prod.baseTouch;
            }
        }

        // Auto-fill Weight/Quantity from stock if currently empty or default
        if (isObjectUpdate && (field.productId || field.stoneId)) {
            if (it.type === 'PRODUCT' && it.productId && it.baseTouch) {
                const stock = bulkStock.metals.find(m => m.id === parseInt(it.productId) && m.baseTouch === it.baseTouch.toString());
                if (stock && (!it.weight || parseFloat(it.weight) === 0)) {
                    it.weight = stock.availableWeight;
                }
            } else if (it.type === 'STONE' && it.stoneId) {
                const stock = bulkStock.stones.find(s => s.id === parseInt(it.stoneId));
                if (stock) {
                    if (!it.weight || parseFloat(it.weight) === 0) it.weight = stock.availableWeight;
                    if (parseInt(it.quantity || 0) <= 1) it.quantity = stock.availablePieces;
                }
            }
        }

        // Auto-calculate pureWeight
        if (it.type === 'PRODUCT' && (field === 'weight' || field === 'baseTouch' || field === 'productId' || isObjectUpdate)) {
            const weight = parseFloat(it.weight || 0);
            const baseTouch = parseFloat(it.baseTouch || 0);
            if (weight && baseTouch) {
                it.pureWeight = (weight * baseTouch / 100).toFixed(3);
            } else {
                it.pureWeight = '';
            }
        }

        setFormData({ ...formData, items: newItems });

        // Real-time validation for weight/quantity
        if (field === 'weight' || field === 'quantity' || field === 'productId' || field === 'stoneId' || field === 'baseTouch') {
            const item = newItems[idx];
            if (item.type === 'PRODUCT' && item.productId && item.baseTouch) {
                const stock = bulkStock.metals.find(m => m.id === parseInt(item.productId) && m.baseTouch === item.baseTouch.toString());
                if (stock) {
                    const totalUsed = newItems.reduce((sum, it) => (it.type === 'PRODUCT' && it.productId === item.productId && it.baseTouch === item.baseTouch) ? sum + parseFloat(it.weight || 0) : sum, 0);
                    if (totalUsed > parseFloat(stock.availableWeight)) {
                        toast.warning(`Total weight for ${stock.name} (${item.baseTouch}) exceeds available stock!`, { toastId: `stock-warn-${item.productId}-${item.baseTouch}` });
                    }
                }
            } else if (item.type === 'STONE' && item.stoneId) {
                const stock = bulkStock.stones.find(s => s.id === parseInt(item.stoneId));
                if (stock) {
                    const totalUsedWeight = newItems.reduce((sum, it) => (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseFloat(it.weight || 0) : sum, 0);
                    const totalUsedQty = newItems.reduce((sum, it) => (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseInt(it.quantity || 0) : sum, 0);
                    if (totalUsedWeight > parseFloat(stock.availableWeight) || totalUsedQty > parseInt(stock.availablePieces)) {
                        toast.warning(`Total for ${stock.name} exceeds available stock!`, { toastId: `stock-warn-${item.stoneId}` });
                    }
                }
            }
        }
    };

    const handlePrint = (issue) => {
        setPrintData(issue);
        setShowPrint(true);
    };

    const handleView = (issue) => {
        setEditingId(issue.id);
        setIsViewOnly(true);
        const transformedItems = issue.items.map(item => ({
            type: item.productId ? 'PRODUCT' : 'STONE',
            productId: item.productId || '',
            stoneId: item.stoneId || '',
            weight: item.weight,
            quantity: item.quantity,
            baseTouch: item.baseTouch || '',
            pureWeight: item.pureWeight || ''
        }));

        setFormData({
            issueNumber: issue.issueNumber,
            date: new Date(issue.date).toISOString().split('T')[0],
            workerId: issue.workerId,
            jobCardId: issue.jobCardId || '',
            processTypeId: issue.processTypeId || '',
            remarks: issue.remarks || '',
            items: transformedItems,
            branchId: issue.branchId
        });
        setShowModal(true);
    };

    const handleEdit = (issue) => {
        setEditingId(issue.id);
        setIsViewOnly(false);
        const transformedItems = issue.items.map(item => ({
            type: item.productId ? 'PRODUCT' : 'STONE',
            productId: item.productId || '',
            stoneId: item.stoneId || '',
            weight: item.weight,
            quantity: item.quantity,
            baseTouch: item.baseTouch || '',
            pureWeight: item.pureWeight || ''
        }));

        setFormData({
            issueNumber: issue.issueNumber,
            date: new Date(issue.date).toISOString().split('T')[0],
            workerId: issue.workerId,
            jobCardId: issue.jobCardId || '',
            processTypeId: issue.processTypeId || '',
            remarks: issue.remarks || '',
            items: transformedItems,
            branchId: issue.branchId
        });
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Cancel Issue', 'Are you sure you want to cancel this material issue? This action cannot be undone.');
        if (result.isConfirmed) {
            try {
                await api.delete(`/production/issues/${id}`);
                toast.success('Material issue cancelled successfully');
                fetchInitialData();
            } catch (error) {
                console.error('Error deleting issue:', error);
                toast.error(error.response?.data?.error || 'Failed to cancel issue');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Frontend Validation
        if (!formData.workerId) {
            toast.error('Please select a Smith / Worker');
            return;
        }

        if (user?.role === 'admin' && !formData.branchId) {
            toast.error('Please select a Target Branch');
            return;
        }

        if (formData.items.length === 0) {
            toast.error('At least one item is required');
            return;
        }

        for (let i = 0; i < formData.items.length; i++) {
            const item = formData.items[i];
            const weight = parseFloat(item.weight || 0);
            if (weight <= 0) {
                toast.error(`Weight for item ${i + 1} must be greater than 0`);
                return;
            }
            if (item.type === 'PRODUCT' && !item.productId) {
                toast.error(`Please select a metal for item ${i + 1}`);
                return;
            }
            if (item.type === 'STONE' && !item.stoneId) {
                toast.error(`Please select a stone for item ${i + 1}`);
                return;
            }
            if (item.type === 'PRODUCT' && item.productId) {
                const stock = bulkStock.metals.find(m => m.id === parseInt(item.productId));
                const totalUsedWeight = formData.items.reduce((sum, it) => (it.type === 'PRODUCT' && it.productId === item.productId) ? sum + parseFloat(it.weight || 0) : sum, 0);
                const available = parseFloat(stock?.availableWeight || 0);
                if (totalUsedWeight > available) {
                    toast.error(`Insufficient stock for ${stock?.name || 'Metal'}. Total requested: ${totalUsedWeight.toFixed(3)}g, Available: ${available.toFixed(3)}g`);
                    return;
                }
            } else if (item.type === 'STONE' && item.stoneId) {
                const stock = bulkStock.stones.find(s => s.id === parseInt(item.stoneId));
                const totalUsedWeight = formData.items.reduce((sum, it) => (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseFloat(it.weight || 0) : sum, 0);
                const totalUsedQty = formData.items.reduce((sum, it) => (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseInt(it.quantity || 0) : sum, 0);

                const availableWeight = parseFloat(stock?.availableWeight || 0);
                const availablePieces = parseInt(stock?.availablePieces || 0);

                if (totalUsedWeight > availableWeight) {
                    toast.error(`Insufficient weight for ${stock?.name || 'Stone'}. Total requested: ${totalUsedWeight.toFixed(3)}ct, Available: ${availableWeight.toFixed(3)}ct`);
                    return;
                }
                if (totalUsedQty > availablePieces) {
                    toast.error(`Insufficient pieces for ${stock?.name || 'Stone'}. Total requested: ${totalUsedQty} pcs, Available: ${availablePieces} pcs`);
                    return;
                }
            }
        }

        try {
            if (editingId) {
                await api.put(`/production/issues/${editingId}`, formData);
                toast.success('Material issue updated successfully');
            } else {
                await api.post('/production/issues', formData);
                toast.success('Material issue saved successfully');
            }
            setShowModal(false);
            setEditingId(null);
            setIsViewOnly(false);
            fetchInitialData();
            // Force refresh bulk stock for the next open
            if (user?.role !== 'admin' || formData.branchId) {
                fetchBulkStock(formData.branchId);
            }
            setFormData({
                issueNumber: `ISS-${Date.now().toString().slice(-6)}`,
                date: new Date().toISOString().split('T')[0],
                workerId: '',
                jobCardId: '',
                processTypeId: '',
                remarks: '',
                items: [{ productId: '', stoneId: '', weight: '', quantity: 1, type: 'PRODUCT', baseTouch: '', pureWeight: '' }]
            });
        } catch (error) {
            console.error('Error creating issue:', error);
            const msg = error.response?.data?.error || error.response?.data?.message || 'Failed to save issue';
            toast.error(`Error: ${msg}`);
        }
    };

    return (
        <div className="p-6 w-full mx-auto max-w-full min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Material Issue</h1>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Issue raw gold and stones to smiths / workers</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => {
                            setIsViewOnly(false);
                            setEditingId(null);
                            setFormData({
                                issueNumber: `ISS-${Date.now().toString().slice(-6)}`,
                                date: new Date().toISOString().split('T')[0],
                                workerId: '',
                                jobCardId: '',
                                processTypeId: '',
                                remarks: '',
                                items: [{ productId: '', stoneId: '', weight: '', quantity: 1, type: 'PRODUCT', baseTouch: '', pureWeight: '' }],
                                branchId: ''
                            });
                            setShowModal(true);
                        }}
                        className="flex items-center gap-2 bg-primary text-white hover:opacity-90 px-6 py-2.5 rounded-xl transition-all font-bold shadow-sm"
                    >
                        <FiPlus /> New Issue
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
                        <SearchableSelect
                            options={workers.map(w => ({ label: w.name, value: w.id }))}
                            value={filters.workerId}
                            onChange={val => setFilters({ ...filters, workerId: val })}
                            placeholder="All Workers"
                            variant="standard"
                            className="w-full"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Status</label>
                        <SearchableSelect
                            options={[
                                { label: 'Issued', value: 'ISSUED' },
                                { label: 'Cancelled', value: 'CANCELLED' }
                            ]}
                            value={filters.status}
                            onChange={val => setFilters({ ...filters, status: val })}
                            placeholder="All Status"
                            variant="standard"
                            className="w-full"
                        />
                    </div>
                    <div className="flex items-center pb-1">
                        <button
                            onClick={() => setFilters({ startDate: '', endDate: '', workerId: '', jobCardId: '', status: '' })}
                            className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors px-2 py-1"
                        >
                            Reset Filters
                        </button>
                    </div>
                </div>
            </div>

            {/* Issues List */}
            <div className="rounded-[2rem] border shadow-xl overflow-hidden mb-8" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                <div className="overflow-x-auto text-[13px]">
                    <table className="w-full text-left border-collapse">
                        <thead className="border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <tr>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Issue No</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Date</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Worker</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Process</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Job Card</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Items</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Gross Wt</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Pure Wt</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Status</th>
                                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                            </tr>
                        </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                        {issues.map((issue) => (
                            <tr key={issue.id} className={issue.status === 'CANCELLED' ? 'bg-gray-50 opacity-60' : ''}>
                                <td className={`px-6 py-4 font-bold ${issue.status === 'CANCELLED' ? 'text-gray-400 line-through' : 'text-primary'}`}>{issue.issueNumber}</td>
                                <td className="px-6 py-4">{new Date(issue.date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px]"><FiUser /></div>
                                    {issue.worker.name}
                                </td>
                                <td className="px-6 py-4">
                                    {issue.processType ? (
                                        <span className="bg-slate-100 px-2 py-1 rounded border border-slate-200 text-[10px] font-bold text-slate-600">
                                            {issue.processType.name}
                                        </span>
                                    ) : '-'}
                                </td>
                                <td className="px-6 py-4">{issue.jobCard?.jobCardNumber || '-'}</td>
                                <td className="px-6 py-4">{issue.items.length} Items</td>
                                <td className="px-6 py-4 font-medium text-slate-700">{issue.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0).toFixed(3)}g</td>
                                <td className="px-6 py-4 font-medium text-green-600">{issue.items.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0).toFixed(3)}g</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${issue.status === 'CANCELLED' ? 'bg-red-100 text-red-600' : 'bg-primary/10 text-primary'}`}>
                                        {issue.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex justify-center items-center gap-2">
                                        <button onClick={() => handleView(issue)} className="p-1.5 text-gray-600 hover:bg-gray-100 rounded transition-colors" title="View Details">
                                            <FiEye size={16} />
                                        </button>
                                        <button onClick={() => handlePrint(issue)} className="p-1.5 text-primary hover:bg-primary/5 rounded transition-colors" title="Print Invoice">
                                            <FiPrinter size={16} />
                                        </button>
                                        {issue.status !== 'CANCELLED' ? (
                                            <>
                                                <button onClick={() => handleEdit(issue)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Edit">
                                                    <FiEdit2 size={16} />
                                                </button>
                                                <button onClick={() => handleDelete(issue.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors" title="Cancel/Delete">
                                                    <FiTrash2 size={16} />
                                                </button>
                                            </>
                                        ) : (
                                            <span className="text-[10px] text-gray-400 font-bold italic px-1">Cancelled</span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}

                        {/* Grid Summary Row */}
                        {issues.length > 0 && (
                            <tr className="bg-slate-50 font-black border-t-2 border-slate-200">
                                <td className="px-6 py-4 text-primary uppercase tracking-wider text-xs">Total Summary</td>
                                <td className="px-6 py-4 text-gray-500 font-bold">{issues.filter(i => i.status !== 'CANCELLED').length} Active</td>
                                <td className="px-6 py-4" colSpan={3}></td>
                                <td className="px-6 py-4">
                                    <div className="text-primary font-bold">{issues.reduce((sum, i) => sum + (i.status !== 'CANCELLED' ? i.items.length : 0), 0)} Items</div>
                                </td>
                                <td className="px-6 py-4 text-slate-700 font-black">
                                    {issues.reduce((sum, i) => sum + (i.status !== 'CANCELLED' ? i.items.reduce((acc, item) => acc + parseFloat(item.weight || 0), 0) : 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 text-green-600 font-black">
                                    {issues.reduce((sum, i) => sum + (i.status !== 'CANCELLED' ? i.items.reduce((acc, item) => acc + parseFloat(item.pureWeight || 0), 0) : 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4" colSpan={2}></td>
                            </tr>

                        )}
                    </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden border flex flex-col animate-in fade-in zoom-in duration-200" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <form onSubmit={handleSubmit} className="flex flex-col h-full">
                            <div className="px-6 py-4 border-b flex justify-between items-center text-white" style={{ backgroundColor: theme.primaryColor, borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-xl font-black tracking-tight text-white">
                                        {isViewOnly ? 'View Material Issue' : (editingId ? 'Edit Material Issue' : 'New Material Issue')}
                                    </h2>
                                    <p className="text-[11px] font-bold text-white/80 uppercase tracking-wider">
                                        {formData.issueNumber}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setShowModal(false); setEditingId(null); setIsViewOnly(false); }}
                                    className="p-2 hover:bg-white/10 rounded-full transition-colors"
                                >
                                    <FiPlus className="rotate-45" size={24} color="white" />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Voucher No</label>
                                        <input readOnly className="w-full px-3 py-2 bg-gray-50 border rounded-lg outline-none" value={formData.issueNumber} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Issue Date</label>
                                        <input type="date" disabled={isViewOnly} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-1 focus:ring-primary" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Smith / Worker</label>
                                        <SearchableSelect
                                            options={workers.map(w => ({ label: w.name, value: w.id }))}
                                            value={formData.workerId}
                                            onChange={val => setFormData({ ...formData, workerId: val || '' })}
                                            placeholder="Select Worker"
                                            variant="standard"
                                            className="w-full"
                                            disabled={isViewOnly}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Link Job Card</label>
                                        <SearchableSelect
                                            options={jobCards.map(jc => ({ label: jc.jobCardNumber, value: jc.id }))}
                                            value={formData.jobCardId}
                                            onChange={val => setFormData({ ...formData, jobCardId: val || '' })}
                                            placeholder="No Job Card"
                                            variant="standard"
                                            className="w-full"
                                            disabled={isViewOnly}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Process Type</label>
                                        <SearchableSelect
                                            options={processTypes.map(pt => ({ label: pt.name, value: pt.id }))}
                                            value={formData.processTypeId}
                                            onChange={val => setFormData({ ...formData, processTypeId: val || '' })}
                                            placeholder="Select Process"
                                            variant="standard"
                                            className="w-full"
                                            disabled={isViewOnly}
                                        />
                                    </div>
                                    {user?.role === 'admin' && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-500 uppercase text-primary">Target Branch</label>
                                            <SearchableSelect
                                                options={branches.map(b => ({ label: b.name, value: b.id }))}
                                                value={formData.branchId}
                                                onChange={val => setFormData({ ...formData, branchId: val || '' })}
                                                placeholder="Select Branch"
                                                variant="standard"
                                                className="w-full"
                                                disabled={isViewOnly}
                                            />
                                        </div>
                                    )}
                                </div>


                                <div className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-xs font-bold text-gray-500 uppercase">Material Items</h3>
                                        {!isViewOnly && (
                                            <button type="button" onClick={addItem} className="text-primary text-xs font-bold hover:underline flex items-center gap-1">
                                                <FiPlus /> Add Row
                                            </button>
                                        )}
                                    </div>
                                    <div className="border border-gray-100 rounded-lg overflow-hidden">
                                        <table className="w-full">
                                            <thead className="bg-gray-50 text-[10px] font-bold text-gray-500 uppercase">
                                                <tr>
                                                    <th className="px-4 py-2 text-left">Type</th>
                                                    <th className="px-4 py-2 text-left">Item</th>
                                                    <th className="px-4 py-2 text-left text-primary">Available</th>
                                                    <th className="px-4 py-2 text-left">Quantity</th>
                                                    <th className="px-4 py-2 text-left">Base Touch</th>
                                                    <th className="px-4 py-2 text-left">Weight (g/ct)</th>
                                                    <th className="px-4 py-2 text-left">Pure Weight</th>
                                                    <th className="px-4 py-2"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-50">
                                                {formData.items.map((item, idx) => {
                                                    const getStockInfo = () => {
                                                        if (item.type === 'PRODUCT' && item.productId && item.baseTouch) {
                                                            const m = bulkStock.metals.find(x => x.id === parseInt(item.productId) && x.baseTouch === item.baseTouch.toString());
                                                            if (!m) return '0.000 g';
                                                            const alreadyUsed = formData.items.slice(0, idx).reduce((sum, it) =>
                                                                (it.type === 'PRODUCT' && it.productId === item.productId && it.baseTouch === item.baseTouch) ? sum + parseFloat(it.weight || 0) : sum
                                                                , 0);
                                                            const remaining = Math.max(0, parseFloat(m.availableWeight) - alreadyUsed);
                                                            return `${remaining.toFixed(3)} g`;
                                                        } else if (item.type === 'STONE' && item.stoneId) {
                                                            const s = bulkStock.stones.find(x => x.id === parseInt(item.stoneId));
                                                            if (!s) return '0 pcs / 0.000 ct';
                                                            const alreadyUsedWeight = formData.items.slice(0, idx).reduce((sum, it) =>
                                                                (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseFloat(it.weight || 0) : sum
                                                                , 0);
                                                            const alreadyUsedQty = formData.items.slice(0, idx).reduce((sum, it) =>
                                                                (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseInt(it.quantity || 0) : sum
                                                                , 0);
                                                            const remainingWeight = Math.max(0, parseFloat(s.availableWeight) - alreadyUsedWeight);
                                                            const remainingQty = Math.max(0, parseInt(s.availablePieces) - alreadyUsedQty);
                                                            return `${remainingQty} pcs / ${remainingWeight.toFixed(3)} ct`;
                                                        }
                                                        return '-';
                                                    };

                                                    const productTotals = bulkStock.metals.reduce((acc, m) => {
                                                        acc[m.id] = (acc[m.id] || 0) + Number(m.availableWeight);
                                                        return acc;
                                                    }, {});

                                                    const metalOptions = bulkStock.metals.map(m => ({
                                                        label: `${m.name} (${m.baseTouch} - ${Number(m.availableWeight).toFixed(3)}g)`,
                                                        value: `${m.id}-${m.baseTouch}`,
                                                        productId: m.id,
                                                        baseTouch: m.baseTouch,
                                                        groupName: `${m.name} (Total: ${productTotals[m.id].toFixed(3)}g)`
                                                    }));

                                                    const stoneOptions = bulkStock.stones.map(s => ({
                                                        label: `${s.name} (${s.availablePieces}pcs / ${s.availableWeight}ct)`,
                                                        value: s.id
                                                    }));

                                                    return (
                                                        <tr key={idx}>
                                                            <td className="px-2 py-2 w-24 min-w-[96px]">
                                                                <select disabled={isViewOnly} className="w-full px-2 py-1 text-sm border-none bg-transparent outline-none font-bold text-gray-700" value={item.type} onChange={e => updateItem(idx, 'type', e.target.value)}>
                                                                    <option value="PRODUCT">Metal</option>
                                                                    <option value="STONE">Stone</option>
                                                                </select>
                                                            </td>
                                                            <td className="px-2 py-2 min-w-[200px]">
                                                                {item.type === 'PRODUCT' ? (
                                                                    <SearchableSelect
                                                                        options={metalOptions}
                                                                        value={`${item.productId}-${item.baseTouch}`}
                                                                        placeholder={bulkStockLoading ? "Loading stock..." : "Select metal"}
                                                                        loading={bulkStockLoading}
                                                                        onChange={(val, opt) => {
                                                                            if (opt) {
                                                                                updateItem(idx, { productId: opt.productId, baseTouch: opt.baseTouch });
                                                                            }
                                                                        }}
                                                                        variant="grid"
                                                                        className="w-full"
                                                                        disabled={isViewOnly}
                                                                    />
                                                                ) : (
                                                                    <SearchableSelect
                                                                        options={stoneOptions}
                                                                        value={item.stoneId}
                                                                        onChange={(val) => updateItem(idx, { stoneId: val })}
                                                                        placeholder={bulkStockLoading ? "Loading stock..." : "Search Stone..."}
                                                                        loading={bulkStockLoading}
                                                                        variant="grid"
                                                                        className="w-full"
                                                                        disabled={isViewOnly}
                                                                    />
                                                                )}
                                                            </td>
                                                            <td className="px-2 py-2 text-xs font-bold text-primary whitespace-nowrap">
                                                                {getStockInfo()}
                                                            </td>
                                                            <td className="px-2 py-2">
                                                                <input
                                                                    type="number"
                                                                    disabled={isViewOnly}
                                                                    className={`w-full px-2 py-1 text-sm border-none bg-transparent outline-none focus:bg-white rounded transition-colors ${(() => {
                                                                        if (item.type === 'STONE' && item.stoneId) {
                                                                            const s = bulkStock.stones.find(x => x.id === parseInt(item.stoneId));
                                                                            if (s) {
                                                                                const totalUsed = formData.items.reduce((sum, it) => (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseInt(it.quantity || 0) : sum, 0);
                                                                                return totalUsed > parseInt(s.availablePieces) ? 'bg-red-50 text-red-600 font-bold' : '';
                                                                            }
                                                                        }
                                                                        return '';
                                                                    })()}`}
                                                                    value={item.quantity}
                                                                    onChange={e => updateItem(idx, 'quantity', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2">
                                                                <input 
                                                                    type="number" 
                                                                    step="0.01"
                                                                    disabled={isViewOnly}
                                                                    className={`w-full px-2 py-1 text-sm border-none bg-transparent outline-none focus:bg-white rounded transition-colors ${item.type === 'PRODUCT' ? 'font-bold text-primary' : ''}`} 
                                                                    value={item.baseTouch} 
                                                                    onChange={e => updateItem(idx, 'baseTouch', e.target.value)} 
                                                                    placeholder={item.type === 'PRODUCT' ? "Auto" : "0.00"} 
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2">
                                                                <input
                                                                    type="number"
                                                                    step="0.001"
                                                                    disabled={isViewOnly}
                                                                    className={`w-full px-2 py-1 text-sm border-none bg-transparent outline-none focus:bg-white rounded transition-colors ${(() => {
                                                                        if (item.type === 'PRODUCT' && item.productId && item.baseTouch) {
                                                                            const m = bulkStock.metals.find(x => x.id === parseInt(item.productId) && x.baseTouch === item.baseTouch.toString());
                                                                            if (m) {
                                                                                const totalUsed = formData.items.reduce((sum, it) => (it.type === 'PRODUCT' && it.productId === item.productId && it.baseTouch === item.baseTouch) ? sum + parseFloat(it.weight || 0) : sum, 0);
                                                                                return totalUsed > parseFloat(m.availableWeight) ? 'bg-red-50 text-red-600 font-bold' : '';
                                                                            }
                                                                        } else if (item.type === 'STONE' && item.stoneId) {
                                                                            const s = bulkStock.stones.find(x => x.id === parseInt(item.stoneId));
                                                                            if (s) {
                                                                                const totalUsed = formData.items.reduce((sum, it) => (it.type === 'STONE' && it.stoneId === item.stoneId) ? sum + parseFloat(it.weight || 0) : sum, 0);
                                                                                return totalUsed > parseFloat(s.availableWeight) ? 'bg-red-50 text-red-600 font-bold' : '';
                                                                            }
                                                                        }
                                                                        return '';
                                                                    })()}`}
                                                                    value={item.weight}
                                                                    onChange={e => updateItem(idx, 'weight', e.target.value)}
                                                                    placeholder="0.000"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2">
                                                                <input
                                                                    type="number"
                                                                    step="0.001"
                                                                    disabled={isViewOnly}
                                                                    className="w-full px-2 py-1 text-sm border-none bg-transparent font-bold text-primary outline-none"
                                                                    value={item.pureWeight}
                                                                    onChange={e => updateItem(idx, 'pureWeight', e.target.value)}
                                                                    placeholder="0.000"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2 text-center">
                                                                {!isViewOnly && (
                                                                    <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600 transition-colors p-1 rounded-full hover:bg-red-50">
                                                                        <FiTrash2 size={16} />
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Total Weight Summary */}
                                    {formData.items.filter(item => item.type === 'PRODUCT' && item.weight).length > 0 && (
                                        <div className="mt-4 p-5 bg-gradient-to-r from-slate-50 to-white border border-slate-200 rounded-2xl shadow-sm">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                                                        <FiBox size={20} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-black text-slate-800 tracking-tight">Voucher Total Summary</h4>
                                                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Aggregate weight of all metal items</p>
                                                    </div>
                                                </div>
                                                <div className="flex gap-8 items-center">
                                                    <div className="flex flex-col text-right">
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">Total Gross Weight</span>
                                                        <span className="text-xl font-black text-slate-800 tabular-nums">
                                                            {formData.items
                                                                .filter(item => item.type === 'PRODUCT' && item.weight)
                                                                .reduce((sum, item) => sum + parseFloat(item.weight || 0), 0)
                                                                .toFixed(3)} <span className="text-xs font-bold text-slate-400">g</span>
                                                        </span>
                                                    </div>
                                                    <div className="w-px h-10 bg-slate-100 hidden md:block"></div>
                                                    <div className="flex flex-col text-right bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100/50">
                                                        <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest leading-none mb-1.5">Total Pure Weight</span>
                                                        <span className="text-xl font-black text-emerald-700 tabular-nums">
                                                            {formData.items
                                                                .filter(item => item.type === 'PRODUCT' && item.weight)
                                                                .reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0)
                                                                .toFixed(3)} <span className="text-xs font-bold text-emerald-400">g</span>
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Remarks</label>
                                    <textarea disabled={isViewOnly} className="w-full px-3 py-2 border rounded-lg h-20 outline-none focus:ring-1 focus:ring-primary resize-none" value={formData.remarks} onChange={e => setFormData({ ...formData, remarks: e.target.value })} placeholder="Labour instructions..." />
                                </div>

                                <div className="flex justify-end gap-3 pt-4">
                                    {editingId && (
                                        <button type="button" onClick={() => handlePrint({ ...formData, id: editingId, items: formData.items.map(it => ({ ...it, product: products.find(p => p.id === parseInt(it.productId)), stone: stones.find(s => s.id === parseInt(it.stoneId)) })), worker: workers.find(w => w.id === parseInt(formData.workerId)), processType: processTypes.find(p => p.id === parseInt(formData.processTypeId)), branch: branches.find(b => b.id === parseInt(formData.branchId || user?.branchId)) })} className="px-6 py-2 border rounded-lg font-bold text-primary hover:bg-primary/5 transition-colors border-primary/30 flex items-center gap-2">
                                            <FiPrinter /> Print
                                        </button>
                                    )}
                                    <button type="button" onClick={() => { setShowModal(false); setEditingId(null); setIsViewOnly(false); }} className="px-6 py-2 border rounded-lg font-bold text-slate-600 hover:bg-slate-50 transition-colors" style={{ borderColor: 'var(--border)' }}>{isViewOnly ? 'Close' : 'Cancel'}</button>
                                    {!isViewOnly && (
                                        <button type="submit" disabled={isViewOnly || loading} className="px-6 py-2 text-white rounded-lg font-bold shadow-lg transition-all flex items-center gap-2" style={{ backgroundColor: theme.primaryColor || 'var(--primary)' }}>
                                            <FiSave /> {editingId ? 'Update Issue' : 'Save Issue'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {showPrint && <MaterialIssuePreviewModal issue={printData} onClose={() => setShowPrint(false)} />}
        </div>
    );
}

