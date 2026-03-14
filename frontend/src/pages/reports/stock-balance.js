import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '../../context/ThemeContext';
import api from '../../lib/api';
import { FiFilter, FiDownload, FiPrinter, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
// Layout is applied globally in _app.js

export default function StockBalanceReport() {
    const { theme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [branchId, setBranchId] = useState('all');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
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
    }, [branchId, date]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/reports/stock-balance?branchId=${branchId}&date=${date}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load stock balance report");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        const doc = new jsPDF();
        doc.setFontSize(18);
        doc.text("Stock Balance Report", 14, 20);
        doc.setFontSize(10);
        doc.text(`Date: ${date}`, 14, 28);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 140, 28);

        let yPos = 35;

        data.forEach(cat => {
            // Check page break
            if (yPos > 270) {
                doc.addPage();
                yPos = 20;
            }

            doc.setFontSize(12);
            doc.setTextColor(0, 0, 255);
            doc.text(cat.categoryName, 14, yPos);
            yPos += 5;

            const tableData = cat.products.map(p => [
                p.name,
                p.totalQty,
                p.totalGw.toFixed(3),
                p.totalSw.toFixed(3),
                (p.totalPlt || 0).toFixed(3),
                p.totalNw.toFixed(3),
                p.totalPw.toFixed(3)
            ]);

            // Add Subtotal Row
            tableData.push([
                { content: 'Sub Total', styles: { fontStyle: 'bold' } },
                { content: cat.totals.qty, styles: { fontStyle: 'bold' } },
                { content: cat.totals.gw.toFixed(3), styles: { fontStyle: 'bold' } },
                { content: cat.totals.sw.toFixed(3), styles: { fontStyle: 'bold' } },
                { content: (cat.totals.plt || 0).toFixed(3), styles: { fontStyle: 'bold' } },
                { content: cat.totals.nw.toFixed(3), styles: { fontStyle: 'bold' } },
                { content: cat.totals.pw.toFixed(3), styles: { fontStyle: 'bold' } },
            ]);

            autoTable(doc, {
                startY: yPos,
                head: [['Product', 'Qty', 'Gross Wt', 'Stone Wt', 'Plt Wt', 'Net Wt', 'Pure Wt']],
                body: tableData,
                theme: 'grid',
                headStyles: { fillColor: [41, 128, 185] },
                margin: { top: 10 },
            });

            yPos = doc.lastAutoTable.finalY + 10;
        });

        doc.save(`Stock_Balance_${date}.pdf`);
    };

    const grandTotal = data.reduce((acc, cat) => ({
        qty: acc.qty + cat.totals.qty,
        gw: acc.gw + cat.totals.gw,
        sw: acc.sw + cat.totals.sw,
        nw: acc.nw + cat.totals.nw,
        pw: acc.pw + cat.totals.pw,
        plt: acc.plt + (cat.totals.plt || 0)
    }), { qty: 0, gw: 0, sw: 0, nw: 0, pw: 0, plt: 0 });

    return (
        <div className="p-6 bg-slate-50 min-h-screen">
            <Head>
                <title>Stock Balance | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Stock Balance Report</h1>
                    <p className="text-sm text-slate-500 font-medium">Detailed breakdown of Barcoded & Non-Barcoded Inventory</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={fetchReport} className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors">
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-rose-500 text-white rounded-lg font-bold text-sm shadow-md hover:bg-rose-600 transition-all">
                        <FiPrinter /> Print PDF
                    </button>
                </div>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-wrap gap-4 items-end">
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Branch</label>
                    <select
                        className="h-10 px-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary min-w-[200px]"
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
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">As Of Date</label>
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="h-10 px-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                    />
                </div>
            </div>

            {loading ? (
                <div className="text-center py-20">
                    <div className="inline-block w-8 h-8 border-4 border-slate-200 border-t-primary rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-400 font-bold text-sm">Loading Report Data...</p>
                </div>
            ) : (
                <div className="space-y-8">
                    {data.map(cat => (
                        <div key={cat.categoryId} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center">
                                <h2 className="text-lg font-black text-blue-800 uppercase tracking-wide">{cat.categoryName}</h2>
                                <span className="text-xs font-bold text-slate-400 bg-white px-2 py-1 rounded border border-slate-100 uppercase tracking-wider">Category Summary</span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100 font-bold tracking-wider">
                                        <tr>
                                            <th className="px-6 py-3 w-[25%]">Product</th>
                                            <th className="px-6 py-3 text-right text-blue-600">Total Qty</th>
                                            <th className="px-6 py-3 text-right">Tag Wt</th>
                                            <th className="px-6 py-3 text-right">Gross Wt</th>
                                            <th className="px-6 py-3 text-right">Stone Wt</th>
                                            <th className="px-6 py-3 text-right">Plt Wt</th>
                                            <th className="px-6 py-3 text-right text-purple-600">Total Wt</th>
                                            <th className="px-6 py-3 text-right">Net Wt</th>
                                            <th className="px-6 py-3 text-right font-black text-slate-700">Pure Wt</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {cat.products.map(p => (
                                            <tr key={p.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-6 py-3 font-bold text-slate-700">
                                                    {p.name}
                                                    <div className="text-[10px] font-medium text-slate-500 mt-1 flex flex-col gap-0.5">
                                                        {p.barcodedQty > 0 && (
                                                            <span className="text-emerald-600 flex items-center gap-1">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                                Barcoded: {p.barcodedQty} pcs ({p.barcodedNw.toFixed(3)}g)
                                                            </span>
                                                        )}
                                                        {p.nonBarcodedQty > 0 && (
                                                            <span className="text-amber-600 flex items-center gap-1">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                                                Loose: {p.nonBarcodedQty.toFixed(3)} pcs ({p.nonBarcodedNw.toFixed(3)}g)
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3 text-right font-bold text-blue-600 bg-blue-50/10">{p.totalQty.toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-medium text-slate-500">{(p.totalTagWeight || 0).toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-medium text-slate-600">{p.totalGw.toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-medium text-slate-600">{p.totalSw.toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-medium text-slate-400">{(p.totalPlt || 0).toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-bold text-purple-600 bg-purple-50/10">{(p.totalGw + (p.totalTagWeight || 0)).toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-bold text-slate-800">{p.totalNw.toFixed(3)}</td>
                                                <td className="px-6 py-3 text-right font-black text-slate-900 bg-slate-50/30">{p.totalPw.toFixed(3)}</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-slate-50 font-black text-slate-800 border-t-2 border-slate-100">
                                            <td className="px-6 py-3 uppercase tracking-wider text-xs">Sub Total</td>
                                            <td className="px-6 py-3 text-right text-blue-700">{cat.totals.qty.toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right">{(cat.totals.tagWeight || 0).toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right">{cat.totals.gw.toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right">{cat.totals.sw.toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right text-slate-400">{(cat.totals.plt || 0).toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right text-purple-700">{(cat.totals.gw + (cat.totals.tagWeight || 0)).toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right">{cat.totals.nw.toFixed(3)}</td>
                                            <td className="px-6 py-3 text-right">{cat.totals.pw.toFixed(3)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}

                    <div className="bg-slate-900 text-white p-6 rounded-xl shadow-lg mt-8 mb-8">
                        <h2 className="text-sm font-black uppercase tracking-[0.2em] mb-4 text-slate-400">Grand Total Inventory</h2>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
                            <div>
                                <span className="block text-[10px] uppercase tracking-widest text-slate-500 mb-1">Total Pieces</span>
                                <span className="text-2xl font-black">{grandTotal.qty.toFixed(3)}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[10px] uppercase tracking-widest text-slate-500 mb-1">Gross Weight</span>
                                <span className="text-2xl font-black text-slate-300">{grandTotal.gw.toFixed(3)}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[10px] uppercase tracking-widest text-slate-500 mb-1">Stone Weight</span>
                                <span className="text-2xl font-black text-slate-300">{grandTotal.sw.toFixed(3)}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[10px] uppercase tracking-widest text-slate-500 mb-1">Platinum Weight</span>
                                <span className="text-2xl font-black text-slate-400">{(grandTotal.plt || 0).toFixed(3)}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[10px] uppercase tracking-widest text-slate-500 mb-1">Net Weight</span>
                                <span className="text-3xl font-black text-white">{grandTotal.nw.toFixed(3)}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[10px] uppercase tracking-widest text-amber-500 mb-1">Pure Weight</span>
                                <span className="text-3xl font-black text-amber-400">{grandTotal.pw.toFixed(3)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
