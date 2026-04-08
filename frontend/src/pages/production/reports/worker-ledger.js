import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { FiFilter, FiDownload, FiPrinter, FiSearch, FiArrowRight, FiArrowDown, FiArrowUp } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import SearchableSelect from '@/components/SearchableSelect';
import Link from 'next/link';

export default function WorkersLedgerReport() {
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState([]);
    const [branches, setBranches] = useState([]);
    const [workers, setWorkers] = useState([]);
    const [user, setUser] = useState(null);

    // Filters
    const [filters, setFilters] = useState({
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        branchId: 'all',
        workerId: 'all'
    });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setFilters(prev => ({ ...prev, branchId: u.branchId?.toString() || '' }));
            }
        }
        fetchBranches();
        fetchWorkers();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchWorkers = async () => {
        try {
            const res = await api.get('/user');
            setWorkers(res.data.filter(u => u.role === 'worker' || u.role === 'staff'));
        } catch (err) {
            console.error(err);
        }
    };

    const fetchReport = async () => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (filters.startDate) queryParams.append('startDate', filters.startDate);
            if (filters.endDate) queryParams.append('endDate', filters.endDate);
            if (filters.branchId !== 'all') queryParams.append('branchId', filters.branchId);
            if (filters.workerId !== 'all') queryParams.append('workerId', filters.workerId);

            const res = await api.get(`/production/reports/worker-ledger?${queryParams.toString()}`);
            setReportData(res.data.data || []);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load worker ledger report");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReport();
    }, [filters.branchId, filters.workerId]);

    const handlePrint = () => {
        const doc = new jsPDF();
        doc.setFontSize(18);
        doc.text("Workers Ledger Summary Report", 14, 20);
        doc.setFontSize(10);
        doc.text(`Period: ${filters.startDate} to ${filters.endDate}`, 14, 30);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 140, 30);

        autoTable(doc, {
            startY: 35,
            head: [['Worker', 'OB (g)', 'Issued (g)', 'Received (g)', 'Closing (g)']],
            body: reportData.map(r => [
                r.workerName,
                r.openingBalance.weight.toFixed(3),
                r.issued.weight.toFixed(3),
                r.received.weight.toFixed(3),
                r.closingBalance.weight.toFixed(3)
            ]),
            theme: 'striped',
            headStyles: { fillStyle: '#111827' }
        });

        doc.save(`Worker_Ledger_${filters.startDate}_to_${filters.endDate}.pdf`);
    };

    return (
        <div className="space-y-6">
            <Head>
                <title>Workers Ledger Report | Jewellery ERP</title>
            </Head>

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 tracking-tight">Workers Ledger Report</h1>
                    <p className="text-gray-500 text-sm">Consolidated material movement and outstanding balance per worker</p>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={handlePrint}
                        className="flex items-center gap-2 bg-gray-800 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-700 transition shadow-sm"
                    >
                        <FiPrinter /> Print PDF
                    </button>
                    <button 
                        onClick={() => {
                            const csvContent = "data:text/csv;charset=utf-8," 
                                + ["Worker,Opening Balance,Issued,Received,Closing Balance", 
                                   ...reportData.map(r => `${r.workerName},${r.openingBalance.weight},${r.issued.weight},${r.received.weight},${r.closingBalance.weight}`)
                                  ].join("\n");
                            const encodedUri = encodeURI(csvContent);
                            const link = document.createElement("a");
                            link.setAttribute("href", encodedUri);
                            link.setAttribute("download", "worker_ledger.csv");
                            document.body.appendChild(link);
                            link.click();
                        }}
                        className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-700 transition shadow-sm"
                    >
                        <FiDownload /> Export CSV
                    </button>
                </div>
            </div>

            {/* Filter Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Start Date</label>
                        <input
                            type="date"
                            className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-primary outline-none"
                            value={filters.startDate}
                            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">End Date</label>
                        <input
                            type="date"
                            className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-primary outline-none"
                            value={filters.endDate}
                            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                        />
                    </div>
                    {user?.role === 'admin' && (
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Branch</label>
                            <SearchableSelect
                                options={[{ value: 'all', label: 'All Branches' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                                value={filters.branchId}
                                onChange={(val) => setFilters({ ...filters, branchId: val })}
                            />
                        </div>
                    )}
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Worker</label>
                        <SearchableSelect
                            options={[{ value: 'all', label: 'All Workers' }, ...workers.map(w => ({ value: w.id.toString(), label: w.name }))]}
                            value={filters.workerId}
                            onChange={(val) => setFilters({ ...filters, workerId: val })}
                        />
                    </div>
                </div>
                <div className="mt-4 flex justify-end">
                    <button 
                        onClick={fetchReport}
                        className="bg-primary text-white px-6 py-2 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-primary-dark transition shadow-lg shadow-primary/20"
                    >
                        <FiFilter /> Generate Report
                    </button>
                </div>
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            <tr>
                                <th className="px-6 py-4">Worker Name</th>
                                <th className="px-6 py-4 text-right">Opening Balance</th>
                                <th className="px-6 py-4 text-right text-red-500">Issued (Period)</th>
                                <th className="px-6 py-4 text-right text-emerald-600">Received (Period)</th>
                                <th className="px-6 py-4 text-right">Closing Balance</th>
                                <th className="px-6 py-4 text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 text-sm">
                            {loading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan="6" className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-full"></div></td>
                                    </tr>
                                ))
                            ) : reportData.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center text-gray-400 italic">No worker transactions found for this period.</td>
                                </tr>
                            ) : reportData.map((row, idx) => (
                                <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-gray-800">{row.workerName}</div>
                                        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{row.username}</div>
                                    </td>
                                    <td className="px-6 py-4 text-right font-medium text-gray-600">
                                        {row.openingBalance.weight.toFixed(3)}g
                                        <div className="text-[10px] text-gray-400">{row.openingBalance.stones} pcs</div>
                                    </td>
                                    <td className="px-6 py-4 text-right text-red-600 font-bold">
                                        <div className="flex items-center justify-end gap-1"><FiArrowUp size={12} /> {row.issued.weight.toFixed(3)}g</div>
                                        <div className="text-[10px] text-red-400 font-normal">{row.issued.stones} pcs</div>
                                    </td>
                                    <td className="px-6 py-4 text-right text-emerald-600 font-bold">
                                        <div className="flex items-center justify-end gap-1"><FiArrowDown size={12} /> {row.received.weight.toFixed(3)}g</div>
                                        <div className="text-[10px] text-emerald-400 font-normal">{row.received.stones} pcs</div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className={`font-black ${row.closingBalance.weight > 0 ? 'text-gray-900 underline decoration-primary decoration-2' : 'text-gray-400'}`}>
                                            {row.closingBalance.weight.toFixed(3)}g
                                        </div>
                                        <div className="text-[10px] text-gray-400 font-bold">{row.closingBalance.stones} pcs</div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <Link 
                                            href={`/production/worker-ledger/${row.workerId}`}
                                            className="inline-flex items-center gap-1 text-primary font-bold text-[11px] hover:underline"
                                        >
                                            View Detailed Ledger <FiArrowRight />
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
