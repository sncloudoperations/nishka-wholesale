import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { FiPlus, FiSearch, FiFileText, FiClock, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { useTabs } from '@/context/TabContext';

export default function JobCards() {
    const { theme } = useTheme();
    const [jobCards, setJobCards] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [models, setModels] = useState([]);
    const [formData, setFormData] = useState({
        jobCardNumber: '',
        date: new Date().toISOString().split('T')[0],
        targetDate: '',
        modelId: '',
        quantity: '',
        expectedWeight: '',
        remarks: '',
        branchId: '', // Optional: will be used by admin
    });
    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);


    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            fetchBranches();
        }
        fetchJobCards();
        fetchModels();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (error) {
            console.error('Error fetching branches:', error);
        }
    };


    const fetchJobCards = async () => {
        try {
            const res = await api.get('/production/job-cards');
            setJobCards(res.data);
        } catch (error) {
            console.error('Error fetching job cards:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchModels = async () => {
        try {
            const res = await api.get('/model-masters');
            setModels(res.data);
        } catch (error) {
            console.error('Error fetching models:', error);
        }
    };

    const fetchNextNumber = async (branchId) => {
        try {
            const params = branchId ? { branchId } : {};
            const res = await api.get('/production/next-job-card-number', { params });
            setFormData(prev => ({ ...prev, jobCardNumber: res.data.nextNumber }));
        } catch (error) {
            console.error('Error fetching next job card number:', error.response?.status, error.message);
            setFormData(prev => ({ ...prev, jobCardNumber: '' }));
        }
    };

    useEffect(() => {
        if (showModal) {
            const bId = formData.branchId || user?.branchId;
            if (bId) {
                const branch = branches.find(b => b.id === parseInt(bId));
                if (branch?.billDate) {
                    setFormData(prev => ({ ...prev, date: new Date(branch.billDate).toISOString().split('T')[0] }));
                }
            }
        }
    }, [showModal, formData.branchId, user, branches]);



    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/production/job-cards', formData);
            setShowModal(false);
            fetchJobCards();
            setFormData({
                jobCardNumber: '',
                date: new Date().toISOString().split('T')[0],
                targetDate: '',
                modelId: '',
                quantity: '',
                expectedWeight: '',
                remarks: '',
                branchId: user?.role === 'admin' ? '' : undefined
            });

        } catch (error) {
            console.error('Error creating job card:', error);
            const msg = error.response?.data?.error || error.response?.data?.message || 'Failed to create Job Card';
            alert(`Error: ${msg}`);
        }
    };


    const getStatusColor = (status) => {
        switch (status) {
            case 'PENDING': return 'bg-yellow-100 text-yellow-800';
            case 'IN_PROGRESS': return 'bg-blue-100 text-blue-800';
            case 'COMPLETED': return 'bg-green-100 text-green-800';
            case 'CANCELLED': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="space-y-6">
            <Head>
                <title>Job Cards | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="bg-primary p-6 rounded-xl text-white flex justify-between items-center shadow-lg">
                <div>
                    <h1 className="text-2xl font-bold text-white mb-0.5">Job Cards</h1>
                    <p className="text-blue-100 text-sm opacity-90">Manage production orders and factory job cards</p>
                </div>
                <button
                    onClick={() => {
                        setShowModal(true);
                        if (user?.role !== 'admin') {
                            fetchNextNumber();
                        }
                    }}
                    className="flex items-center gap-2 bg-white text-primary hover:bg-blue-50 px-6 py-2.5 rounded-lg transition-all font-bold shadow-md transform hover:scale-105 active:scale-95"
                >
                    <FiPlus /> New Job Card
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex gap-4 items-center">
                <div className="relative flex-1">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by Job Card No or Model..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
                    />
                </div>
            </div>

            {/* List Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-100">
                        <tr>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Job Card No</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Date</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Model</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Qty</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Est. Wt</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Status</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Target Date</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                        {loading ? (
                            <tr><td colSpan="7" className="px-6 py-10 text-center text-gray-400">Loading job cards...</td></tr>
                        ) : jobCards.length === 0 ? (
                            <tr><td colSpan="7" className="px-6 py-10 text-center text-gray-400">No job cards found</td></tr>
                        ) : (
                            jobCards.map((card) => (
                                <tr key={card.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4 font-bold text-primary">{card.jobCardNumber}</td>
                                    <td className="px-6 py-4">{new Date(card.date).toLocaleDateString()}</td>
                                    <td className="px-6 py-4 font-medium text-gray-800">{card.model.name}</td>
                                    <td className="px-6 py-4">{card.quantity}</td>
                                    <td className="px-6 py-4">{card.expectedWeight}g</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${getStatusColor(card.status)}`}>
                                            {card.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">{card.targetDate ? new Date(card.targetDate).toLocaleDateString() : '-'}</td>
                                </tr>
                            ))
                        )}
                        {/* Grid Summary Row */}
                        {!loading && jobCards.length > 0 && (
                            <tr className="bg-slate-50 font-black border-t-2 border-slate-200">
                                <td className="px-6 py-4 text-primary uppercase tracking-wider text-xs">Total Summary</td>
                                <td className="px-6 py-4 text-gray-500 font-bold">{jobCards.filter(c => c.status !== 'CANCELLED').length} Active</td>
                                <td className="px-6 py-4"></td>
                                <td className="px-6 py-4 text-primary font-bold">{jobCards.filter(c => c.status !== 'CANCELLED').reduce((sum, c) => sum + parseInt(c.quantity || 0), 0)} Pcs</td>
                                <td className="px-6 py-4 text-red-600 font-black text-base">
                                    {jobCards.filter(c => c.status !== 'CANCELLED').reduce((sum, c) => sum + parseFloat(c.expectedWeight || 0), 0).toFixed(3)}g
                                </td>
                                <td className="px-6 py-4 text-[10px] text-gray-400">Total Estimates</td>
                                <td className="px-6 py-4"></td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* New Job Card Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in duration-200">
                        <div className="bg-primary p-4 flex justify-between items-center text-white">
                            <h2 className="text-lg font-bold">New Job Card</h2>
                            <button onClick={() => setShowModal(false)}><FiXCircle size={24} /></button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Job Card No</label>
                                    <input
                                        required
                                        readOnly
                                        type="text"
                                        value={formData.jobCardNumber}
                                        onChange={(e) => setFormData({ ...formData, jobCardNumber: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg bg-gray-50 focus:ring-0 outline-none transition-all cursor-not-allowed font-bold text-primary"
                                        placeholder="JC-2026-001"
                                    />


                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Date</label>
                                    <input
                                        required
                                        type="date"
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none"
                                    />
                                </div>
                            </div>

                            {user?.role === 'admin' && (
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Target Branch</label>
                                    <select
                                        required
                                        value={formData.branchId}
                                        onChange={(e) => {
                                            const bId = e.target.value;
                                            setFormData({ ...formData, branchId: bId });
                                            if (bId) fetchNextNumber(bId);
                                        }}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none"
                                    >
                                        <option value="">Select Branch</option>
                                        {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                    </select>
                                </div>
                            )}

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase">Model</label>
                                <select
                                    required
                                    value={formData.modelId}
                                    onChange={(e) => setFormData({ ...formData, modelId: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none"
                                >
                                    <option value="">Select Model</option>
                                    {models.map(m => <option key={m.id} value={m.id}>{m.name} ({m.touchPercent}%)</option>)}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Quantity</label>
                                    <input
                                        required
                                        type="number"
                                        value={formData.quantity}
                                        onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none"
                                        placeholder="Number of pieces"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Exp. Weight (g)</label>
                                    <input
                                        required
                                        type="number"
                                        step="0.001"
                                        value={formData.expectedWeight}
                                        onChange={(e) => setFormData({ ...formData, expectedWeight: e.target.value })}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none"
                                        placeholder="Total weight"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase">Target Date</label>
                                <input
                                    type="date"
                                    value={formData.targetDate}
                                    onChange={(e) => setFormData({ ...formData, targetDate: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-500 uppercase">Remarks</label>
                                <textarea
                                    value={formData.remarks}
                                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary/50 outline-none h-20 resize-none"
                                    placeholder="Additional instructions..."
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg transition-all"
                            >
                                Create Job Card
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

