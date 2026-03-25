import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import {
    FiPlus, FiBriefcase, FiPhone, FiEdit2, FiTrash2,
    FiClock, FiFileText, FiChevronRight, FiAlertCircle,
    FiFilter, FiCalendar, FiUser, FiCheck, FiX, FiActivity,
    FiCheckCircle, FiArrowRight, FiArrowLeft
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const EMPTY_FORM = {
    name: '', phone: '', brideGroom: '', customerType: '', gender: '', religion: '',
    visitedDate: new Date().toISOString().split('T')[0],
    marriageDate: '', dateNotFixed: false,
    address: '', sourceOfAddress: '', areaName: '', locationName: '',
    assignedTo: '', priority: 'MEDIUM', followUpDate: '', response: '', weightInGrams: '',
    notes: '', company: '', email: '', source: ''
};

const STEPS = [
    { id: 1, label: 'Basic Info' },
    { id: 2, label: 'Visit & Marriage' },
    { id: 3, label: 'Location & Source' },
    { id: 4, label: 'Assignment' },
];

const inputStyle = { backgroundColor: 'var(--background)', color: 'var(--text-primary)' };
const labelStyle = { color: 'var(--text-secondary)' };

// Helper: Color Mappings
const statusColors = {
    'PENDING': 'bg-blue-100 text-blue-600 border-blue-200',
    'COMPLETED': 'bg-green-100 text-green-600 border-green-200',
    'LOST': 'bg-red-100 text-red-600 border-red-200'
};

const priorityColors = {
    'LOW': 'bg-slate-100 text-slate-600 border-slate-200',
    'MEDIUM': 'bg-amber-100 text-amber-600 border-amber-200',
    'HIGH': 'bg-red-100 text-red-600 border-red-200'
};

// Helper: Due Date Status
const getDueDateStatus = (dueDate, status) => {
    if (!dueDate || status !== 'PENDING') return 'normal';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);

    if (due < today) return 'overdue';
    if (due.getTime() === today.getTime()) return 'today';
    return 'normal';
};

const Field = ({ label, children }) => (
    <div>
        <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>{label}</label>
        {children}
    </div>
);

export default function Leads() {
    const { theme } = useTheme();
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [users, setUsers] = useState([]);
    const [stages, setStages] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);

    useEffect(() => {
        const u = localStorage.getItem('user');
        if (u) setCurrentUser(JSON.parse(u));
    }, []);
    const isAdmin = currentUser?.role === 'admin';

    // Create/Edit Modal
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [editingId, setEditingId] = useState(null);
    const [step, setStep] = useState(1);
    const [phoneValidation, setPhoneValidation] = useState({ available: true, message: '', type: null });
    const [phoneChecking, setPhoneChecking] = useState(false);

    // Stage Modal
    const [showStageModal, setShowStageModal] = useState(false);
    const [selectedLead, setSelectedLead] = useState(null);
    const [nextStageId, setNextStageId] = useState('');
    const [stageDueDate, setStageDueDate] = useState('');
    const [stageNotes, setStageNotes] = useState('');
    const [stageSubmitting, setStageSubmitting] = useState(false);

    // Status Modal (Admin only)
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [statusValue, setStatusValue] = useState('');
    const [statusSubmitting, setStatusSubmitting] = useState(false);

    // History Modal
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historyLead, setHistoryLead] = useState(null);
    const [leadHistory, setLeadHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    // Notes Modal
    const [showNotesModal, setShowNotesModal] = useState(false);
    const [notesValue, setNotesValue] = useState('');
    const [notesSubmitting, setNotesSubmitting] = useState(false);
    const [isNoteViewMode, setIsNoteViewMode] = useState(false);

    // Filters
    const [filterStage, setFilterStage] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterStaff, setFilterStaff] = useState('');
    const [filterPriority, setFilterPriority] = useState('');
    const [filterStartDate, setFilterStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [filterEndDate, setFilterEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [filterDueDateType, setFilterDueDateType] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    useEffect(() => {
        fetchLeads({ startDate: filterStartDate, endDate: filterEndDate });
        fetchUsers();
        fetchStages();
    }, []);

    const fetchLeads = useCallback(async (params = {}) => {
        setLoading(true);
        try {
            const res = await api.get('/crm/leads', { params });
            // Handle both legacy array response and new paginated object response
            setLeads(res.data.leads || res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, []);

    const fetchUsers = async () => {
        try { const res = await api.get('/users'); setUsers(res.data); } catch (err) { console.error(err); }
    };
    const fetchStages = async () => {
        try { const res = await api.get('/crm/stages'); setStages(res.data); } catch (err) { console.error(err); }
    };

    const checkPhoneAvailability = async (phone) => {
        if (!phone || phone.length < 5) { setPhoneValidation({ available: true, message: '', type: null }); return; }
        setPhoneChecking(true);
        try {
            const res = await api.get(`/crm/leads/validate-phone?phone=${encodeURIComponent(phone)}`);
            setPhoneValidation({ available: res.data.available, message: res.data.message || '', type: res.data.type || null });
        } catch (err) { console.error(err); }
        finally { setPhoneChecking(false); }
    };

    const applyFilters = () => {
        const params = {};
        if (filterStage) params.stageId = filterStage;
        if (filterStatus) params.status = filterStatus;
        if (filterStaff) params.staffId = filterStaff;
        if (filterPriority) params.priority = filterPriority;
        if (filterDueDateType) params.dueDateType = filterDueDateType;
        if (filterStartDate) params.startDate = filterStartDate;
        if (filterEndDate) params.endDate = filterEndDate;
        fetchLeads(params);
    };

    const clearFilters = () => {
        setFilterStage(''); setFilterStatus(''); setFilterStaff('');
        setFilterPriority(''); setFilterDueDateType('');
        const today = new Date().toISOString().split('T')[0];
        setFilterStartDate(today); setFilterEndDate(today);
        fetchLeads({ startDate: today, endDate: today });
    };

    const setQuickFilter = (type) => {
        setFilterStage(''); setFilterStatus(''); setFilterStaff(''); setFilterPriority('');
        setFilterDueDateType(type === filterDueDateType ? '' : type);
        const params = {};
        if (type && type !== filterDueDateType) params.dueDateType = type;
        fetchLeads(params);
    };

    const openAddModal = () => {
        setEditingId(null); setForm(EMPTY_FORM); setStep(1);
        setPhoneValidation({ available: true, message: '', type: null });
        setShowModal(true);
    };

    const handleEdit = (lead) => {
        setForm({
            ...EMPTY_FORM, ...lead,
            visitedDate: lead.visitedDate ? new Date(lead.visitedDate).toISOString().split('T')[0] : '',
            marriageDate: lead.marriageDate ? new Date(lead.marriageDate).toISOString().split('T')[0] : '',
            followUpDate: lead.followUpDate ? new Date(lead.followUpDate).toISOString().split('T')[0] : '',
            assignedTo: lead.assignedTo || '', priority: lead.priority || 'MEDIUM',
        });
        setEditingId(lead.id); setStep(1);
        setPhoneValidation({ available: true, message: '', type: null });
        setShowModal(true);
    };

    const handleSubmit = async () => {
        try {
            if (editingId) {
                await api.put(`/crm/leads/${editingId}`, form);
                toast.success('Lead updated');
            } else {
                await api.post('/crm/leads', form);
                toast.success('Lead created');
            }
            setShowModal(false); setEditingId(null); setForm(EMPTY_FORM);
            fetchLeads();
        } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm();
        if (result.isConfirmed) {
            try { await api.delete(`/crm/leads/${id}`); toast.success('Lead deleted'); fetchLeads(); }
            catch (err) { toast.error('Failed to delete'); }
        }
    };

    // Stage Modal
    const openStageModal = (lead) => {
        setSelectedLead(lead);
        const currentIndex = stages.findIndex(s => s.id === lead.stageId);
        const nextStage = stages[currentIndex + 1];
        setNextStageId(nextStage ? String(nextStage.id) : '');
        setStageDueDate('');
        setShowStageModal(true);
    };

    const handleStageUpdate = async (e) => {
        e.preventDefault();
        if (!stageDueDate) { toast.error('Due Date is mandatory'); return; }
        if (!nextStageId) { toast.error('Lead is already at the final stage'); return; }
        setStageSubmitting(true);
        try {
            await api.post(`/crm/leads/${selectedLead.id}/stage`, {
                stageId: nextStageId, dueDate: stageDueDate
            });
            toast.success('Stage updated');
            setShowStageModal(false); fetchLeads();
        } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
        finally { setStageSubmitting(false); }
    };

    // Notes Modal
    const openNotesModal = (lead) => {
        setSelectedLead(lead);
        if (lead.hasCurrentStageNote) {
            // Find the most recent note for this stage in history
            const stageNote = lead.history?.find(h => 
                h.toStageId === lead.stageId && 
                h.notes && h.notes.trim() !== '' &&
                (h.action === 'NOTE_ADDED' || h.action === 'CREATED' || h.action === 'STAGE_CHANGE')
            );
            setNotesValue(stageNote?.notes || 'No note content found');
            setIsNoteViewMode(true);
        } else {
            setNotesValue('');
            setIsNoteViewMode(false);
        }
        setShowNotesModal(true);
    };

    const handleAddNote = async (e) => {
        e.preventDefault();
        if (!notesValue.trim()) { toast.error('Note is required'); return; }
        setNotesSubmitting(true);
        try {
            await api.post(`/crm/leads/${selectedLead.id}/notes`, { notes: notesValue });
            toast.success('Note added');
            setShowNotesModal(false);
            fetchLeads();
        } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
        finally { setNotesSubmitting(false); }
    };

    // Status Modal
    const openStatusModal = (lead) => {
        setSelectedLead(lead); setStatusValue(''); setShowStatusModal(true);
    };

    const handleStatusUpdate = async (e) => {
        e.preventDefault();
        if (!statusValue) { toast.error('Select a status'); return; }
        setStatusSubmitting(true);
        try {
            await api.patch(`/crm/leads/${selectedLead.id}/status`, { status: statusValue });
            toast.success(`Lead marked as ${statusValue}`);
            setShowStatusModal(false); fetchLeads();
        } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
        finally { setStatusSubmitting(false); }
    };

    // History Modal
    const openHistory = async (lead) => {
        setHistoryLead(lead); setShowHistoryModal(true); setHistoryLoading(true);
        try { const res = await api.get(`/crm/leads/${lead.id}/history`); setLeadHistory(res.data); }
        catch (err) { toast.error('Failed to load history'); }
        finally { setHistoryLoading(false); }
    };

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



    const canGoNext = () => {
        if (step === 1) return form.name.trim() && form.phone.trim() && phoneValidation.type !== 'LEAD';
        return true;
    };

    return (
        <div className="p-6 w-full mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>

            {/* HEADER */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Leads</h1>
                    <p className="mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>{leads.length} leads total</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setShowFilters(v => !v)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold border transition"
                        style={{ color: showFilters ? theme.primaryColor : 'var(--text-secondary)', borderColor: showFilters ? theme.primaryColor : 'var(--border)', backgroundColor: showFilters ? `${theme.primaryColor}14` : 'var(--surface)' }}>
                        <FiFilter size={15} /> Filters
                    </button>
                    <button onClick={openAddModal}
                        className="flex items-center gap-2 text-white px-5 py-2.5 rounded-xl font-bold transition shadow-lg active:scale-95"
                        style={{ backgroundColor: theme.primaryColor }}>
                        <FiPlus /> Add Lead
                    </button>
                </div>
            </div>

            {/* QUICK FILTER TABS */}
            <div className="flex gap-3 mb-4 flex-wrap">
                <button onClick={() => setQuickFilter('')}
                    className="px-4 py-1.5 rounded-full text-sm font-bold border transition"
                    style={{ backgroundColor: !filterDueDateType ? theme.primaryColor : 'var(--surface)', color: !filterDueDateType ? '#fff' : 'var(--text-secondary)', borderColor: !filterDueDateType ? theme.primaryColor : 'var(--border)' }}>
                    All Leads
                </button>
                {dueDateQuickTabs.map(t => (
                    <button key={t.key} onClick={() => setQuickFilter(t.key)}
                        className="px-4 py-1.5 rounded-full text-sm font-bold border transition"
                        style={{ backgroundColor: filterDueDateType === t.key ? t.color : 'var(--surface)', color: filterDueDateType === t.key ? '#fff' : t.color, borderColor: t.color }}>
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ADVANCED FILTER PANEL */}
            {showFilters && (
                <div className="mb-5 p-4 rounded-2xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>From Date</label>
                            <input type="date" className="input w-full" style={inputStyle} value={filterStartDate} onChange={e => setFilterStartDate(e.target.value)} />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>To Date</label>
                            <input type="date" className="input w-full" style={inputStyle} value={filterEndDate} onChange={e => setFilterEndDate(e.target.value)} />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>Stage</label>
                            <select className="input w-full" style={inputStyle} value={filterStage} onChange={e => setFilterStage(e.target.value)}>
                                <option value="">All Stages</option>
                                {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>Status</label>
                            <select className="input w-full" style={inputStyle} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                                <option value="">All Status</option>
                                <option value="PENDING">Pending</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="LOST">Lost</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>Staff</label>
                            <select className="input w-full" style={inputStyle} value={filterStaff} onChange={e => setFilterStaff(e.target.value)}>
                                <option value="">All Staff</option>
                                {users.map(u => <option key={u.id} value={u.id}>{u.name || u.username}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>Priority</label>
                            <select className="input w-full" style={inputStyle} value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
                                <option value="">All Priorities</option>
                                <option value="HIGH">High</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="LOW">Low</option>
                            </select>
                        </div>
                        <div className="flex items-end gap-2 border-t lg:border-t-0 pt-4 lg:pt-0">
                            <button onClick={applyFilters} className="flex-1 py-2.5 rounded-xl font-bold text-white text-sm" style={{ backgroundColor: theme.primaryColor }}>Apply</button>
                            <button onClick={clearFilters} className="px-4 py-2.5 rounded-xl font-bold text-sm" style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>Clear</button>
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
                                        {lead.brideGroom && <span className="text-[10px] px-1.5 py-0.5 rounded font-bold" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>{lead.brideGroom}</span>}
                                    </td>
                                    <td className="px-5 py-3">
                                        <div className="flex flex-col gap-0.5">
                                            {lead.phone && <div className="flex items-center gap-1.5 font-semibold text-xs" style={{ color: 'var(--text-primary)' }}><FiPhone size={11} style={{ color: 'var(--text-secondary)' }} /> {lead.phone}</div>}
                                            {lead.areaName && <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}><FiBriefcase size={11} /> {lead.areaName}</div>}
                                        </div>
                                    </td>
                                    <td className="px-5 py-3">
                                        <div className="flex items-center gap-2">
                                            {lead.stage ? (
                                                <span className="px-2.5 py-1 rounded-full text-xs font-bold"
                                                    style={{ backgroundColor: `${lead.stage.color}20`, color: lead.stage.color, border: `1px solid ${lead.stage.color}50` }}>
                                                    {lead.stage.name}
                                                </span>
                                            ) : <span className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>No stage</span>}
                                            <button 
                                                onClick={() => openNotesModal(lead)}
                                                className={`p-1 rounded transition-colors ${lead.hasCurrentStageNote ? 'text-green-500 hover:bg-green-50' : 'text-slate-400 hover:bg-slate-100 hover:text-primary'}`}
                                                title={lead.hasCurrentStageNote ? "View Stage Note" : "Add Stage Note"}
                                            >
                                                {lead.hasCurrentStageNote ? <FiCheckCircle size={15} /> : <FiFileText size={15} />}
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-5 py-3">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase ${statusColors[lead.status] || ''}`}>{lead.status}</span>
                                    </td>
                                    <td className="px-5 py-3">
                                        <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase inline-block ${priorityColors[lead.priority] || ''}`}>{lead.priority}</div>
                                    </td>
                                    <td className="px-5 py-3">
                                        {lead.dueDate ? (
                                            <div className="flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5">
                                                    <FiCalendar size={12} style={{ color: dueSt === 'overdue' ? 'var(--danger)' : dueSt === 'today' ? 'var(--warning)' : 'var(--success)' }} />
                                                    <span className="text-xs font-bold" style={{ color: dueSt === 'overdue' ? 'var(--danger)' : dueSt === 'today' ? 'var(--warning)' : 'var(--text-primary)' }}>
                                                        {new Date(lead.dueDate).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                {dueSt === 'overdue' && <span className="w-fit text-[9px] px-1 py-0.5 rounded bg-red-100 text-red-600 font-black">OVERDUE</span>}
                                                {dueSt === 'today' && <span className="w-fit text-[9px] px-1 py-0.5 rounded bg-orange-100 text-orange-600 font-black">TODAY</span>}
                                            </div>
                                        ) : <span className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>Not set</span>}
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
                                        ) : <span className="italic text-xs" style={{ color: 'var(--text-secondary)' }}>Unassigned</span>}
                                    </td>
                                    <td className="px-5 py-3 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            {lead.status === 'PENDING' && (
                                                <button onClick={() => openStageModal(lead)}
                                                    className="p-2.5 rounded-xl hover:bg-amber-50 text-amber-600 transition-all border border-transparent hover:border-amber-100" 
                                                    title="Move to Next Stage">
                                                    <FiArrowRight size={18} />
                                                </button>
                                            )}
                                            {isAdmin && lead.status === 'PENDING' && (
                                                <button onClick={() => openStatusModal(lead)}
                                                    className="p-2.5 rounded-xl hover:bg-emerald-50 text-emerald-600 transition-all border border-transparent hover:border-emerald-100" 
                                                    title="Finalize Result (Completed/Lost)">
                                                    <FiCheckCircle size={18} />
                                                </button>
                                            )}
                                            {lead.customerId && (
                                                <button onClick={() => window.open(`/crm/customer-360/${lead.customerId}`, '_blank')}
                                                    className="p-2.5 rounded-xl hover:bg-primary/10 text-primary transition-all border border-transparent hover:border-primary/20" 
                                                    title="Customer 360">
                                                    <FiActivity size={18} />
                                                </button>
                                            )}
                                            <button onClick={() => { setForm(lead); setEditingId(lead.id); setStep(1); setShowModal(true); }}
                                                className="p-2.5 rounded-xl hover:bg-blue-50 text-blue-600 transition-all border border-transparent hover:border-blue-100" 
                                                title="Edit Lead">
                                                <FiEdit2 size={16} />
                                            </button>
                                            <button onClick={() => openHistory(lead)}
                                                className="p-2.5 rounded-xl hover:bg-slate-100 text-slate-600 transition-all border border-transparent" 
                                                title="View History">
                                                <FiFileText size={18} />
                                            </button>
                                            <button onClick={() => handleDelete(lead.id)}
                                                className="p-2.5 rounded-xl hover:bg-red-50 text-red-600 transition-all border border-transparent hover:border-red-100" 
                                                title="Delete Lead">
                                                <FiTrash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {leads.length === 0 && !loading && (
                            <tr><td colSpan="8" className="p-12 text-center" style={{ color: 'var(--text-secondary)' }}>
                                No leads found. {filterDueDateType && <span>Try changing the filter or <button onClick={clearFilters} className="underline font-bold">show all</button>.</span>}
                            </td></tr>
                        )}
                        {loading && <tr><td colSpan="8" className="p-8 text-center" style={{ color: 'var(--text-secondary)' }}>Loading...</td></tr>}
                    </tbody>
                </table>
            </div>

            {/* ===================== CREATE / EDIT MODAL — 4-STEP WIZARD ===================== */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>

                        {/* Modal Header */}
                        <div className="p-6 border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div className="flex justify-between items-center mb-5">
                                <h2 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>{editingId ? 'Edit Lead' : 'New Lead'}</h2>
                                <button onClick={() => setShowModal(false)} className="font-bold text-sm" style={{ color: 'var(--text-secondary)' }}>✕ Close</button>
                            </div>

                            {/* Step Indicator */}
                            <div className="flex items-center gap-0">
                                {STEPS.map((s, idx) => {
                                    const isActive = step === s.id;
                                    const isDone = step > s.id;
                                    return (
                                        <div key={s.id} className="flex items-center flex-1">
                                            <div className="flex flex-col items-center flex-1">
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border-2 transition-all`}
                                                    style={{
                                                        backgroundColor: isDone ? theme.primaryColor : isActive ? `${theme.primaryColor}20` : 'var(--background)',
                                                        borderColor: isDone || isActive ? theme.primaryColor : 'var(--border)',
                                                        color: isDone ? '#fff' : isActive ? theme.primaryColor : 'var(--text-secondary)'
                                                    }}>
                                                    {isDone ? <FiCheck size={13} /> : s.id}
                                                </div>
                                                <span className="text-[10px] font-bold mt-1 text-center leading-tight" style={{ color: isActive ? theme.primaryColor : 'var(--text-secondary)' }}>
                                                    {s.label}
                                                </span>
                                            </div>
                                            {idx < STEPS.length - 1 && (
                                                <div className="h-0.5 flex-1 mx-1 mb-4 rounded-full transition-all"
                                                    style={{ backgroundColor: step > s.id ? theme.primaryColor : 'var(--border)' }} />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Step Content */}
                        <div className="p-6 overflow-y-auto" style={{ maxHeight: '55vh' }}>

                            {/* STEP 1: Basic Info */}
                            {step === 1 && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Field label="Customer Name *">
                                        <input required className="input w-full h-11" style={inputStyle}
                                            value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} placeholder="Full Name" />
                                    </Field>
                                    <Field label="Mobile Number *">
                                        <div className="relative">
                                            <input required className={`input w-full h-11 ${phoneValidation.type === 'LEAD' ? 'border-red-500' : ''}`} style={inputStyle}
                                                value={form.phone}
                                                onChange={e => {
                                                    const val = e.target.value;
                                                    setForm(prev => ({ ...prev, phone: val }));
                                                    checkPhoneAvailability(val);
                                                }}
                                                placeholder="+91..." />
                                            {phoneChecking && <div className="absolute right-3 top-1/2 -translate-y-1/2"><div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" /></div>}
                                        </div>
                                        {phoneValidation.message && (
                                            <p className={`text-[10px] mt-1 font-bold ${phoneValidation.available ? 'text-blue-500' : phoneValidation.type === 'LEAD' ? 'text-red-500' : 'text-yellow-500'}`}>
                                                {phoneValidation.type === 'LEAD' ? <FiX className="inline mr-1" /> : phoneValidation.type === 'CUSTOMER' ? <FiAlertCircle className="inline mr-1" /> : <FiCheck className="inline mr-1" />}
                                                {phoneValidation.message}
                                            </p>
                                        )}
                                    </Field>
                                    <Field label="Bride / Groom">
                                        <select className="input w-full h-11" style={inputStyle} value={form.brideGroom || ''} onChange={e => setForm(prev => ({ ...prev, brideGroom: e.target.value }))}>
                                            <option value="">Select Option</option>
                                            <option value="BRIDE">Bride</option>
                                            <option value="GROOM">Groom</option>
                                        </select>
                                    </Field>
                                    <Field label="Customer Type">
                                        <select className="input w-full h-11" style={inputStyle} value={form.customerType || ''} onChange={e => setForm(prev => ({ ...prev, customerType: e.target.value }))}>
                                            <option value="">Select Type</option>
                                            <option value="NEW">New</option>
                                            <option value="LOYAL">Loyal</option>
                                            <option value="VIP">VIP</option>
                                        </select>
                                    </Field>
                                    <Field label="Gender">
                                        <select className="input w-full h-11" style={inputStyle} value={form.gender || ''} onChange={e => setForm(prev => ({ ...prev, gender: e.target.value }))}>
                                            <option value="">Select Gender</option>
                                            <option value="MALE">Male</option>
                                            <option value="FEMALE">Female</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </Field>
                                    <Field label="Religion">
                                        <select className="input w-full h-11" style={inputStyle} value={form.religion || ''} onChange={e => setForm(prev => ({ ...prev, religion: e.target.value }))}>
                                            <option value="">Select Religion</option>
                                            <option value="HINDU">Hindu</option>
                                            <option value="MUSLIM">Muslim</option>
                                            <option value="CHRISTIAN">Christian</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </Field>
                                </div>
                            )}

                            {/* STEP 2: Visit & Marriage */}
                            {step === 2 && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Field label="Visited Date *">
                                        <input type="date" required className="input w-full h-11" style={inputStyle}
                                            value={form.visitedDate} onChange={e => setForm(prev => ({ ...prev, visitedDate: e.target.value }))} />
                                    </Field>
                                    <Field label="Marriage Date">
                                        <input type="date" className="input w-full h-11" style={{ ...inputStyle, opacity: form.dateNotFixed ? 0.4 : 1 }}
                                            disabled={form.dateNotFixed}
                                            value={form.marriageDate || ''} onChange={e => setForm(prev => ({ ...prev, marriageDate: e.target.value }))} />
                                    </Field>
                                    <div className="md:col-span-2 flex items-center gap-3">
                                        <div
                                            className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer flex-shrink-0`}
                                            style={{ backgroundColor: form.dateNotFixed ? theme.primaryColor : 'var(--border)' }}
                                            onClick={() => setForm(prev => ({ ...prev, dateNotFixed: !prev.dateNotFixed, marriageDate: !prev.dateNotFixed ? '' : prev.marriageDate }))}>
                                            <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.dateNotFixed ? 'translate-x-5' : ''}`} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Date Not Fixed (DNF)</p>
                                            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Toggle ON to disable the marriage date field</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: Location & Source */}
                            {step === 3 && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Field label="Area Name">
                                        <input className="input w-full h-11" style={inputStyle}
                                            value={form.areaName || ''} onChange={e => setForm(prev => ({ ...prev, areaName: e.target.value }))} placeholder="Area" />
                                    </Field>
                                    <Field label="Location Name">
                                        <input className="input w-full h-11" style={inputStyle}
                                            value={form.locationName || ''} onChange={e => setForm(prev => ({ ...prev, locationName: e.target.value }))} placeholder="Location" />
                                    </Field>
                                    <Field label="Source of Address">
                                        <input className="input w-full h-11" style={inputStyle}
                                            value={form.sourceOfAddress || ''} onChange={e => setForm(prev => ({ ...prev, sourceOfAddress: e.target.value }))} placeholder="How did they find us?" />
                                    </Field>
                                    <div />
                                    <div className="md:col-span-2">
                                        <Field label="Full Address">
                                            <textarea className="input w-full h-20 py-2" style={inputStyle}
                                                value={form.address || ''} onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))} placeholder="Complete Address" />
                                        </Field>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4: Assignment & Follow-up */}
                            {step === 4 && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Field label="Owner / Employee">
                                        <select className="input w-full h-11" style={inputStyle} value={form.assignedTo || ''} onChange={e => setForm(prev => ({ ...prev, assignedTo: e.target.value }))}>
                                            <option value="">Unassigned</option>
                                            {users.map(u => <option key={u.id} value={u.id}>{u.name || u.username}</option>)}
                                        </select>
                                    </Field>
                                    <Field label="Priority">
                                        <select className="input w-full h-11" style={inputStyle} value={form.priority || 'MEDIUM'} onChange={e => setForm(prev => ({ ...prev, priority: e.target.value }))}>
                                            <option value="LOW">Low</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="HIGH">High</option>
                                        </select>
                                    </Field>
                                    <Field label="Follow Up Date">
                                        <input type="date" className="input w-full h-11" style={inputStyle}
                                            value={form.followUpDate || ''} onChange={e => setForm(prev => ({ ...prev, followUpDate: e.target.value }))} />
                                    </Field>
                                    <Field label="Weight (grams)">
                                        <input type="number" step="0.01" className="input w-full h-11" style={inputStyle}
                                            value={form.weightInGrams || ''} onChange={e => setForm(prev => ({ ...prev, weightInGrams: e.target.value }))} placeholder="e.g. 22.5" />
                                    </Field>
                                    <div className="md:col-span-2">
                                        <Field label="Response">
                                            <input className="input w-full h-11" style={inputStyle}
                                                value={form.response || ''} onChange={e => setForm(prev => ({ ...prev, response: e.target.value }))} placeholder="Customer response / remarks" />
                                        </Field>
                                    </div>
                                    <div className="md:col-span-2">
                                        <Field label="Internal Notes">
                                            <textarea className="input w-full h-20 py-2" style={inputStyle}
                                                value={form.notes || ''} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))} placeholder="Internal notes..." />
                                        </Field>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Step Navigation */}
                        <div className="px-6 pb-6 pt-4 border-t flex justify-between items-center gap-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--background)' }}>
                            <button type="button" onClick={() => setStep(s => s - 1)} disabled={step === 1}
                                className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold border transition disabled:opacity-40"
                                style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>
                                <FiArrowLeft size={15} /> Back
                            </button>
                            <div className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>Step {step} of {STEPS.length}</div>
                            {step < STEPS.length ? (
                                <button type="button" onClick={() => setStep(s => s + 1)} disabled={!canGoNext()}
                                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-white transition disabled:opacity-40"
                                    style={{ backgroundColor: theme.primaryColor }}>
                                    Next Step <FiArrowRight size={15} />
                                </button>
                            ) : (
                                <button type="button" onClick={handleSubmit}
                                    disabled={!phoneValidation.available && phoneValidation.type === 'LEAD'}
                                    className="flex items-center gap-2 px-8 py-2.5 rounded-xl font-bold text-white transition disabled:opacity-40"
                                    style={{ backgroundColor: theme.primaryColor }}>
                                    <FiCheck size={15} /> {editingId ? 'Update Lead' : 'Create Lead'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ===================== STAGE MODAL (Stage only — no Status options) ===================== */}
            {showStageModal && selectedLead && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-sm border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-5 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Move to Next Stage</h3>
                                <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>{selectedLead.name}</p>
                            </div>
                            <button onClick={() => setShowStageModal(false)} style={{ color: 'var(--text-secondary)' }}><FiX size={20} /></button>
                        </div>
                        <form onSubmit={handleStageUpdate} className="p-5 space-y-5">
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>Current Stage</label>
                                <div className="p-3 rounded-xl border text-sm font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    {stages.find(s => s.id === selectedLead.stageId)?.name || 'First stage'}
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>Next Stage</label>
                                <div className="p-3 rounded-xl border text-sm font-bold border-primary/30" style={{ backgroundColor: 'var(--background)', color: 'var(--primary)' }}>
                                    {stages.find(s => s.id === parseInt(nextStageId))?.name || 'End of Pipeline'}
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}><FiCalendar className="inline mr-1" size={11} />Next Action Date *</label>
                                <input type="date" required className="input w-full h-11" style={{ ...inputStyle, color: 'var(--danger)' }}
                                    value={stageDueDate} onChange={e => setStageDueDate(e.target.value)} />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="submit" disabled={stageSubmitting || !nextStageId}
                                    className="flex-[2] text-white py-3.5 rounded-2xl font-black transition-all disabled:opacity-50"
                                    style={{ backgroundColor: theme.primaryColor }}>
                                    {stageSubmitting ? 'Updating...' : 'Confirm Stage Update'}
                                </button>
                                <button type="button" onClick={() => setShowStageModal(false)}
                                    className="flex-1 py-3.5 rounded-2xl font-black transition"
                                    style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== NOTES MODAL ===================== */}
            {showNotesModal && selectedLead && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-sm border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-5 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Stage Documentation</h3>
                                <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>{selectedLead.name} · {stages.find(s => s.id === selectedLead.stageId)?.name || 'Prospect'}</p>
                            </div>
                            <button onClick={() => setShowNotesModal(false)} style={{ color: 'var(--text-secondary)' }}><FiX size={20} /></button>
                        </div>
                        <form onSubmit={handleAddNote} className="p-5 space-y-5">
                            {!isNoteViewMode && (
                                <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                                    Important: You must add at least one note for this stage before you can move to the next stage.
                                </p>
                            )}
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={labelStyle}>
                                    <FiFileText className="inline mr-1" size={11} />
                                    {isNoteViewMode ? 'Completed Note' : 'New Note *'}
                                </label>
                                {isNoteViewMode ? (
                                    <div className="p-4 rounded-2xl border text-sm leading-relaxed" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}>
                                        {notesValue}
                                    </div>
                                ) : (
                                    <textarea required rows={4} className="input w-full py-3" style={inputStyle}
                                        placeholder="Document the interaction, follow-up, or requirements..."
                                        value={notesValue} onChange={e => setNotesValue(e.target.value)} />
                                )}
                            </div>
                            <div className="flex gap-3">
                                {!isNoteViewMode && (
                                    <button type="submit" disabled={notesSubmitting || !notesValue.trim()}
                                        className="flex-[2] text-white py-3.5 rounded-2xl font-black transition-all disabled:opacity-50"
                                        style={{ backgroundColor: theme.primaryColor }}>
                                        {notesSubmitting ? 'Saving...' : 'Add Note'}
                                    </button>
                                )}
                                <button type="button" onClick={() => setShowNotesModal(false)}
                                    className={`${isNoteViewMode ? 'w-full' : 'flex-1'} py-3.5 rounded-2xl font-black transition`}
                                    style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                                    {isNoteViewMode ? 'Done' : 'Cancel'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== STATUS MODAL (Admin only — Completed / Lost) ===================== */}
            {showStatusModal && selectedLead && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-sm border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-5 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>Update Status</h3>
                                <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>{selectedLead.name} · Admin Action</p>
                            </div>
                            <button onClick={() => setShowStatusModal(false)} style={{ color: 'var(--text-secondary)' }}><FiX size={20} /></button>
                        </div>
                        <form onSubmit={handleStatusUpdate} className="p-5 space-y-5">
                            <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                                Mark this lead as a final result. This action cannot be undone.
                            </p>
                            <div className="grid grid-cols-2 gap-3">
                                <button type="button" onClick={() => setStatusValue('COMPLETED')}
                                    className="p-4 rounded-2xl border-2 font-bold text-sm flex flex-col items-center gap-2 transition-all"
                                    style={{
                                        borderColor: statusValue === 'COMPLETED' ? '#10b981' : 'var(--border)',
                                        backgroundColor: statusValue === 'COMPLETED' ? '#10b98115' : 'var(--background)',
                                        color: statusValue === 'COMPLETED' ? '#10b981' : 'var(--text-secondary)'
                                    }}>
                                    <FiCheckCircle size={24} />
                                    COMPLETED
                                    <span className="text-[10px] font-normal text-center">Lead converted successfully</span>
                                </button>
                                <button type="button" onClick={() => setStatusValue('LOST')}
                                    className="p-4 rounded-2xl border-2 font-bold text-sm flex flex-col items-center gap-2 transition-all"
                                    style={{
                                        borderColor: statusValue === 'LOST' ? 'var(--danger)' : 'var(--border)',
                                        backgroundColor: statusValue === 'LOST' ? 'var(--danger-light)' : 'var(--background)',
                                        color: statusValue === 'LOST' ? 'var(--danger)' : 'var(--text-secondary)'
                                    }}>
                                    <FiX size={24} />
                                    LOST
                                    <span className="text-[10px] font-normal text-center">Lead did not convert</span>
                                </button>
                            </div>
                            <div className="flex gap-3">
                                <button type="submit" disabled={statusSubmitting || !statusValue}
                                    className="flex-[2] text-white py-3.5 rounded-2xl font-black transition-all disabled:opacity-50"
                                    style={{ backgroundColor: statusValue === 'LOST' ? 'var(--danger)' : '#10b981' }}>
                                    {statusSubmitting ? 'Saving...' : `Confirm ${statusValue || '...'}`}
                                </button>
                                <button type="button" onClick={() => setShowStatusModal(false)}
                                    className="flex-1 py-3.5 rounded-2xl font-black transition"
                                    style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== HISTORY MODAL ===================== */}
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
                                    <div className="absolute left-4 top-0 bottom-0 w-0.5" style={{ backgroundColor: 'var(--border)' }} />
                                    <div className="space-y-5">
                                        {leadHistory.map(h => {
                                            const badge = getActionBadge(h.action);
                                            return (
                                                <div key={h.id} className="flex gap-4">
                                                    <div className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border-2"
                                                        style={{ backgroundColor: badge.bg, borderColor: badge.color }}>
                                                        {h.action === 'CREATED' && <FiCheck size={13} style={{ color: badge.color }} />}
                                                        {h.action === 'STAGE_CHANGE' && <FiChevronRight size={13} style={{ color: badge.color }} />}
                                                        {(h.action === 'COMPLETED' || h.action === 'STATUS_CHANGE') && <FiCheck size={13} style={{ color: badge.color }} />}
                                                        {h.action === 'LOST' && <FiX size={13} style={{ color: badge.color }} />}
                                                        {!['CREATED', 'STAGE_CHANGE', 'COMPLETED', 'LOST', 'STATUS_CHANGE'].includes(h.action) && <FiClock size={13} style={{ color: badge.color }} />}
                                                    </div>
                                                    <div className="flex-1 pb-2">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black" style={{ backgroundColor: badge.bg, color: badge.color }}>{badge.label}</span>
                                                            {h.fromStage && h.toStage && (
                                                                <span className="text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                                                                    <span style={{ color: h.fromStage.color }}>{h.fromStage.name}</span>
                                                                    <FiChevronRight size={11} />
                                                                    <span style={{ color: h.toStage.color }}>{h.toStage.name}</span>
                                                                </span>
                                                            )}
                                                            {!h.fromStage && h.toStage && <span className="text-xs font-semibold" style={{ color: h.toStage.color }}>→ {h.toStage.name}</span>}
                                                        </div>
                                                        {h.notes && <p className="mt-1.5 text-xs p-2.5 rounded-xl" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }}>{h.notes}</p>}
                                                        <div className="flex items-center gap-3 mt-1.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                                                            <span className="flex items-center gap-1"><FiUser size={10} /> {h.performer?.name || h.performer?.username || 'System'}</span>
                                                            <span className="flex items-center gap-1"><FiClock size={10} /> {new Date(h.timestamp).toLocaleString()}</span>
                                                            {h.dueDate && <span className="flex items-center gap-1" style={{ color: 'var(--danger)' }}><FiCalendar size={10} /> Due: {new Date(h.dueDate).toLocaleDateString()}</span>}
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
