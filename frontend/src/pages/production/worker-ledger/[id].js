import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import api from '@/lib/api';
import { FiArrowLeft, FiActivity, FiUser, FiCalendar, FiArrowDown, FiArrowUp } from 'react-icons/fi';
import Link from 'next/link';

export default function WorkerLedger() {
    const router = useRouter();
    const { id } = router.query;
    const [ledger, setLedger] = useState([]);
    const [worker, setWorker] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (id) fetchLedger();
    }, [id]);

    const fetchLedger = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/production/workers/${id}/ledger`);
            setLedger(res.data.ledger);
            setWorker(res.data.worker);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <Layout><div className="p-20 text-center animate-pulse">Loading Ledger...</div></Layout>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link href="/production/worker-stock" className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                        <FiArrowLeft size={24} className="text-gray-600" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">{worker?.name}'s Ledger</h1>
                        <p className="text-gray-500 text-sm">Chronological transaction history for factory materials</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 bg-primary/5 px-4 py-2 rounded-xl border border-primary/10">
                    <FiUser className="text-primary" />
                    <span className="text-sm font-bold text-primary uppercase">{worker?.username}</span>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                        <tr>
                            <th className="px-6 py-4">Date</th>
                            <th className="px-6 py-4">Transaction Type</th>
                            <th className="px-6 py-4">Reference No</th>
                            <th className="px-6 py-4 text-emerald-600">Issued (In)</th>
                            <th className="px-6 py-4 text-red-600">Receipt (Out)</th>
                            <th className="px-6 py-4">Remarks</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 text-sm">
                        {ledger.map((row, idx) => (
                            <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                                <td className="px-6 py-4 font-medium text-gray-600">{new Date(row.date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 px-6 py-4">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${row.type === 'ISSUE' ? 'bg-emerald-50 text-emerald-700' :
                                            row.type === 'RECEIPT' ? 'bg-red-50 text-red-700' :
                                                'bg-blue-50 text-blue-700'
                                        }`}>
                                        {row.type}
                                    </span>
                                </td>
                                <td className="px-6 py-4 font-mono font-bold text-primary">{row.ref}</td>
                                <td className="px-6 py-4">
                                    {row.goldIn > 0 && <span className="flex items-center gap-1 text-emerald-600 font-bold"><FiArrowDown size={12} /> {row.goldIn}g</span>}
                                    {row.stoneIn > 0 && <span className="block text-[10px] text-emerald-500">{row.stoneIn} pcs</span>}
                                </td>
                                <td className="px-6 py-4">
                                    {row.goldOut > 0 && <span className="flex items-center gap-1 text-red-600 font-bold"><FiArrowUp size={12} /> {row.goldOut}g</span>}
                                </td>
                                <td className="px-6 py-4 text-gray-400 italic text-xs">{row.remarks || '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {ledger.length === 0 && (
                <div className="p-20 text-center bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                    <FiActivity size={48} className="mx-auto text-gray-300 mb-4" />
                    <p className="text-gray-500 font-bold">No transactions recorded for this worker yet.</p>
                </div>
            )}
        </div>
    );
}

WorkerLedger.getLayout = (page) => <Layout>{page}</Layout>;
