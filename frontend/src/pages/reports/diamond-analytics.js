import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '../../context/ThemeContext';
import api from '../../lib/api';
import { FiFilter, FiDownload, FiPrinter, FiRefreshCw, FiCalendar } from 'react-icons/fi';
import { TbDiamond } from 'react-icons/tb';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function DiamondAnalytics() {
    const { theme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [branchId, setBranchId] = useState('all');
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setBranchId(u.branchId?.toString() || '');
            }
        }
        fetchBranches();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error("Failed to load branches");
        }
    };

    useEffect(() => {
        fetchReport();
    }, [branchId, startDate, endDate]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/reports/analytics/diamond-carat?branchId=${branchId}&startDate=${startDate}&endDate=${endDate}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load diamond analytics report");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        const doc = new jsPDF('landscape');
        doc.setFontSize(18);
        doc.text("Diamond Carat-wise Analysis Report", 14, 20);
        doc.setFontSize(10);
        doc.text(`Period: ${startDate} to ${endDate}`, 14, 28);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 240, 28);

        const tableData = data.map(item => [
            item.name,
            item.type,
            item.pieces,
            item.weight.toFixed(3),
            item.barcodes,
            item.metalValue.toLocaleString(undefined, { minimumFractionDigits: 2 }),
            item.makingCharge.toLocaleString(undefined, { minimumFractionDigits: 2 }),
            item.stoneAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }),
            item.taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }),
            item.itemTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })
        ]);

        autoTable(doc, {
            startY: 35,
            head: [['Carat/Quality', 'Type', 'Pcs', 'Total Wt', 'Related Barcodes', 'Metal Val', 'Making', 'Stone', 'Tax', 'Grand Total']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: theme.primaryColor || '#0f172a' },
        });

        doc.save(`Diamond_Analytics_${startDate}.pdf`);
    };

    const totals = data.reduce((acc, item) => ({
        pieces: acc.pieces + item.pieces,
        weight: acc.weight + item.weight,
        metalValue: acc.metalValue + item.metalValue,
        makingCharge: acc.makingCharge + item.makingCharge,
        stoneAmount: acc.stoneAmount + item.stoneAmount,
        taxAmount: acc.taxAmount + item.taxAmount,
        itemTotal: acc.itemTotal + item.itemTotal
    }), { pieces: 0, weight: 0, metalValue: 0, makingCharge: 0, stoneAmount: 0, taxAmount: 0, itemTotal: 0 });

    return (
        <div className="p-6 bg-slate-50 min-h-screen thin-scrollbar">
            <Head>
                <title>Diamond Analytics | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <TbDiamond style={{ color: theme.primaryColor }} /> Diamond Carat-wise Report
                    </h1>
                    <p className="text-sm text-slate-500 font-medium">Detailed breakdown of diamond sales by weight category and quality</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={fetchReport} className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors">
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button 
                        onClick={handlePrint} 
                        style={{ backgroundColor: theme.primaryColor }}
                        className="flex items-center gap-2 px-4 py-2 text-white rounded-lg font-bold text-sm shadow-md hover:brightness-110 transition-all"
                    >
                        <FiPrinter /> Export PDF
                    </button>
                </div>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Branch</label>
                    <select
                        className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                        style={{ '--primary': theme.primaryColor }}
                        value={branchId}
                        onChange={e => setBranchId(e.target.value)}
                        disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                    >
                        {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <option value="all">All Branches</option>}
                        {branches
                            .filter(b => user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE' || b.id === user?.branchId)
                            .map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Start Date</label>
                    <div className="relative">
                        <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="h-10 pl-10 pr-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                            style={{ '--primary': theme.primaryColor }}
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">End Date</label>
                    <div className="relative">
                        <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="h-10 pl-10 pr-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                            style={{ '--primary': theme.primaryColor }}
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-8">
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-b-4 transition-all hover:shadow-md" style={{ borderBottomColor: theme.primaryColor }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Pcs</span>
                    <span className="text-xl font-black text-slate-800">{totals.pieces}</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-b-4 transition-all hover:shadow-md" style={{ borderBottomColor: `${theme.primaryColor}cc` }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Wt (ct)</span>
                    <span className="text-xl font-black" style={{ color: theme.primaryColor }}>{totals.weight.toFixed(3)}</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-b-4 transition-all hover:shadow-md" style={{ borderBottomColor: theme.secondaryColor }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Metal Value</span>
                    <span className="text-xl font-black" style={{ color: theme.secondaryColor }}>{totals.metalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-b-4 transition-all hover:shadow-md" style={{ borderBottomColor: `${theme.primaryColor}99` }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Making</span>
                    <span className="text-xl font-black" style={{ color: theme.primaryColor }}>{totals.makingCharge.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-b-4 transition-all hover:shadow-md" style={{ borderBottomColor: theme.secondaryColor }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Stone Val</span>
                    <span className="text-xl font-black" style={{ color: theme.secondaryColor }}>{totals.stoneAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-b-4 transition-all hover:shadow-md" style={{ borderBottomColor: `${theme.primaryColor}66` }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Tax Amt</span>
                    <span className="text-xl font-black text-slate-600">{totals.taxAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="p-4 rounded-xl shadow-md text-white border transition-all hover:scale-105" style={{ backgroundColor: theme.primaryColor, borderColor: theme.secondaryColor }}>
                    <span className="block text-[10px] font-black opacity-80 uppercase tracking-widest mb-1">Grand Total</span>
                    <span className="text-xl font-black">{totals.itemTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center">
                    <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">Quality Distribution</h2>
                    <span className="text-[10px] font-black bg-white px-2 py-1 rounded border border-slate-200 text-slate-400 uppercase tracking-widest">Weight Based</span>
                </div>
                <div className="overflow-x-auto thin-scrollbar">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50/50 border-b border-slate-100 font-bold tracking-wider">
                            <tr>
                                <th className="px-6 py-4">Carat/Quality</th>
                                <th className="px-6 py-4">Type</th>
                                <th className="px-6 py-4 text-center">Pcs</th>
                                <th className="px-6 py-4 text-center">Net Wt (ct)</th>
                                <th className="px-6 py-4">Related Barcodes</th>
                                <th className="px-6 py-4 text-right">Metal Val</th>
                                <th className="px-6 py-4 text-right">Making</th>
                                <th className="px-6 py-4 text-right">Stone Chg</th>
                                <th className="px-6 py-4 text-right text-slate-400">Tax</th>
                                <th className="px-6 py-4 text-right font-black text-slate-700 bg-slate-100/30">Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {data.length > 0 ? data.map((item, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="px-6 py-4 font-black" style={{ color: theme.primaryColor }}>{item.name}</td>
                                    <td className="px-6 py-4">
                                        <span className="px-2 py-1 rounded bg-slate-100 text-[10px] font-black uppercase text-slate-500 tracking-wider">
                                            {item.type}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-center font-bold text-slate-500">{item.pieces}</td>
                                    <td className="px-6 py-4 text-center font-black" style={{ color: theme.primaryColor }}>{item.weight.toFixed(3)}</td>
                                    <td className="px-6 py-4">
                                        <div className="text-[10px] font-medium text-slate-400 truncate max-w-[150px]" title={item.barcodes}>
                                            {item.barcodes}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold" style={{ color: theme.secondaryColor }}>{item.metalValue.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right font-bold" style={{ color: theme.primaryColor }}>{item.makingCharge.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right font-bold" style={{ color: theme.secondaryColor }}>{item.stoneAmount.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right font-bold text-slate-400">{item.taxAmount.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right font-black bg-slate-50/10" style={{ color: theme.primaryColor }}>
                                        {item.itemTotal.toLocaleString()}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="10" className="px-6 py-20 text-center text-slate-400 font-bold uppercase tracking-widest">
                                        No diamond sales data found for the selected filter
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {data.length > 0 && (
                            <tfoot className="bg-slate-900 text-white font-black" style={{ backgroundColor: theme.primaryColor }}>
                                <tr>
                                    <td colSpan="2" className="px-6 py-4 uppercase tracking-widest text-xs">Total Distribution</td>
                                    <td className="px-6 py-4 text-center">{totals.pieces}</td>
                                    <td className="px-6 py-4 text-center text-emerald-400">{totals.weight.toFixed(3)}</td>
                                    <td className="px-6 py-4"></td>
                                    <td className="px-6 py-4 text-right text-blue-300">{totals.metalValue.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right text-amber-300">{totals.makingCharge.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right text-purple-300">{totals.stoneAmount.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right text-slate-400">{totals.taxAmount.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right text-white text-lg">
                                        {totals.itemTotal.toLocaleString()}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
}
