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
    const [categoryId, setCategoryId] = useState('all');
    const [productId, setProductId] = useState('all');
    const [branches, setBranches] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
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
        fetchCategories();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error("Failed to load branches");
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await api.get('/categories');
            setCategories(res.data);
        } catch (err) {
            console.error("Failed to load categories");
        }
    };

    const fetchProducts = async (catId) => {
        try {
            const res = await api.get(`/products?categoryId=${catId === 'all' ? '' : catId}`);
            setProducts(res.data);
        } catch (err) {
            console.error("Failed to load products");
        }
    };

    useEffect(() => {
        fetchReport();
    }, [branchId, date, categoryId, productId]);

    const handleCategoryChange = (val) => {
        setCategoryId(val);
        setProductId('all');
        if (val !== 'all') {
            fetchProducts(val);
        } else {
            setProducts([]);
        }
    };

    const fetchReport = async () => {
        setLoading(true);
        try {
            let url = `/reports/stock-balance?branchId=${branchId}&date=${date}`;
            if (categoryId !== 'all') url += `&categoryId=${categoryId}`;
            if (productId !== 'all') url += `&productId=${productId}`;
            const res = await api.get(url);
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
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category</label>
                    <select
                        className="h-10 px-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary min-w-[150px]"
                        value={categoryId}
                        onChange={e => handleCategoryChange(e.target.value)}
                    >
                        <option value="all">All Categories</option>
                        {categories.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Product</label>
                    <select
                        className="h-10 px-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary min-w-[150px]"
                        value={productId}
                        onChange={e => setProductId(e.target.value)}
                        disabled={categoryId === 'all'}
                    >
                        <option value="all">All Products</option>
                        {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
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
                <button 
                    onClick={() => {
                        setCategoryId('all');
                        setProductId('all');
                        setProducts([]);
                        setDate(new Date().toISOString().split('T')[0]);
                    }}
                    className="h-10 px-4 bg-slate-100 text-slate-500 rounded-lg font-bold text-xs hover:bg-slate-200 transition-colors uppercase tracking-widest"
                >
                    Reset
                </button>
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
                            <div className="px-6 py-5 bg-white border-b border-slate-100 flex justify-between items-center">
                                <div className="flex items-center gap-3">
                                    <div className="w-2 h-6 rounded-full" style={{ backgroundColor: 'rgb(97, 22, 61)' }}></div>
                                    <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">{cat.categoryName}</h2>
                                </div>
                                <span className="text-[10px] font-black text-slate-400 bg-slate-50 px-3 py-1 rounded-full border border-slate-100 uppercase tracking-widest">Category Summary</span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100 font-bold tracking-wider sticky top-0 z-10 shadow-sm">
                                        <tr>
                                            <th className="px-6 py-4 w-[25%] bg-slate-50">Product</th>
                                            <th className="px-6 py-4 text-right text-blue-600 bg-slate-50">Total Qty</th>
                                            <th className="px-6 py-4 text-right bg-slate-50">Tag Wt</th>
                                            <th className="px-6 py-4 text-right bg-slate-50">Gross Wt</th>
                                            <th className="px-6 py-4 text-right bg-slate-50">Stone Wt</th>
                                            <th className="px-6 py-4 text-right bg-slate-50">Plt Wt</th>
                                            <th className="px-6 py-4 text-right text-purple-600 bg-slate-50">Total Wt</th>
                                            <th className="px-6 py-4 text-right bg-slate-50">Net Wt</th>
                                            <th className="px-6 py-4 text-right font-black text-slate-700 bg-slate-50">Pure Wt</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {cat.products.map((p, idx) => (
                                            p.isLooseStock ? (
                                                // ── Loose / Untagged Stock Row ─────────────────
                                                <tr key={`${p.id}-loose-${idx}`} className="bg-amber-50/60 border-l-4 border-amber-400 hover:bg-amber-50 transition-colors">
                                                    <td className="px-6 py-3 font-bold text-amber-700">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-base">🔓</span>
                                                            <div>
                                                                <span className="text-sm font-black">{p.name}</span>
                                                                <div className="text-[10px] font-medium text-amber-500 mt-0.5 uppercase tracking-wider">Untagged Loose Stock</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-3 text-right font-bold text-amber-500">—</td>
                                                    <td className="px-6 py-3 text-right font-medium text-amber-600">—</td>
                                                    <td className="px-6 py-3 text-right font-medium text-amber-600">{p.totalGw.toFixed(3)}</td>
                                                    <td className="px-6 py-3 text-right font-medium text-amber-600">{p.totalSw.toFixed(3)}</td>
                                                    <td className="px-6 py-3 text-right font-medium text-amber-400">—</td>
                                                    <td className="px-6 py-3 text-right font-bold text-amber-700">{p.totalGw.toFixed(3)}</td>
                                                    <td className="px-6 py-3 text-right font-bold text-amber-700">{p.totalNw.toFixed(3)}</td>
                                                    <td className="px-6 py-3 text-right font-black text-amber-800 bg-amber-100/60">{p.totalPw.toFixed(3)}</td>
                                                </tr>
                                            ) : (
                                                // ── Normal Barcoded / Non-Barcoded Row ────────
                                                <tr key={`${p.id}-${idx}`} className="hover:bg-blue-50/30 even:bg-slate-50/50 transition-colors group">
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
                                            )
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

                    <div className="mt-12 mb-12">
                                        <div className="flex items-center gap-3 mb-6">
                                            <div className="h-8 w-1.5 rounded-full bg-primary" style={{ backgroundColor: 'rgb(97, 22, 61)' }}></div>
                                            <h2 className="text-xl font-black text-slate-800 tracking-tight uppercase">Grand Total Inventory</h2>
                                        </div>
                                        
                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all">
                                                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-2">Total Pieces</span>
                                                <span className="text-2xl font-black text-slate-800">{grandTotal.qty.toFixed(3)}</span>
                                            </div>

                                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all">
                                                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-2">Gross Weight</span>
                                                <span className="text-2xl font-black text-slate-700">{grandTotal.gw.toFixed(3)}g</span>
                                            </div>

                                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all">
                                                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-2">Stone Weight</span>
                                                <span className="text-2xl font-black text-slate-700">{grandTotal.sw.toFixed(3)}g</span>
                                            </div>

                                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all">
                                                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-2">Platinum Weight</span>
                                                <span className="text-2xl font-black text-slate-600">{(grandTotal.plt || 0).toFixed(3)}g</span>
                                            </div>

                                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all border-b-4" style={{ borderBottomColor: 'rgb(97, 22, 61)' }}>
                                                <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-2">Net Weight</span>
                                                <span className="text-2xl font-black" style={{ color: 'rgb(97, 22, 61)' }}>{grandTotal.nw.toFixed(3)}g</span>
                                            </div>

                                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all border-b-4 border-amber-500">
                                                <span className="block text-[11px] font-black uppercase tracking-widest text-amber-600 mb-2">Pure Weight</span>
                                                <div className="flex items-baseline gap-1">
                                                    <span className="text-3xl font-black text-slate-900">{grandTotal.pw.toFixed(3)}</span>
                                                    <span className="text-sm font-bold text-amber-500">g</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                </div>
            )}
        </div>
    );
}
