import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
    FiBox, FiPrinter, FiDownload, FiCalendar, FiSearch, FiRefreshCw
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { useTheme } from '@/context/ThemeContext';

export default function StockValueReport() {
    const { theme } = useTheme();
    const [summary, setSummary] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [user, setUser] = useState(null);
    const componentRef = useRef();

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setSelectedBranch(u.branchId?.toString() || '');
            }
        }
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            const [catRes, branchRes] = await Promise.all([
                api.get('/categories'),
                api.get('/branches')
            ]);
            setCategories(catRes.data);
            setBranches(branchRes.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load initial data");
        }
    };

    const fetchReport = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/reports/stock-value', {
                params: {
                    branchId: selectedBranch,
                    categoryId: selectedCategory,
                    startDate,
                    endDate
                }
            });
            setSummary(data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to fetch stock value data");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = useReactToPrint({ contentRef: componentRef });

    const filteredSummary = summary.filter(item =>
        item.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.barcode && item.barcode.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0);
    };

    const formatWeight = (weight) => {
        return (parseFloat(weight) || 0).toFixed(3);
    };

    const handleExport = () => {
        const csvContent = [
            ['Product Name', 'Category', 'Barcode', 'HSN', 'Op Qty', 'Op Wt', 'Op Value', 'In Qty', 'In Wt', 'In Value', 'Out Qty', 'Out Wt', 'Out Value', 'Cl Qty', 'Cl Wt', 'Cl Taxable Val', 'GST %', 'Tax Amt', 'Cl Total Val'],
            ...filteredSummary.map(s => {
                const taxAmt = (s.closingValue || 0) * (s.taxRate || 0) / 100;
                const totalVal = (s.closingValue || 0) + taxAmt;
                return [
                    s.productName,
                    s.category,
                    s.barcode || 'N/A',
                    s.hsnCode || 'N/A',
                    s.openingQty,
                    s.openingWeight,
                    s.openingValue,
                    s.inQty,
                    s.inWeight,
                    s.inValue,
                    s.outQty,
                    s.outWeight,
                    s.outValue,
                    s.closingQty,
                    s.closingWeight,
                    s.closingValue,
                    s.taxRate,
                    taxAmt,
                    totalVal
                ];
            })
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stock-value-${startDate}-${endDate}.csv`;
        a.click();
    };

    return (
        <div className="p-6 max-w-[1800px] mx-auto">
            <Head>
                <title>Stock Value Report | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Date Wise Closing Stock Value</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredSummary.length} products analyzed</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handlePrint}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all"
                    >
                        <FiPrinter size={16} /> Print Report
                    </button>
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                    <button
                        onClick={fetchReport}
                        disabled={loading}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm disabled:opacity-50"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiRefreshCw size={16} className={loading ? 'animate-spin' : ''} /> {loading ? "Loading..." : "Generate"}
                    </button>
                </div>
            </div>

            {/* Filters & Search */}
            <div className="flex flex-col gap-4 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><FiCalendar /> From Date</label>
                        <input
                            type="date"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><FiCalendar /> To Date</label>
                        <input
                            type="date"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                        />
                    </div>
                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">Branch</label>
                            <select
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                                value={selectedBranch}
                                onChange={e => setSelectedBranch(e.target.value)}
                                disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                            >
                                {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <option value="all">All Branches</option>}
                                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                        </div>
                    )}
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">Category</label>
                        <select
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={selectedCategory}
                            onChange={e => setSelectedCategory(e.target.value)}
                        >
                            <option value="all">All Categories</option>
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                </div>

                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search products..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-slate-400 font-medium">Calculating stock values...</div>
            ) : (
                <div className="card shadow-md border border-slate-200 overflow-hidden" ref={componentRef}>
                    <div className="p-8 hidden print:block border-b-2 border-slate-200">
                        <h2 className="text-2xl font-bold text-slate-800">Date Wise Closing Stock Value</h2>
                        <p className="text-slate-500 font-medium">Period: {startDate} to {endDate}</p>
                        <p className="text-sm mt-1 font-semibold">
                            Branch: {selectedBranch === 'all' ? 'All Branches' : branches.find(b => b.id.toString() === selectedBranch)?.name || 'N/A'}
                        </p>
                    </div>

                    <div className="table-container">
                        <table className="table-modern w-full">
                            <thead>
                                <tr className="text-xs uppercase">
                                    <th className="py-2 pl-4" style={{ width: '3%' }}>#</th>
                                    <th style={{ width: '15%' }}>Product Details</th>
                                    <th style={{ width: '5%' }}>HSN</th>

                                    <th className="text-center border-l bg-slate-50" colSpan="3">Opening</th>
                                    <th className="text-center border-l bg-emerald-50" colSpan="3">In</th>
                                    <th className="text-center border-l bg-red-50" colSpan="3">Out</th>
                                    <th className="text-center border-l bg-blue-50" colSpan="6">Closing</th>
                                </tr>
                                <tr className="text-[10px] border-b">
                                    <th></th>
                                    <th></th>
                                    <th></th>

                                    <th className="text-right pr-2 bg-slate-50 border-l">Qty</th>
                                    <th className="text-right pr-2 bg-slate-50">Wt</th>
                                    <th className="text-right pr-2 bg-slate-50">Value</th>

                                    <th className="text-right pr-2 bg-emerald-50 border-l">Qty</th>
                                    <th className="text-right pr-2 bg-emerald-50">Wt</th>
                                    <th className="text-right pr-2 bg-emerald-50">Value</th>

                                    <th className="text-right pr-2 bg-red-50 border-l">Qty</th>
                                    <th className="text-right pr-2 bg-red-50">Wt</th>
                                    <th className="text-right pr-2 bg-red-50">Value</th>

                                    <th className="text-right pr-2 bg-blue-50 border-l">Qty</th>
                                    <th className="text-right pr-2 bg-blue-50">Wt</th>
                                    <th className="text-right pr-2 bg-blue-50">Taxable</th>
                                    <th className="text-right pr-2 bg-blue-50">GST%</th>
                                    <th className="text-right pr-2 bg-blue-50">Tax Amt</th>
                                    <th className="text-right pr-2 bg-blue-50">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSummary.length === 0 ? (
                                    <tr>
                                        <td colSpan="18" className="text-center py-12 text-slate-400 italic">
                                            No data found for the selected period
                                        </td>
                                    </tr>
                                ) : (
                                    filteredSummary.map((item, index) => {
                                        const taxAmt = (item.closingValue || 0) * (item.taxRate || 0) / 100;
                                        const totalVal = (item.closingValue || 0) + taxAmt;
                                        return (
                                            <tr key={index} className="text-xs hover:bg-slate-50">
                                                <td className="pl-4 py-2 text-slate-500">{index + 1}</td>
                                                <td className="py-2">
                                                    <div className="font-semibold text-slate-800">{item.productName}</div>
                                                    <div className="text-[10px] text-slate-400 font-medium">{item.category} {item.barcode && `| ${item.barcode}`}</div>
                                                </td>
                                                <td className="py-2 text-slate-500 font-mono text-[10px]">{item.hsnCode || '-'}</td>

                                                {/* Opening */}
                                                <td className="text-right pr-2 border-l font-mono text-slate-600 bg-slate-50/50">{item.openingQty}</td>
                                                <td className="text-right pr-2 font-mono text-slate-600 bg-slate-50/50">{formatWeight(item.openingWeight)}</td>
                                                <td className="text-right pr-2 font-mono text-slate-600 bg-slate-50/50">{formatCurrency(item.openingValue)}</td>

                                                {/* In */}
                                                <td className="text-right pr-2 border-l font-mono text-emerald-600 bg-emerald-50/30">{item.inQty || '-'}</td>
                                                <td className="text-right pr-2 font-mono text-emerald-600 bg-emerald-50/30">{item.inWeight ? formatWeight(item.inWeight) : '-'}</td>
                                                <td className="text-right pr-2 font-mono text-emerald-600 bg-emerald-50/30">{item.inValue ? formatCurrency(item.inValue) : '-'}</td>

                                                {/* Out */}
                                                <td className="text-right pr-2 border-l font-mono text-red-600 bg-red-50/30">{item.outQty || '-'}</td>
                                                <td className="text-right pr-2 font-mono text-red-600 bg-red-50/30">{item.outWeight ? formatWeight(item.outWeight) : '-'}</td>
                                                <td className="text-right pr-2 font-mono text-red-600 bg-red-50/30">{item.outValue ? formatCurrency(item.outValue) : '-'}</td>

                                                {/* Closing */}
                                                <td className="text-right pr-2 border-l font-bold text-slate-800 bg-blue-50/30">{item.closingQty}</td>
                                                <td className="text-right pr-2 font-bold text-slate-800 bg-blue-50/30">{formatWeight(item.closingWeight)}</td>
                                                <td className="text-right pr-2 font-bold text-slate-800 bg-blue-50/30">{formatCurrency(item.closingValue)}</td>
                                                <td className="text-right pr-2 font-mono text-slate-500 bg-blue-50/30">{item.taxRate || 0}%</td>
                                                <td className="text-right pr-2 font-mono text-slate-600 bg-blue-50/30">{formatCurrency(taxAmt)}</td>
                                                <td className="text-right pr-2 font-black text-slate-900 bg-blue-50/30">{formatCurrency(totalVal)}</td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary Footer */}
                    <div className="bg-slate-50 border-t border-slate-300 px-6 py-4 flex flex-col gap-4">
                        <div className="text-sm text-slate-600">
                            Summary for <span className="font-semibold">{filteredSummary.length}</span> items
                        </div>
                        <div className="grid grid-cols-4 gap-4 text-[13px] border-t border-slate-200 pt-3">
                            {/* Opening Sum */}
                            <div className="flex flex-col items-end border-r border-slate-200 pr-4">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right w-full">Total Opening</span>
                                <div className="flex justify-between w-full mt-1">
                                    <span className="text-slate-500 text-[10px]">Wt:</span>
                                    <span className="font-bold text-slate-700">{formatWeight(filteredSummary.reduce((sum, i) => sum + (i.openingWeight || 0), 0))} g</span>
                                </div>
                                <div className="flex justify-between w-full">
                                    <span className="text-slate-500 text-[10px]">Val:</span>
                                    <span className="font-bold text-slate-700">{formatCurrency(filteredSummary.reduce((sum, i) => sum + (i.openingValue || 0), 0))}</span>
                                </div>
                            </div>

                            {/* In Sum */}
                            <div className="flex flex-col items-end border-r border-slate-200 pr-4">
                                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest text-right w-full">Total In</span>
                                <div className="flex justify-between w-full mt-1">
                                    <span className="text-emerald-500 text-[10px]">Wt:</span>
                                    <span className="font-bold text-emerald-700">{formatWeight(filteredSummary.reduce((sum, i) => sum + (i.inWeight || 0), 0))} g</span>
                                </div>
                                <div className="flex justify-between w-full">
                                    <span className="text-emerald-500 text-[10px]">Val:</span>
                                    <span className="font-bold text-emerald-700">{formatCurrency(filteredSummary.reduce((sum, i) => sum + (i.inValue || 0), 0))}</span>
                                </div>
                            </div>

                            {/* Out Sum */}
                            <div className="flex flex-col items-end border-r border-slate-200 pr-4">
                                <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest text-right w-full">Total Out</span>
                                <div className="flex justify-between w-full mt-1">
                                    <span className="text-red-400 text-[10px]">Wt:</span>
                                    <span className="font-bold text-red-600">{formatWeight(filteredSummary.reduce((sum, i) => sum + (i.outWeight || 0), 0))} g</span>
                                </div>
                                <div className="flex justify-between w-full">
                                    <span className="text-red-400 text-[10px]">Val:</span>
                                    <span className="font-bold text-red-600">{formatCurrency(filteredSummary.reduce((sum, i) => sum + (i.outValue || 0), 0))}</span>
                                </div>
                            </div>

                            {/* Closing Sum */}
                            <div className="flex flex-col items-end">
                                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest text-right w-full">Total Closing</span>
                                <div className="flex justify-between w-full mt-1">
                                    <span className="text-blue-500 text-[10px]">Wt:</span>
                                    <span className="font-bold text-slate-800">{formatWeight(filteredSummary.reduce((sum, i) => sum + (i.closingWeight || 0), 0))} g</span>
                                </div>
                                <div className="flex justify-between w-full">
                                    <span className="text-blue-500 text-[10px]">Taxable:</span>
                                    <span className="font-bold text-slate-800">{formatCurrency(filteredSummary.reduce((sum, i) => sum + (i.closingValue || 0), 0))}</span>
                                </div>
                                <div className="flex justify-between w-full text-slate-500 text-[10px] mt-1 pt-1 border-t border-dashed border-slate-300">
                                    <span>Total Tax:</span>
                                    <span>{formatCurrency(filteredSummary.reduce((sum, i) => sum + ((i.closingValue || 0) * (i.taxRate || 0) / 100), 0))}</span>
                                </div>
                                <div className="flex justify-between w-full mt-1 pt-1 border-t border-slate-300">
                                    <span className="text-blue-500 text-[10px] font-bold">Total Val:</span>
                                    <span className="font-black text-base" style={{ color: theme.primaryColor }}>
                                        {formatCurrency(filteredSummary.reduce((sum, i) => {
                                            const tax = (i.closingValue || 0) * (i.taxRate || 0) / 100;
                                            return sum + (i.closingValue || 0) + tax;
                                        }, 0))}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
