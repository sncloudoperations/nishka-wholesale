import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import api from '@/lib/api';
import { FiBox, FiUser, FiArrowRight, FiArrowLeft, FiMinusCircle, FiSearch } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';

export default function WorkerStock() {
    const [workerStock, setWorkerStock] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        setUser(storedUser);
        fetchBranches();
    }, []);

    useEffect(() => {
        fetchStock();
    }, [selectedBranch]);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (e) {
            console.error('Error fetching branches:', e);
        }
    };

    const fetchStock = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/production/workers/stock?branchId=${selectedBranch}`);
            setWorkerStock(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const filteredWorkers = workerStock.filter(w =>
        w.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        w.username?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Worker Stock Report</h1>
                    <p className="text-gray-500 text-sm">Real-time material balance with smiths and factory workers</p>
                </div>

                <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
                    {user?.role === 'admin' && (
                        <div className="w-full md:w-64">
                            <SearchableSelect
                                options={[{ value: 'all', label: 'All Branches' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                                value={selectedBranch}
                                onChange={(val) => setSelectedBranch(val)}
                                placeholder="Filter Branch..."
                            />
                        </div>
                    )}
                    <div className="relative w-full md:w-64">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search worker..."
                            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-gray-400 font-medium">Loading worker statements...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {filteredWorkers.map((worker) => (
                        <div key={worker.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
                            <div className="bg-gray-50 p-4 border-b flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                                        {worker.name.charAt(0)}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-800">{worker.name}</h3>
                                        <p className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{worker.username}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] font-black bg-blue-100 text-blue-600 px-2 py-1 rounded-full uppercase">
                                        {worker.pendingJobCards} Active Jobs
                                    </span>
                                </div>
                            </div>

                            <div className="p-4 grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">Gold Balance</p>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-xl font-black text-gray-800">{worker.goldStock}</span>
                                        <span className="text-xs text-gray-400 font-bold">g</span>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">Stone Balance</p>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-xl font-black text-gray-800">{worker.stoneStock}</span>
                                        <span className="text-xs text-gray-400 font-bold">pcs</span>
                                    </div>
                                </div>
                            </div>

                            <div className="px-4 py-3 bg-primary/5 flex justify-between items-center text-[11px]">
                                <a href={`/production/worker-ledger/${worker.id}`} className="text-primary font-bold flex items-center gap-1 hover:underline transition-all">
                                    <FiArrowRight size={14} /> Full Ledger
                                </a>

                                <button className="text-red-500 font-bold flex items-center gap-1 hover:underline">
                                    <FiMinusCircle size={14} /> Adjust Stock
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {filteredWorkers.length === 0 && !loading && (
                <div className="bg-white p-20 text-center rounded-2xl border border-dashed border-gray-200">
                    <FiBox className="mx-auto text-4xl text-gray-200 mb-4" />
                    <h3 className="text-lg font-bold text-gray-600">No Workers Found</h3>
                    <p className="text-gray-400">Try adjusting your branch filter or search term.</p>
                </div>
            )}
        </div>
    );
}

WorkerStock.getLayout = (page) => <Layout>{page}</Layout>;
