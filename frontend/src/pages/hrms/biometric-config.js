import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2, FiEdit2, FiServer, FiGlobe, FiRefreshCw, FiCheckCircle, FiEye, FiAlertTriangle, FiXCircle } from 'react-icons/fi';
import { MdFingerprint } from 'react-icons/md';
import { formatDateTime } from '@/utils/dateUtils';

export default function BiometricConfig() {
    const [machines, setMachines] = useState([]);
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [formData, setFormData] = useState({ name: '', ip: '', port: 4370, branchId: null, isActive: true });
    const [editingId, setEditingId] = useState(null);
    const [testingId, setTestingId] = useState(null);
    const [syncingId, setSyncingId] = useState(null);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historyLogs, setHistoryLogs] = useState([]);
    const [deviceUsers, setDeviceUsers] = useState([]);
    const [selectedMachine, setSelectedMachine] = useState(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('logs');
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [machineToDelete, setMachineToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        fetchMachines();
        fetchBranches();
    }, []);

    const fetchMachines = async () => {
        try {
            const { data } = await api.get('/hrms/biometric/machines');
            setMachines(data);
        } catch (err) {
            toast.error('Failed to fetch machines');
        } finally {
            setLoading(false);
        }
    };

    const fetchBranches = async () => {
        try {
            const { data } = await api.get('/branches');
            setBranches(data);
        } catch (err) {
            console.error(err);
        }
    };

    const handleTestConnection = async (machine) => {
        setTestingId(machine.id);
        try {
            const { data } = await api.post('/hrms/biometric/test-connection', {
                ip: machine.ip,
                port: machine.port,
                id: machine.id // Pass ID to persist status
            });
            if (data.success) {
                toast.success(data.message);
                fetchMachines(); // Refresh to get persisted status
            } else {
                toast.error(data.message);
                fetchMachines();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Connection failed');
            fetchMachines();
        } finally {
            setTestingId(null);
        }
    };

    const handleSyncLogs = async (machineId) => {
        setSyncingId(machineId);
        try {
            const { data } = await api.post(`/hrms/biometric/sync/logs/${machineId}`);
            toast.success(data.message);
            fetchMachines();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Sync failed');
        } finally {
            setSyncingId(null);
        }
    };

    const handleSyncUsers = async (machineId) => {
        setSyncingId(machineId);
        try {
            const { data } = await api.post(`/hrms/biometric/sync/users/${machineId}`);
            toast.success(data.message);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Sync failed');
        } finally {
            setSyncingId(null);
        }
    };

    const handleSyncUsersFromMachine = async (machineId) => {
        setSyncingId(machineId);
        try {
            const { data } = await api.post(`/hrms/biometric/sync/users-from-machine/${machineId}`);
            toast.success(data.message);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Sync failed');
        } finally {
            setSyncingId(null);
        }
    };

    const handleFullSync = async (machineId) => {
        setSyncingId(machineId);
        try {
            const { data } = await api.post(`/hrms/biometric/sync/full/${machineId}`);
            toast.success(data.message);
            fetchMachines(); // Refresh to update last sync time
        } catch (err) {
            toast.error(err.response?.data?.error || 'Full Sync failed');
        } finally {
            setSyncingId(null);
        }
    };

    const handleViewHistory = async (machine) => {
        setSelectedMachine(machine);
        setShowHistoryModal(true);
        setActiveTab('logs');
        fetchHistoryData(machine.id, 'logs');
    };

    const fetchHistoryData = async (machineId, tab) => {
        setHistoryLoading(true);
        try {
            if (tab === 'logs') {
                const { data } = await api.get(`/hrms/biometric/machines/${machineId}/logs`);
                setHistoryLogs(data);
            } else {
                const { data } = await api.get(`/hrms/biometric/machines/${machineId}/users-on-device`);
                setDeviceUsers(data);
            }
        } catch (err) {
            toast.error(`Failed to fetch ${tab === 'logs' ? 'history' : 'users'}`);
        } finally {
            setHistoryLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/hrms/biometric/machines/${editingId}`, formData);
                toast.success('Machine updated');
            } else {
                await api.post('/hrms/biometric/machines', formData);
                toast.success('Machine added');
            }
            setShowModal(false);
            setEditingId(null);
            setFormData({ name: '', ip: '', port: 4370, branchId: '', isActive: true });
            fetchMachines();
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to save machine');
        }
    };

    const handleDelete = (machine) => {
        setMachineToDelete(machine);
        setShowDeleteModal(true);
    };

    const confirmDelete = async () => {
        if (!machineToDelete) return;
        setIsDeleting(true);
        try {
            await api.delete(`/hrms/biometric/machines/${machineToDelete.id}`);
            toast.success('Machine deleted successfully');
            fetchMachines();
            setShowDeleteModal(false);
            setMachineToDelete(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete machine');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <MdFingerprint className="text-primary" /> Biometric Machines
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Configure and sync your attendance devices</p>
                </div>
                <button
                    onClick={() => { setEditingId(null); setFormData({ name: '', ip: '', port: 4370, branchId: '', isActive: true }); setShowModal(true); }}
                    className="h-11 px-6 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center gap-2"
                >
                    <FiPlus /> Add Machine
                </button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {machines.length === 0 ? (
                    <div className="col-span-full py-20 bg-white rounded-3xl border-2 border-slate-100 border-dashed flex flex-col items-center justify-center text-center">
                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-6 border border-slate-100 shadow-inner">
                            <FiServer size={32} />
                        </div>
                        <h3 className="text-lg font-black text-slate-700 uppercase tracking-tight">No Machines Configured</h3>
                        <p className="text-slate-400 text-sm mt-2 max-w-xs mx-auto font-medium">Click the Add Machine button to start configuring your attendance devices.</p>
                    </div>
                ) : (
                    machines.map(m => (
                        <div key={m.id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-xl hover:border-primary/20 transition-all duration-300 group">
                            <div className="flex justify-between items-start mb-6">
                                <div className="flex items-center gap-4">
                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 ${m.isActive ? 'bg-primary/10 text-primary shadow-inner' : 'bg-slate-100 text-slate-400'}`}>
                                        <MdFingerprint size={32} />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-slate-800 text-lg leading-tight tracking-tight">{m.name}</h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            <div className={`w-2 h-2 rounded-full ${m.isOnline === true ? 'bg-emerald-500 animate-pulse' : m.isOnline === false ? 'bg-red-500' : 'bg-slate-300'}`} />
                                            <span className={`text-[10px] font-black uppercase tracking-widest ${m.isOnline === true ? 'text-emerald-500' : m.isOnline === false ? 'text-red-500' : 'text-slate-400'}`}>
                                                {m.isOnline === true ? 'Online' : m.isOnline === false ? 'Offline' : 'Unknown'}
                                            </span>
                                        </div>
                                        <p className="text-[10px] font-black text-slate-400 font-mono mt-1.5 px-2 py-0.5 bg-slate-50 rounded-lg border border-slate-100 inline-block uppercase tracking-widest">{m.ip}:{m.port}</p>
                                    </div>
                                </div>
                                <div className="flex gap-1">
                                    <button className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl transition-all" title="View History" onClick={() => handleViewHistory(m)}>
                                        <FiEye size={16} />
                                    </button>
                                    <button className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl transition-all" title="Edit Machine" onClick={() => { setEditingId(m.id); setFormData(m); setShowModal(true); }}>
                                        <FiEdit2 size={16} />
                                    </button>
                                    <button className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all" title="Delete Machine" onClick={() => handleDelete(m)}>
                                        <FiTrash2 size={16} />
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-3 mb-6">
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-medium uppercase tracking-widest text-[10px]">Branch:</span>
                                    <span className="text-slate-700 font-black">{m.branch?.name || 'Global'}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-medium uppercase tracking-widest text-[10px]">Last Sync:</span>
                                    <span className="text-slate-700 font-black">{m.lastSync ? formatDateTime(m.lastSync) : 'Never'}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2 mt-4 pt-6 border-t border-slate-50">
                                <button
                                    className="h-12 bg-primary text-white rounded-xl flex items-center justify-center gap-3 transition-all shadow-lg shadow-primary/20 active:scale-95 group overflow-hidden relative"
                                    onClick={() => handleFullSync(m.id)}
                                    disabled={syncingId === m.id}
                                >
                                    <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 skew-x-12"></div>
                                    <FiRefreshCw className={`${syncingId === m.id ? 'animate-spin' : ''}`} size={18} />
                                    <span className="font-black text-[10px] uppercase tracking-widest">Perform Full Sync</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mt-2">
                                <button
                                    className="h-10 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded-lg flex items-center justify-center gap-2 transition-all shadow-none hover:shadow-sm active:scale-95 group"
                                    onClick={() => handleTestConnection(m)}
                                    disabled={testingId === m.id}
                                >
                                    <FiGlobe className={`${testingId === m.id ? 'animate-spin' : ''} text-slate-400 group-hover:text-slate-600`} size={14} />
                                    <span className="text-[9px] font-bold uppercase tracking-wider">Test</span>
                                </button>
                                <button
                                    className="h-10 border border-emerald-100 bg-emerald-50/10 hover:bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center gap-2 transition-all group"
                                    onClick={() => handleSyncLogs(m.id)}
                                    disabled={syncingId === m.id}
                                >
                                    <FiRefreshCw className={`${syncingId === m.id ? 'animate-spin' : ''} text-emerald-500`} size={14} />
                                    <span className="text-[9px] font-bold uppercase tracking-wider">Logs only</span>
                                </button>
                                <button
                                    className="h-10 border border-blue-100 bg-blue-50/10 hover:bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center gap-2 transition-all group"
                                    onClick={() => handleSyncUsers(m.id)}
                                    disabled={syncingId === m.id}
                                >
                                    <FiPlus className="text-blue-500" size={14} />
                                    <span className="text-[9px] font-bold uppercase tracking-wider">Push Users</span>
                                </button>
                                <button
                                    className="h-10 border border-purple-100 bg-purple-50/10 hover:bg-purple-50 text-purple-600 rounded-lg flex items-center justify-center gap-2 transition-all group"
                                    onClick={() => handleSyncUsersFromMachine(m.id)}
                                    disabled={syncingId === m.id}
                                >
                                    <FiRefreshCw className="text-purple-500" size={14} />
                                    <span className="text-[9px] font-bold uppercase tracking-wider">Pull Users</span>
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in-95 duration-300 overflow-hidden border border-white/20">
                        <div className="p-8 border-b border-slate-100 bg-slate-50/50">
                            <div className="flex justify-between items-center">
                                <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                                    <MdFingerprint className="text-primary" /> {editingId ? 'Edit Machine' : 'Add Machine'}
                                </h2>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-red-500 transition-colors">
                                    <FiXCircle size={24} />
                                </button>
                            </div>
                            <p className="text-sm text-slate-500 font-medium mt-1">Attendance device network configuration</p>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Machine Name</label>
                                <input
                                    required
                                    className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                    placeholder="e.g. Front Office"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">IP Address</label>
                                    <input
                                        required
                                        className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                        placeholder="192.168.1.201"
                                        value={formData.ip}
                                        onChange={e => setFormData({ ...formData, ip: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Port</label>
                                    <input
                                        required
                                        type="number"
                                        className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                        placeholder="4370"
                                        value={formData.port}
                                        onChange={e => setFormData({ ...formData, port: parseInt(e.target.value) })}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Branch</label>
                                <select
                                    className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all appearance-none"
                                    value={formData.branchId || ''}
                                    onChange={e => setFormData({ ...formData, branchId: e.target.value ? parseInt(e.target.value) : null })}
                                >
                                    <option value="">Global / Head Office</option>
                                    {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" checked={formData.isActive} onChange={() => setFormData({ ...formData, isActive: !formData.isActive })} className="sr-only peer" />
                                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary"></div>
                                    <span className="ml-3 text-xs font-black text-slate-600 uppercase tracking-widest">Active Status</span>
                                </label>
                            </div>
                            <div className="pt-4">
                                <button type="submit" className="w-full h-12 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all">
                                    {editingId ? 'Save Changes' : 'Register Machine'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showDeleteModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => !isDeleting && setShowDeleteModal(false)}></div>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm relative overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
                        <div className="p-8 text-center border-b border-slate-50">
                            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center text-red-500 mx-auto mb-6 ring-8 ring-red-50/50">
                                <FiAlertTriangle size={40} />
                            </div>
                            <h2 className="text-xl font-black text-slate-800 tracking-tight leading-tight">Remove Machine?</h2>
                            <p className="text-slate-500 text-sm font-medium mt-2 leading-relaxed px-4">
                                Are you sure you want to delete <span className="font-bold text-red-600">"{machineToDelete?.name}"</span>?
                                <br />This action will stop all automated syncs.
                            </p>
                        </div>
                        <div className="p-6 bg-slate-50/50 flex gap-3">
                            <button
                                className="flex-1 h-12 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 hover:bg-slate-100 transition-all active:scale-95"
                                onClick={() => setShowDeleteModal(false)}
                                disabled={isDeleting}
                            >
                                Cancel
                            </button>
                            <button
                                className="flex-1 h-12 bg-red-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200 transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                                onClick={confirmDelete}
                                disabled={isDeleting}
                            >
                                {isDeleting ? (
                                    <FiRefreshCw className="animate-spin" size={14} />
                                ) : (
                                    <>Delete Now</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {showHistoryModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl animate-in zoom-in-95 duration-300 overflow-hidden border border-white/20 max-h-[90vh] flex flex-col">
                        <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                            <div>
                                <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                                    <FiRefreshCw className="text-primary" /> Machine Info
                                </h2>
                                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1.5 px-2 py-0.5 bg-white rounded border border-slate-200 inline-block">{selectedMachine?.name} &bull; {selectedMachine?.ip}</p>
                            </div>
                            <button onClick={() => setShowHistoryModal(false)} className="text-slate-400 hover:text-red-500 transition-colors">
                                <FiXCircle size={24} />
                            </button>
                        </div>

                        <div className="flex bg-slate-50/50 p-1 m-4 rounded-xl border border-slate-200 self-start">
                            {[
                                { id: 'logs', label: 'Sync History' },
                                { id: 'users', label: 'Users on Device' }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => { setActiveTab(tab.id); fetchHistoryData(selectedMachine.id, tab.id); }}
                                    className={`px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                                        activeTab === tab.id 
                                        ? 'bg-white shadow-sm text-primary' 
                                        : 'text-slate-400 hover:text-slate-600'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 pb-6">
                            {historyLoading ? (
                                <div className="p-20 text-center">
                                    <div className="animate-spin text-primary mx-auto mb-4 tracking-normal"><FiRefreshCw size={32} /></div>
                                    <p className="text-slate-400 text-sm">Loading {activeTab === 'logs' ? 'sync history' : 'device users'}...</p>
                                </div>
                            ) : activeTab === 'logs' ? (
                                historyLogs.length === 0 ? (
                                    <div className="p-20 text-center">
                                        <p className="text-slate-500 font-medium">No logs found for this machine.</p>
                                        <p className="text-xs text-slate-400 mt-1">Manual sync or automated task will create logs here.</p>
                                    </div>
                                ) : (
                                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                        <table className="w-full text-left">
                                            <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee</th>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Time</th>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status / Synced</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {historyLogs.map(log => (
                                                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-700">
                                                            {log.user?.name || 'Unknown'} <span className="text-xs text-slate-400 ml-1">#{log.machineId}</span>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono text-[13px]">
                                                            {formatDateTime(log.timestamp)}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap flex items-center gap-2">
                                                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider ${log.status === 'CHECK_IN' ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'}`}>
                                                                {log.status.replace('_', ' ')}
                                                            </span>
                                                            {log.synced && (
                                                                <span className="text-green-500 flex items-center gap-0.5" title="Processed to Attendance">
                                                                    <FiCheckCircle size={14} /> <span className="text-[10px] font-bold">OK</span>
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            ) : (
                                deviceUsers.length === 0 ? (
                                    <div className="p-20 text-center">
                                        <p className="text-slate-500 font-medium">No users found on this machine.</p>
                                    </div>
                                ) : (
                                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                        <table className="w-full text-left">
                                            <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Machine User</th>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Device ID</th>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Emp Code</th>
                                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Mapping Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {deviceUsers.map(user => (
                                                    <tr key={user.uid} className="hover:bg-slate-50 transition-colors">
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-700">
                                                            {user.name}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                                                            {user.uid}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                                                            {user.employeeCode || '-'}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            {user.mappedName ? (
                                                                <span className="flex items-center gap-1.5 text-green-600 text-[11px] font-bold">
                                                                    <FiCheckCircle size={14} /> Linked to {user.mappedName}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400 text-[11px] italic">Not mapped to system</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            )}
                        </div>

                        <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex justify-end">
                            <button className="h-11 px-8 rounded-xl font-black text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-200 transition-all active:scale-95 border border-slate-200 bg-white" onClick={() => setShowHistoryModal(false)}>Close Window</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
