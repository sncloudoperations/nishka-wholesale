import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { showDeleteConfirm } from '@/utils/sweetAlert';

import { FiPlus, FiBriefcase, FiMail, FiPhone, FiEdit2, FiTrash2, FiExternalLink } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function Leads() {
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const { theme } = useTheme();
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({
        name: '', company: '', email: '', phone: '', source: '', status: 'NEW', notes: '',
        visitedDate: new Date().toISOString().split('T')[0],
        marriageDate: '',
        weightInGrams: '',
        religion: '',
        gender: '',
        customerType: '',
        dateNotFixed: false,
        sourceOfAddress: '',
        areaName: '',
        locationName: '',
        response: '',
        address: '',
        assignedTo: '',
        priority: 'MEDIUM',
        followUpDate: ''
    });
    const [editingId, setEditingId] = useState(null);
    const [users, setUsers] = useState([]);

    useEffect(() => {
        fetchLeads();
        fetchUsers();
    }, []);

    const fetchLeads = async () => {
        try {
            const res = await api.get('/crm/leads');
            setLeads(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch (err) { console.error(err); }
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/leads/${editingId}`, form);
                toast.success("Lead updated");
            } else {
                await api.post('/crm/leads', form);
                toast.success("Lead created");
            }
            setShowModal(false);
            setEditingId(null);
            setForm({
                name: '', company: '', email: '', phone: '', source: '', status: 'NEW', notes: '',
                visitedDate: new Date().toISOString().split('T')[0], marriageDate: '', weightInGrams: '',
                sourceOfAddress: '', areaName: '', locationName: '', response: '', address: '', assignedTo: '',
                priority: 'MEDIUM', followUpDate: ''
            });
            fetchLeads();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed");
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
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm();

        if (result.isConfirmed) {
            try {
                await api.delete(`/crm/leads/${id}`);
                toast.success("Lead deleted");
                fetchLeads();
            } catch (err) {
                toast.error("Failed to delete");
            }
        }
    };

    const statusColors = {
        'NEW': 'bg-blue-100 text-blue-800',
        'CONTACTED': 'bg-amber-100 text-amber-800',
        'QUALIFIED': 'bg-primary-light/10',
        'LOST': 'bg-red-100 text-red-800'
    };
    const priorityColors = {
        'LOW': 'bg-slate-100 text-slate-800',
        'MEDIUM': 'bg-blue-100 text-blue-800',
        'HIGH': 'bg-rose-100 text-rose-800'
    };

    return (
        <div className="p-8 w-full mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 tracking-tight">Leads</h1>
                    <p className="text-slate-500 mt-1 font-medium">Manage potential clients</p>
                </div>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setForm({
                            name: '', company: '', email: '', phone: '', source: '', status: 'NEW', notes: '',
                            visitedDate: new Date().toISOString().split('T')[0], marriageDate: '', weightInGrams: '',
                            religion: '', gender: '', customerType: '', dateNotFixed: false,
                            sourceOfAddress: '', areaName: '', locationName: '', response: '', address: '', assignedTo: '',
                            priority: 'MEDIUM', followUpDate: ''
                        });
                        setShowModal(true);
                    }}
                    className="flex items-center gap-2 text-white px-5 py-3 rounded-xl font-bold transition shadow-lg active:scale-95"
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}33` }}
                >
                    <FiPlus /> Add Lead
                </button>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-xs">
                        <tr>
                            <th className="px-6 py-5">Visited / Name</th>
                            <th className="px-6 py-5">Contact / Area</th>
                            <th className="px-6 py-5">Status / Priority</th>
                            <th className="px-6 py-5">Owner / Follow Up</th>
                            <th className="px-6 py-5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {leads.map(lead => (
                            <tr key={lead.id} className="hover:bg-slate-50/80 transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="text-[10px] font-bold mb-1" style={{ color: theme.primaryColor }}>{lead.visitedDate ? new Date(lead.visitedDate).toLocaleDateString() : 'N/A'}</div>
                                    <p className="font-bold text-slate-800 text-base">{lead.name}</p>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        {lead.phone && <div className="flex items-center gap-2 text-slate-600 font-bold"><FiPhone className="text-slate-400" /> {lead.phone}</div>}
                                        {lead.areaName && <div className="flex items-center gap-1.5 text-slate-500 text-xs font-semibold"><FiBriefcase /> {lead.areaName}</div>}
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${statusColors[lead.status] || 'bg-slate-100 text-slate-600'}`}>
                                        {lead.status}
                                    </span>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter ${priorityColors[lead.priority] || 'bg-slate-100'}`}>
                                            {lead.priority}
                                        </span>
                                        {lead.customerType && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 text-[9px] font-black uppercase tracking-tighter">
                                            {lead.customerType}
                                        </span>}
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        {lead.assignedUser ? (
                                            <div className="flex items-center gap-2">
                                                <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold border" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor, borderColor: `${theme.primaryColor}33` }}>
                                                    {lead.assignedUser.name?.[0] || 'U'}
                                                </div>
                                                <span className="text-slate-700 font-bold text-xs">{lead.assignedUser.name}</span>
                                            </div>
                                        ) : <span className="text-slate-400 italic text-xs">Unassigned</span>}
                                        {lead.followUpDate && (
                                            <div className="text-[10px] font-bold text-rose-500">
                                                Follow up: {new Date(lead.followUpDate).toLocaleDateString()}
                                            </div>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {lead.customerId && (
                                            <button
                                                onClick={() => router.push(`/crm/customer-360/${lead.customerId}`)}
                                                className="p-2 text-primary hover:bg-primary-light/10 rounded-lg transition-colors"
                                                title="View 360 Profile"
                                            >
                                                <FiExternalLink size={16} />
                                            </button>
                                        )}
                                        <button onClick={() => handleEdit(lead)} className="p-2 text-slate-400 hover:text-primary hover:bg-primary-light/10 rounded-lg transition-colors"><FiEdit2 /></button>
                                        <button onClick={() => handleDelete(lead.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><FiTrash2 /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {leads.length === 0 && !loading && (
                            <tr><td colSpan="5" className="p-12 text-center text-slate-400">No leads found. Create one to get started.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                            <h2 className="text-xl font-black text-slate-800">{editingId ? 'Edit Lead' : 'New Lead'}</h2>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">Close</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[80vh]">
                            <div className="grid grid-cols-2 gap-6">
                                {/* Left Column */}
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Visited Date</label>
                                        <input type="date" required className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.visitedDate} onChange={e => setForm({ ...form, visitedDate: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Customer Name</label>
                                        <input required className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Full Name" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Mobile Number</label>
                                        <input required className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+91..." />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Address Details</label>
                                        <textarea className="input w-full bg-slate-50 border-transparent focus:bg-white h-24" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Complete Address"></textarea>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Religion</label>
                                        <select className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.religion} onChange={e => setForm({ ...form, religion: e.target.value })}>
                                            <option value="">Select Religion</option>
                                            <option value="HINDU">Hindu</option>
                                            <option value="MUSLIM">Muslim</option>
                                            <option value="CHRISTIAN">Christian</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Gender</label>
                                        <select className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                                            <option value="">Select Gender</option>
                                            <option value="MALE">Male</option>
                                            <option value="FEMALE">Female</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Employee Name (Owner)</label>
                                        <select className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.assignedTo || ''} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                                            <option value="">Unassigned</option>
                                            {users.map(u => (
                                                <option key={u.id} value={u.id}>{u.name || u.username}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Priority</label>
                                        <select className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                                            <option value="LOW">Low</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="HIGH">High</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Follow Up Date</label>
                                        <input type="date" className="input w-full bg-slate-50 border-transparent focus:bg-white font-bold text-rose-600" value={form.followUpDate} onChange={e => setForm({ ...form, followUpDate: e.target.value })} />
                                    </div>
                                </div>

                                {/* Right Column */}
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Marriage Date</label>
                                        <input type="date" className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.marriageDate} onChange={e => setForm({ ...form, marriageDate: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Weight in Grams</label>
                                        <input type="number" step="0.001" className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.weightInGrams} onChange={e => setForm({ ...form, weightInGrams: e.target.value })} placeholder="0.000" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Customer Type</label>
                                        <select className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.customerType} onChange={e => setForm({ ...form, customerType: e.target.value })}>
                                            <option value="">Select Type</option>
                                            <option value="NEW">New</option>
                                            <option value="LOYAL">Loyal</option>
                                            <option value="VIP">VIP</option>
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-2 pt-2">
                                        <input type="checkbox" id="dateNotFixed" className="w-4 h-4 rounded border-slate-300 focus:ring-4" style={{ color: theme.primaryColor, '--tw-ring-color': `${theme.primaryColor}33` }} checked={form.dateNotFixed} onChange={e => setForm({ ...form, dateNotFixed: e.target.checked })} />
                                        <label htmlFor="dateNotFixed" className="text-xs font-bold text-slate-600 uppercase">Date Not Fixed</label>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Source Of Address</label>
                                        <select className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.sourceOfAddress} onChange={e => setForm({ ...form, sourceOfAddress: e.target.value })}>
                                            <option value="">Select Source</option>
                                            <option value="DIRECT">Direct</option>
                                            <option value="NEWS_PAPER">News Paper</option>
                                            <option value="TV">TV Ad</option>
                                            <option value="SOCIAL_MEDIA">Social Media</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Area Name</label>
                                        <input className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.areaName} onChange={e => setForm({ ...form, areaName: e.target.value })} placeholder="Area" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Location Name</label>
                                        <input className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.locationName} onChange={e => setForm({ ...form, locationName: e.target.value })} placeholder="Location" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Response</label>
                                        <input className="input w-full bg-slate-50 border-transparent focus:bg-white" value={form.response} onChange={e => setForm({ ...form, response: e.target.value })} placeholder="Customer Response" />
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 flex gap-3">
                                <button type="submit" className="flex-1 text-white py-4 rounded-2xl font-black text-lg transition shadow-xl active:scale-[0.98]" style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}33` }}>
                                    {editingId ? 'Update Lead' : 'Create Lead'}
                                </button>
                                <button type="button" onClick={() => setShowModal(false)} className="px-8 bg-slate-100 text-slate-600 py-4 rounded-2xl font-bold hover:bg-slate-200 transition">
                                    Exit
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
