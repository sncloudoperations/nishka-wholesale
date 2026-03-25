import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { showDeleteConfirm } from '@/utils/sweetAlert';

import {
    FiPlus, FiBriefcase, FiPhone, FiEdit2, FiTrash2,
    FiClock, FiFileText, FiChevronRight, FiAlertCircle,
    FiFilter, FiCalendar, FiUser, FiCheck, FiX, FiActivity
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const EMPTY_FORM = {
    name: '', company: '', email: '', phone: '', source: '', notes: '',
    visitedDate: new Date().toISOString().split('T')[0],
    marriageDate: '', weightInGrams: '', religion: '', gender: '',
    customerType: '', dateNotFixed: false, sourceOfAddress: '',
    areaName: '', locationName: '', response: '', address: '',
    assignedTo: '', priority: 'MEDIUM', followUpDate: ''
};

export default function Leads() {
    const { theme } = useTheme();

    // Lead list
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);

    // Reference data
    const [users, setUsers] = useState([]);
    const [stages, setStages] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);

    useEffect(() => {
        const userData = localStorage.getItem('user');
        if (userData) setCurrentUser(JSON.parse(userData));
    }, []);

    const isAdmin = currentUser?.role === 'admin';

    // Create/Edit Modal
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [editingId, setEditingId] = useState(null);

    // Stage Update Modal
    const [showStageModal, setShowStageModal] = useState(false);
    const [selectedLead, setSelectedLead] = useState(null);
    const [nextStageId, setNextStageId] = useState('');
    const [nextStatus, setNextStatus] = useState('');
    const [stageDueDate, setStageDueDate] = useState('');
    const [stageNotes, setStageNotes] = useState('');
    const [stageSubmitting, setStageSubmitting] = useState(false);

    // History Modal
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historyLead, setHistoryLead] = useState(null);
    const [leadHistory, setLeadHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [phoneValidation, setPhoneValidation] = useState({ available: true, message: '', type: null });
    const [phoneChecking, setPhoneChecking] = useState(false);

    const checkPhoneAvailability = async (phone) => {
        if (!phone || phone.length < 5) {
            setPhoneValidation({ available: true, message: '', type: null });
            return;
        }
        setPhoneChecking(true);
        try {
            const res = await api.get(`/crm/leads/validate-phone?phone=${encodeURIComponent(phone)}`);
            setPhoneValidation({
                available: res.data.available,
                message: res.data.message || '',
                type: res.data.type || null
            });
        } catch (err) {
            console.error('Phone validation error', err);
        } finally {
            setPhoneChecking(false);
        }
    };

    // Filters
    const [filterStage, setFilterStage] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterStaff, setFilterStaff] = useState('');
    const [filterPriority, setFilterPriority] = useState('');
    const [filterDueDateType, setFilterDueDateType] = useState(''); // TODAY, OVERDUE, UPCOMING
    const [showFilters, setShowFilters] = useState(false);

    useEffect(() => {
        fetchLeads();
        fetchUsers();
        fetchStages();
    }, []);

    const fetchLeads = useCallback(async (params = {}) => {
        setLoading(true);
        try {
            const res = await api.get('/crm/leads', { params });
            setLeads(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, []);

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchStages = async () => {
        try {
            const res = await api.get('/crm/stages');
            setStages(res.data);
        } catch (err) { console.error(err); }
    };

    const applyFilters = () => {
        const params = {};
        if (filterStage) params.stageId = filterStage;
        if (filterStatus) params.status = filterStatus;
        if (filterStaff) params.staffId = filterStaff;
        if (filterPriority) params.priority = filterPriority;
        if (filterDueDateType) params.dueDateType = filterDueDateType;
        fetchLeads(params);
    };

    const clearFilters = () => {
        setFilterStage('');
        setFilterStatus('');
        setFilterStaff('');
        setFilterDueDateType('');
        fetchLeads();
    };

    // ------ QUICK FILTER TABS ------
    const setQuickFilter = (type) => {
        setFilterStage('');
        setFilterStatus('');
        setFilterStaff('');
        setFilterPriority('');
        setFilterDueDateType(type === filterDueDateType ? '' : type);
        const params = {};
        if (type && type !== filterDueDateType) params.dueDateType = type;
        fetchLeads(params);
    };

    // ------ CREATE / EDIT ------
    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/leads/${editingId}`, form);
                toast.success('Lead updated');
            } else {
                await api.post('/crm/leads', form);
                toast.success('Lead created');
            }
            setShowModal(false);
            setEditingId(null);
            setForm(EMPTY_FORM);
            fetchLeads();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed');
        }
    };

    const handleEdit = (lead) => {
        setForm({
            ...lead,
            visitedDate: lead.visitedDate ? new Date(lead.visitedDate).toISOString().split('T')[0] : '',
            marriageDate: lead.marriageDate ? new Date(lead.marriageDate).toISOString().split('T')[0] : '',
            assignedTo: lead.assignedTo || '',
            priority: lead.priority || 'MEDIUM',
            followUpDate: lead.followUpDate ? new Date(lead.followUpDate).toISOString().split('T')[0] : ''
        });
        setEditingId(lead.id);
        setPhoneValidation({ available: true, message: '', type: null });
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm();
        if (result.isConfirmed) {
            try {
                await api.delete(`/crm/leads/${id}`);
                toast.success('Lead deleted');
                fetchLeads();
            } catch (err) {
                toast.error('Failed to delete');
            }
        }
    };

    // ------ STAGE UPDATE ------
    const openStageModal = (lead) => {
        setSelectedLead(lead);
        setNextStageId(lead.stageId ? String(lead.stageId) : '');
        setNextStatus('');
        setStageDueDate('');
        setStageNotes('');
        setShowStageModal(true);
    };

    const handleStageUpdate = async (e) => {
        e.preventDefault();
        if (!stageNotes.trim()) { toast.error('Notes are mandatory'); return; }
        if (!stageDueDate) { toast.error('Due Date is mandatory'); return; }
        if (!nextStageId && !nextStatus) { toast.error('Select a stage or a final status'); return; }
        setStageSubmitting(true);
        try {
            await api.post(`/crm/leads/${selectedLead.id}/stage`, {
                stageId: nextStageId || undefined,
                status: nextStatus || undefined,
                dueDate: stageDueDate,
                notes: stageNotes
            });
            toast.success('Lead stage updated');
            setShowStageModal(false);
            fetchLeads();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to update stage');
        } finally {
            setStageSubmitting(false);
        }
    };

    // ------ HISTORY ------
    const openHistory = async (lead) => {
        setHistoryLead(lead);
        setShowHistoryModal(true);
        setHistoryLoading(true);
        try {
            const res = await api.get(`/crm/leads/${lead.id}/history`);
            setLeadHistory(res.data);
        } catch (err) {
            toast.error('Failed to load history');
        } finally {
            setHistoryLoading(false);
        }
    };

    // ------ DUE DATE HELPERS ------
    const getDueDateStatus = (dueDate, status) => {
        if (!dueDate || status === 'COMPLETED' || status === 'LOST') return null;
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const due = new Date(dueDate); due.setHours(0, 0, 0, 0);
        if (due < today) return 'overdue';
        if (due.getTime() === today.getTime()) return 'today';
        return 'upcoming';
    };

    const getActionBadge = (action) => {
        const map = {
            CREATED: { color: 'var(--info)', bg: 'var(--info-light)', label: 'Created' },
            STAGE_CHANGE: { color: 'var(--primary)', bg: 'var(--primary-light)', label: 'Stage Change' },
            STATUS_CHANGE: { color: 'var(--warning)', bg: 'var(--warning-light)', label: 'Status Change' },
            COMPLETED: { color: 'var(--success)', bg: 'var(--success-light)', label: 'Completed' },
            LOST: { color: 'var(--danger)', bg: 'var(--danger-light)', label: 'Lost' },
        };
        return map[action] || { color: 'var(--text-secondary)', bg: 'var(--background)', label: action };
    };

    const statusColors = {
        'PENDING': 'bg-[var(--info-light)] text-[var(--info)] border-[var(--info-border)]',
        'COMPLETED': 'bg-[var(--success-light)] text-[var(--success)] border-[var(--success-border)]',
        'LOST': 'bg-[var(--danger-light)] text-[var(--danger)] border-[var(--danger-border)]',
    };

    const priorityColors = {
        'LOW': 'bg-[var(--background)] text-[var(--text-secondary)] border-[var(--border)]',
        'MEDIUM': 'bg-[var(--warning-light)] text-[var(--warning)] border-[var(--warning-border)]',
        'HIGH': 'bg-[var(--danger-light)] text-[var(--danger)] border-[var(--danger-border)]'
    };

    const dueDateQuickTabs = [
        { key: 'TODAY', label: "Today's Tasks", color: 'var(--primary)' },
        { key: 'OVERDUE', label: 'Overdue', color: 'var(--danger)' },
        { key: 'UPCOMING', label: 'Upcoming', color: 'var(--success)' },
    ];

    return (
        <div className="p-6 w-full mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>

            {/* HEADER */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Leads</h1>
                    <p className="mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {leads.length} leads total
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setShowFilters(v => !v)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold border transition"
                        style={{
                            color: showFilters ? theme.primaryColor : 'var(--text-secondary)',
                            borderColor: showFilters ? theme.primaryColor : 'var(--border)',
                            backgroundColor: showFilters ? `${theme.primaryColor}14` : 'var(--surface)'
                        }}
                    >
                        <FiFilter size={15} /> Filters
                    </button>
                    <button
                        onClick={() => { 
                            setEditingId(null); 
                            setForm(EMPTY_FORM); 
                            setPhoneValidation({ available: true, message: '', type: null });
                            setShowModal(true); 
                        }}
                        className="flex items-center gap-2 text-white px-5 py-2.5 rounded-xl font-bold transition shadow-lg active:scale-95"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus /> Add Lead
                    </button>
                </div>
            </div>

            {/* QUICK FILTER TABS */}
            <div className="flex gap-3 mb-4 flex-wrap">
                <button
                    onClick={() => setQuickFilter('')}
                    className="px-4 py-1.5 rounded-full text-sm font-bold border transition"
                    style={{
                        backgroundColor: !filterDueDateType ? theme.primaryColor : 'var(--surface)',
                        color: !filterDueDateType ? '#fff' : 'var(--text-secondary)',
                        borderColor: !filterDueDateType ? theme.primaryColor : 'var(--border)'
                    }}
                >
                    All Leads
                </button>
                {dueDateQuickTabs.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setQuickFilter(t.key)}
                        className="px-4 py-1.5 rounded-full text-sm font-bold border transition"
                        style={{
                            backgroundColor: filterDueDateType === t.key ? t.color : 'var(--surface)',
                            color: filterDueDateType === t.key ? '#fff' : t.color,
                            borderColor: t.color
                        }}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ADVANCED FILTER PANEL */}
            {showFilters && (
                <div className="mb-5 p-4 rounded-2xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Stage</label>
                            <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                value={filterStage} onChange={e => setFilterStage(e.target.value)}>
                                <option value="">All Stages</option>
                                {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Status</label>
                            <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                                <option value="">All Status</option>
                                <option value="PENDING">Pending</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="LOST">Lost</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Staff / Owner</label>
                            <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                value={filterStaff} onChange={e => setFilterStaff(e.target.value)}>
                                <option value="">All Staff</option>
                                {users.map(u => <option key={u.id} value={u.id}>{u.name || u.username}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Priority</label>
                            <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
                                <option value="">All Priorities</option>
                                <option value="HIGH">High</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="LOW">Low</option>
                            </select>
                        </div>
                        <div className="flex items-end gap-2 md:col-span-1 border-t md:border-t-0 pt-4 md:pt-0">
                            <button onClick={applyFilters} className="flex-1 py-2.5 rounded-xl font-bold text-white text-sm"
                                style={{ backgroundColor: theme.primaryColor }}>Apply</button>
                            <button onClick={clearFilters} className="px-4 py-2.5 rounded-xl font-bold text-sm"
                                style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>Clear</button>
                        </div>
                    </div>
                </div>
            )}

            {/* LEAD TABLE */}
            <div className="rounded-2xl shadow-sm border overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                <table className="w-full text-sm text-left">
                    <thead className="font-bold border-b uppercase tracking-wider text-xs"
                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                        <tr>
                            <th className="px-5 py-4">Name / Date</th>
                            <th className="px-5 py-4">Contact / Area</th>
                            <th className="px-5 py-4">Stage</th>
                            <th className="px-5 py-4">Status</th>
                            <th className="px-5 py-4">Priority</th>
                            <th className="px-5 py-4">Due Date</th>
                            <th className="px-5 py-4">Owner</th>
                            <th className="px-5 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {leads.map(lead => {
                            const dueSt = getDueDateStatus(lead.dueDate, lead.status);
                            return (
                                <tr key={lead.id} className="transition-colors group hover:bg-[var(--background)]">
                                    <td className="px-5 py-3">
                                        <div className="text-[10px] font-bold mb-1" style={{ color: 'var(--primary)' }}>
                                            {lead.visitedDate ? new Date(lead.visitedDate).toLocaleDateString() : 'N/A'}
                                        </div>
                                        <p className="font-bold" style={{ color: 'var(--text-primary)' }}>{lead.name}</p>
                                    </td>
                                    <td className="px-5 py-3">
                                        <div className="flex flex-col gap-0.5">
                                            {lead.phone && <div className="flex items-center gap-1.5 font-semibold text-xs" style={{ color: 'var(--text-primary)' }}>
                                                <FiPhone size={11} style={{ color: 'var(--text-secondary)' }} /> {lead.phone}
                                            </div>}
                                            {lead.areaName && <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                                                <FiBriefcase size={11} /> {lead.areaName}
                                            </div>}
                                        </div>
                                    </td>
                                    <td className="px-5 py-3">
                                        {lead.stage ? (
                                            <span className="px-2.5 py-1 rounded-full text-xs font-bold"
                                                style={{ backgroundColor: `${lead.stage.color}20`, color: lead.stage.color, border: `1px solid ${lead.stage.color}50` }}>
                                                {lead.stage.name}
                                            </span>
                                        ) : (
                                            <span className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>No stage</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase ${statusColors[lead.status] || 'bg-[var(--background)] text-[var(--text-secondary)] border-[var(--border)]'}`}>
                                            {lead.status}
                                        </span>
                                    </td>
                                    <td className="px-5 py-3">
                                        <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase inline-block ${priorityColors[lead.priority] || ''}`}>
                                            {lead.priority}
                                        </div>
                                    </td>
                                    <td className="px-5 py-3">
                                        {lead.dueDate ? (
                                            <div className="flex items-center gap-1.5">
                                                <FiCalendar size={12} style={{
                                                    color: dueSt === 'overdue' ? 'var(--danger)' : dueSt === 'today' ? 'var(--warning)' : 'var(--success)'
                                                }} />
                                                <span className="text-xs font-bold" style={{
                                                    color: dueSt === 'overdue' ? 'var(--danger)' : dueSt === 'today' ? 'var(--warning)' : 'var(--text-primary)'
                                                }}>
                                                    {new Date(lead.dueDate).toLocaleDateString()}
                                                    {dueSt === 'overdue' && <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-red-100 text-red-600 font-black">OVERDUE</span>}
                                                    {dueSt === 'today' && <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-orange-100 text-orange-600 font-black">TODAY</span>}
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>Not set</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3">
                                        {lead.assignedUser ? (
                                            <div className="flex items-center gap-1.5">
                                                <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border"
                                                    style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)', borderColor: 'var(--primary-border)' }}>
                                                    {lead.assignedUser.name?.[0] || 'U'}
                                                </div>
                                                <span className="font-semibold text-xs" style={{ color: 'var(--text-primary)' }}>{lead.assignedUser.name}</span>
                                            </div>
                                        ) : (
                                            <span className="italic text-xs" style={{ color: 'var(--text-secondary)' }}>Unassigned</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3 text-right">
                                        <div className="flex justify-end gap-1.5 transition-opacity">
                                            {/* Update Stage Button */}
                                            {lead.status !== 'COMPLETED' && lead.status !== 'LOST' && (
                                                <button
                                                    onClick={() => openStageModal(lead)}
                                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition"
                                                    style={{ color: theme.primaryColor, borderColor: theme.primaryColor, backgroundColor: `${theme.primaryColor}14` }}
                                                    title="Update Stage"
                                                >
                                                    <FiChevronRight size={13} /> Stage
                                                </button>
                                            )}
                                            {/* History Button */}
                                            <button
                                                onClick={() => openHistory(lead)}
                                                className="p-1.5 transition-colors rounded-lg"
                                                style={{ color: 'var(--text-secondary)' }}
                                                title="View History"
                                            >
                                                <FiFileText size={15} />
                                            </button>
                                            {lead.customerId && (
                                                <button onClick={() => window.open(`/crm/customer-360/${lead.customerId}`, '_blank')} 
                                                    className="p-1.5 transition-colors rounded-lg" style={{ color: 'var(--primary)' }} title="Customer 360">
                                                    <FiActivity size={15} />
                                                </button>
                                            )}
                                            <button onClick={() => handleEdit(lead)}
                                                className="p-1.5 transition-colors rounded-lg" style={{ color: 'var(--text-secondary)' }}>
                                                <FiEdit2 size={15} />
                                            </button>
                                            <button onClick={() => handleDelete(lead.id)}
                                                className="p-1.5 transition-colors rounded-lg" style={{ color: 'var(--danger)' }}>
                                                <FiTrash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {leads.length === 0 && !loading && (
                            <tr><td colSpan="7" className="p-12 text-center" style={{ color: 'var(--text-secondary)' }}>
                                No leads found. {filterDueDateType && <span>Try changing the filter or <button onClick={clearFilters} className="underline font-bold">show all</button>.</span>}
                            </td></tr>
                        )}
                        {loading && (
                            <tr><td colSpan="7" className="p-8 text-center" style={{ color: 'var(--text-secondary)' }}>Loading...</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* ============= CREATE / EDIT MODAL ============= */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-6 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <h2 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>{editingId ? 'Edit Lead' : 'New Lead'}</h2>
                            <button onClick={() => setShowModal(false)} className="font-bold text-sm" style={{ color: 'var(--text-secondary)' }}>Close</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[80vh]">
                            <div className="grid grid-cols-2 gap-5">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Visited Date</label>
                                        <input type="date" required className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.visitedDate} onChange={e => setForm({ ...form, visitedDate: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Customer Name *</label>
                                        <input required className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Full Name" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Mobile Number *</label>
                                        <div className="relative">
                                            <input required className={`input w-full ${!phoneValidation.available && phoneValidation.type === 'LEAD' ? 'border-red-500' : ''}`} 
                                                style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                                value={form.phone} 
                                                onChange={e => {
                                                    const val = e.target.value;
                                                    setForm({ ...form, phone: val });
                                                    checkPhoneAvailability(val);
                                                }} 
                                                placeholder="+91..." />
                                            {phoneChecking && (
                                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                                    <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" />
                                                </div>
                                            )}
                                        </div>
                                        {phoneValidation.message && (
                                            <p className={`text-[10px] mt-1 font-bold ${phoneValidation.available ? 'text-blue-500' : (phoneValidation.type === 'LEAD' ? 'text-red-500' : 'text-yellow-500')}`}>
                                                {phoneValidation.type === 'LEAD' ? <FiX className="inline mr-1" /> : (phoneValidation.type === 'CUSTOMER' ? <FiAlertCircle className="inline mr-1" /> : <FiCheck className="inline mr-1" />)}
                                                {phoneValidation.message}
                                            </p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Address</label>
                                        <textarea className="input w-full h-20" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Complete Address" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Religion</label>
                                        <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.religion} onChange={e => setForm({ ...form, religion: e.target.value })}>
                                            <option value="">Select Religion</option>
                                            <option value="HINDU">Hindu</option>
                                            <option value="MUSLIM">Muslim</option>
                                            <option value="CHRISTIAN">Christian</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Gender</label>
                                        <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                                            <option value="">Select Gender</option>
                                            <option value="MALE">Male</option>
                                            <option value="FEMALE">Female</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Owner / Employee</label>
                                        <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.assignedTo || ''} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                                            <option value="">Unassigned</option>
                                            {users.map(u => <option key={u.id} value={u.id}>{u.name || u.username}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Priority</label>
                                        <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                                            <option value="LOW">Low</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="HIGH">High</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Follow Up Date</label>
                                        <input type="date" className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--danger)' }}
                                            value={form.followUpDate} onChange={e => setForm({ ...form, followUpDate: e.target.value })} />
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Marriage Date</label>
                                        <input type="date" className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.marriageDate} onChange={e => setForm({ ...form, marriageDate: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Weight (grams)</label>
                                        <input type="number" step="0.001" className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.weightInGrams} onChange={e => setForm({ ...form, weightInGrams: e.target.value })} placeholder="0.000" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Customer Type</label>
                                        <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.customerType} onChange={e => setForm({ ...form, customerType: e.target.value })}>
                                            <option value="">Select Type</option>
                                            <option value="NEW">New</option>
                                            <option value="LOYAL">Loyal</option>
                                            <option value="VIP">VIP</option>
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-2 pt-2">
                                        <input type="checkbox" id="dateNotFixed" className="w-4 h-4 rounded"
                                            checked={form.dateNotFixed} onChange={e => setForm({ ...form, dateNotFixed: e.target.checked })} />
                                        <label htmlFor="dateNotFixed" className="text-xs font-bold uppercase" style={{ color: 'var(--text-secondary)' }}>Date Not Fixed</label>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Source of Address</label>
                                        <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.sourceOfAddress} onChange={e => setForm({ ...form, sourceOfAddress: e.target.value })}>
                                            <option value="">Select Source</option>
                                            <option value="DIRECT">Direct</option>
                                            <option value="NEWS_PAPER">News Paper</option>
                                            <option value="TV">TV Ad</option>
                                            <option value="SOCIAL_MEDIA">Social Media</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Area Name</label>
                                        <input className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.areaName} onChange={e => setForm({ ...form, areaName: e.target.value })} placeholder="Area" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Location Name</label>
                                        <input className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.locationName} onChange={e => setForm({ ...form, locationName: e.target.value })} placeholder="Location" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Response</label>
                                        <input className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                            value={form.response} onChange={e => setForm({ ...form, response: e.target.value })} placeholder="Customer Response" />
                                    </div>
                                </div>
                            </div>
                            <div className="mt-6 flex gap-3">
                                <button type="submit" className="px-8 py-3 rounded-xl font-bold transition-all disabled:opacity-50"
                                    disabled={!phoneValidation.available && phoneValidation.type === 'LEAD'}
                                    style={{ backgroundColor: 'var(--primary)', color: 'white' }}>
                                    {editingId ? 'Update Lead' : 'Create Lead'}
                                </button>
                                <button type="button" onClick={() => setShowModal(false)}
                                    className="px-8 py-3.5 rounded-2xl font-bold transition"
                                    style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ============= UPDATE STAGE MODAL ============= */}
            {showStageModal && selectedLead && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-md border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-5 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Update Stage</h3>
                                <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>{selectedLead.name}</p>
                            </div>
                            <button onClick={() => setShowStageModal(false)} style={{ color: 'var(--text-secondary)' }}><FiX size={20} /></button>
                        </div>
                        <form onSubmit={handleStageUpdate} className="p-5 space-y-4">
                            {/* Current Stage */}
                            {selectedLead.stage && (
                                <div className="flex items-center gap-2 p-3 rounded-xl" style={{ backgroundColor: 'var(--background)' }}>
                                    <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Current:</span>
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                                        style={{ backgroundColor: `${selectedLead.stage.color}20`, color: selectedLead.stage.color }}>
                                        {selectedLead.stage.name}
                                    </span>
                                    <FiChevronRight size={14} style={{ color: 'var(--text-secondary)' }} />
                                    <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Next Stage</span>
                                </div>
                            )}

                            {/* Next Stage Select */}
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Next Stage *</label>
                                <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                    value={nextStageId} onChange={e => { setNextStageId(e.target.value); setNextStatus(''); }}>
                                    <option value="">Select Stage</option>
                                    {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                            </div>

                            {/* Final Status (Admin Only) */}
                            {isAdmin && (
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
                                        Mark Final Status <span className="normal-case text-[10px]">(Admin only)</span>
                                    </label>
                                    <select className="input w-full" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                        value={nextStatus} onChange={e => { setNextStatus(e.target.value); if (e.target.value) setNextStageId(''); }}>
                                        <option value="">— Keep Pending —</option>
                                        <option value="COMPLETED">✅ Completed (Won)</option>
                                        <option value="LOST">❌ Lost</option>
                                    </select>
                                </div>
                            )}

                            {/* Due Date */}
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
                                    <FiCalendar className="inline mr-1" size={11} />
                                    Due Date for next follow-up *
                                </label>
                                <input type="date" required className="input w-full font-bold"
                                    style={{ backgroundColor: 'var(--background)', color: 'var(--danger)' }}
                                    value={stageDueDate} onChange={e => setStageDueDate(e.target.value)} />
                            </div>

                            {/* Notes */}
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
                                    <FiFileText className="inline mr-1" size={11} />
                                    Notes / Remarks *
                                </label>
                                <textarea required rows={3} className="input w-full"
                                    style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}
                                    placeholder="Mandatory: describe what happened and next action..."
                                    value={stageNotes} onChange={e => setStageNotes(e.target.value)} />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button type="submit" disabled={stageSubmitting}
                                    className="flex-1 text-white py-3 rounded-2xl font-black transition disabled:opacity-60"
                                    style={{ backgroundColor: theme.primaryColor }}>
                                    {stageSubmitting ? 'Updating...' : 'Update Stage'}
                                </button>
                                <button type="button" onClick={() => setShowStageModal(false)}
                                    className="px-6 py-3 rounded-2xl font-bold"
                                    style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ============= HISTORY MODAL ============= */}
            {showHistoryModal && historyLead && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-lg border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', maxHeight: '85vh' }}>
                        <div className="p-5 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Lead History</h3>
                                <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>{historyLead.name}</p>
                            </div>
                            <button onClick={() => setShowHistoryModal(false)} style={{ color: 'var(--text-secondary)' }}><FiX size={20} /></button>
                        </div>
                        <div className="overflow-y-auto p-5" style={{ maxHeight: '70vh' }}>
                            {historyLoading ? (
                                <div className="py-12 text-center" style={{ color: 'var(--text-secondary)' }}>Loading history...</div>
                            ) : leadHistory.length === 0 ? (
                                <div className="py-12 text-center" style={{ color: 'var(--text-secondary)' }}>No history yet.</div>
                            ) : (
                                <div className="relative">
                                    {/* Timeline line */}
                                    <div className="absolute left-4 top-0 bottom-0 w-0.5" style={{ backgroundColor: 'var(--border)' }} />
                                    <div className="space-y-5">
                                        {leadHistory.map((h, idx) => {
                                            const badge = getActionBadge(h.action);
                                            return (
                                                <div key={h.id} className="flex gap-4 ml-0">
                                                    {/* Dot */}
                                                    <div className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border-2"
                                                        style={{ backgroundColor: badge.bg, borderColor: badge.color }}>
                                                        {h.action === 'CREATED' && <FiCheck size={13} style={{ color: badge.color }} />}
                                                        {h.action === 'STAGE_CHANGE' && <FiChevronRight size={13} style={{ color: badge.color }} />}
                                                        {h.action === 'COMPLETED' && <FiCheck size={13} style={{ color: badge.color }} />}
                                                        {h.action === 'LOST' && <FiX size={13} style={{ color: badge.color }} />}
                                                        {!['CREATED','STAGE_CHANGE','COMPLETED','LOST'].includes(h.action) && <FiClock size={13} style={{ color: badge.color }} />}
                                                    </div>
                                                    {/* Content */}
                                                    <div className="flex-1 pb-2">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black"
                                                                style={{ backgroundColor: badge.bg, color: badge.color }}>
                                                                {badge.label}
                                                            </span>
                                                            {h.fromStage && h.toStage && (
                                                                <span className="text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                                                                    <span style={{ color: h.fromStage.color }}>{h.fromStage.name}</span>
                                                                    <FiChevronRight size={11} />
                                                                    <span style={{ color: h.toStage.color }}>{h.toStage.name}</span>
                                                                </span>
                                                            )}
                                                            {!h.fromStage && h.toStage && (
                                                                <span className="text-xs font-semibold" style={{ color: h.toStage.color }}>→ {h.toStage.name}</span>
                                                            )}
                                                        </div>
                                                        {h.notes && (
                                                            <p className="mt-1.5 text-xs p-2.5 rounded-xl" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}>
                                                                {h.notes}
                                                            </p>
                                                        )}
                                                        <div className="flex items-center gap-3 mt-1.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                                                            <span className="flex items-center gap-1">
                                                                <FiUser size={10} /> {h.performer?.name || h.performer?.username || 'System'}
                                                            </span>
                                                            <span className="flex items-center gap-1">
                                                                <FiClock size={10} /> {new Date(h.timestamp).toLocaleString()}
                                                            </span>
                                                            {h.dueDate && (
                                                                <span className="flex items-center gap-1" style={{ color: 'var(--danger)' }}>
                                                                    <FiCalendar size={10} /> Due: {new Date(h.dueDate).toLocaleDateString()}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
