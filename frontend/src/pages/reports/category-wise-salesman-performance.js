import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
    FiPrinter, FiDownload, FiCalendar, FiSearch, FiRefreshCw, FiFilter
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { useTheme } from '@/context/ThemeContext';
import MultiSearchableSelect from '@/components/MultiSearchableSelect';

const categoryColors = [
    { bg: 'bg-gradient-to-r from-[#b68a35] to-[#d6af53]', text: 'text-white' }, // Gold-ish
    { bg: 'bg-gradient-to-r from-[#a33232] to-[#c74c4c]', text: 'text-white' }, // Red-ish for Diamond
    { bg: 'bg-gradient-to-r from-[#8ab837] to-[#a2d442]', text: 'text-white' }, // Green-ish for Uncut
    { bg: 'bg-gradient-to-r from-[#6b477c] to-[#8d62a3]', text: 'text-white' }, // Purple-ish for Precious
    { bg: 'bg-gradient-to-r from-[#409c9e] to-[#51c0c2]', text: 'text-white' }, // Teal-ish for Silver
    { bg: 'bg-gradient-to-r from-[#4a5568] to-[#606e87]', text: 'text-white' }, // Slate
    { bg: 'bg-gradient-to-r from-[#d69e2e] to-[#f5b63b]', text: 'text-white' }, // Yellow
    { bg: 'bg-gradient-to-r from-[#dd6b20] to-[#f68233]', text: 'text-white' }, // Orange
];

export default function CategoryWiseSalesmanPerformance() {
    const { theme } = useTheme();
    const [reportData, setReportData] = useState([]);
    const [categories, setCategories] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState([]);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [empCodeFilter, setEmpCodeFilter] = useState('');
    const [loading, setLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [masterCategories, setMasterCategories] = useState([]);
    const componentRef = useRef();

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setSelectedBranch([u.branchId?.toString()]);
            }
        }
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            const [branchRes, catRes] = await Promise.all([
                api.get('/branches'),
                api.get('/categories')
            ]);
            setBranches(branchRes.data);
            // We don't set categories here because the report fetch will return the categories it found
            // But we need a full list of categories for the multi-select filter
            // Let's create a separate state for master categories
            setMasterCategories(catRes.data);
            fetchReport(); 
        } catch (err) {
            console.error(err);
            toast.error("Failed to load initial data");
        }
    };

    const fetchReport = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/reports/salesman-category-performance', {
                params: {
                    branchId: selectedBranch.join(','),
                    categoryId: selectedCategories.join(','),
                    startDate,
                    endDate,
                    empCode: empCodeFilter
                }
            });
            setCategories(data.categories || []);
            setReportData(data.data || []);
        } catch (err) {
            console.error(err);
            toast.error("Failed to fetch performance data");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = useReactToPrint({ contentRef: componentRef });

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount || 0);
    };

    const formatWeight = (weight) => {
        return (parseFloat(weight) || 0).toFixed(3);
    };

    // Determine if category usually shows Wt or INR based on its name for display headers.
    // If Diamond/Precious, we usually show Amount. If Gold/Silver, Weight.
    const isAmountCategory = (catName) => {
        const n = catName.toLowerCase();
        return n.includes('diamond') || n.includes('precious');
    };

    const getSystemColor = (index) => {
        return categoryColors[index % categoryColors.length];
    };

    const handleExport = () => {
        if (categories.length === 0) return;

        let csvContent = "Date From," + startDate + ",Date to," + endDate + "\n";

        // Header Row 1
        const header1 = ['Sales Man Details', ''];
        categories.forEach(c => {
            header1.push(c.name, '', '', '');
        });
        csvContent += header1.join(',') + "\n";

        // Header Row 2
        const header2 = ['Sales Man Name', 'Emp Code'];
        categories.forEach(c => {
            const unit = isAmountCategory(c.name) ? '(INR)' : '(Wt)';
            header2.push(`Sales ${unit}`, `Return ${unit}`, `Net Sale ${unit}`, 'Bills');
        });
        csvContent += header2.join(',') + "\n";

        // Data Rows
        reportData.forEach(row => {
            const r = [row.salesmanName, row.empCode || 'N/A'];
            categories.forEach(c => {
                const catData = row.categories[c.id];
                if (!catData) {
                    r.push('0.00', '0.00', '0.00', '0');
                    return;
                }
                const isAmt = isAmountCategory(c.name);
                if (isAmt) {
                    r.push(formatCurrency(catData.salesAmt).replace(/,/g, ''));
                    r.push(formatCurrency(catData.returnAmt).replace(/,/g, ''));
                    r.push(formatCurrency(catData.netSaleAmt).replace(/,/g, ''));
                } else {
                    r.push(formatWeight(catData.salesWt));
                    r.push(formatWeight(catData.returnWt));
                    r.push(formatWeight(catData.netSaleWt));
                }
                r.push(catData.bills);
            });
            csvContent += r.join(',') + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Category_Wise_Salesman_Performance_${startDate}_to_${endDate}.csv`;
        a.click();
    };

    return (
        <div className="p-4 md:p-6 w-full max-w-[100vw] overflow-x-hidden">
            <Head>
                <title>Category Wise Salesman Performance | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Category Wise Sales Man Performance</h1>
                    <p className="text-slate-500 text-sm mt-1">Analyze sales performance by employee and category</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={handlePrint}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all"
                    >
                        <FiPrinter size={16} /> Print
                    </button>
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-end gap-4 mb-6 bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
                <div className="flex flex-col gap-1 w-[140px]">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Date From</label>
                    <input
                        type="date"
                        className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-primary"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-1 w-[140px]">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Date To</label>
                    <input
                        type="date"
                        className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-primary"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-1 w-[200px]">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Enter Employee Code / Name</label>
                    <input
                        type="text"
                        placeholder="E.g. S0027"
                        className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:border-primary"
                        value={empCodeFilter}
                        onChange={e => setEmpCodeFilter(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && fetchReport()}
                    />
                </div>
                {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                    <div className="flex flex-col gap-1 w-[200px]">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                            <FiFilter size={10} /> Branch
                        </label>
                        <MultiSearchableSelect
                            options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                            value={selectedBranch}
                            onChange={setSelectedBranch}
                            placeholder="All Branches"
                            className="text-xs font-bold"
                        />
                    </div>
                )}
                <div className="flex flex-col gap-1 w-[200px]">
                    <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                        <FiFilter size={10} /> Category
                    </label>
                    <MultiSearchableSelect
                        options={masterCategories.map(c => ({ value: c.id.toString(), label: c.name }))}
                        value={selectedCategories}
                        onChange={setSelectedCategories}
                        placeholder="All Categories"
                        className="text-xs font-bold"
                    />
                </div>
                <button
                    onClick={fetchReport}
                    disabled={loading}
                    className="bg-primary text-white px-6 py-2 rounded font-bold text-sm hover:bg-primary-dark transition-all shadow disabled:opacity-50 h-[38px] flex items-center justify-center"
                >
                    {loading ? <FiRefreshCw className="animate-spin" size={16} /> : 'Search'}
                </button>
            </div>

            {/* Table Area */}
            <div className="bg-white border text-sm border-slate-300 w-full overflow-x-auto print:border-none print:shadow-none" ref={componentRef}>
                <div className="hidden print:block p-4 mb-4 border-b border-slate-200">
                    <h2 className="text-xl font-bold text-center">Category Wise Sales Man Performance Report</h2>
                    <p className="text-center text-sm mt-1">Period: {startDate} to {endDate}</p>
                </div>
                <table className="w-full text-left whitespace-nowrap min-w-max">
                    <thead>
                        <tr>
                            <th colSpan="2" className="bg-primary text-white border-r border-white/20 px-2 py-1 text-center font-semibold text-[13px]">
                                Sales Man Details
                            </th>
                            {categories.map((cat, index) => {
                                const color = getSystemColor(index);
                                return (
                                    <th
                                        key={cat.id}
                                        colSpan="4"
                                        className={`${color.bg} ${color.text} border-r border-black/20 px-2 py-1 text-center font-semibold text-[13px]`}
                                    >
                                        {cat.name} {cat.name.toLowerCase().includes('ornaments') ? '' : 'Ornaments'}
                                    </th>
                                );
                            })}
                            <th className="bg-primary text-white px-4 py-1 text-center font-bold text-[13px] sticky right-0 z-20 shadow-[-2px_0_10px_rgba(0,0,0,0.2)]">Summary</th>
                        </tr>
                        <tr className="bg-primary-dark text-white text-[11px] uppercase tracking-wider">
                            <th className="px-2 py-1.5 border-r border-white/20 font-medium sticky left-0 bg-primary-dark z-10">Sales Man Name</th>
                            <th className="px-2 py-1.5 border-r border-white/20 font-medium">Emp Code</th>
                            {categories.map((cat) => {
                                const unit = isAmountCategory(cat.name) ? '(INR)' : '(Wt)';
                                return (
                                    <React.Fragment key={`sub-${cat.id}`}>
                                        <th className="px-2 py-1.5 text-right font-medium">{`Sales ${unit}`}</th>
                                        <th className="px-2 py-1.5 text-right font-medium">{`Return ${unit}`}</th>
                                        <th className="px-2 py-1.5 text-right font-medium">{`Net Sale ${unit}`}</th>
                                        <th className="px-2 py-1.5 text-center border-r border-white/20 font-medium">Bills</th>
                                    </React.Fragment>
                                );
                            })}
                            <th className="px-4 py-1.5 text-right font-black uppercase text-[10px] tracking-widest bg-primary sticky right-0 z-20 shadow-[-2px_0_5px_rgba(0,0,0,0.1)]">Grand Total (INR)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={2 + (categories.length * 4)} className="text-center py-12 text-slate-400 italic">
                                    Loading data...
                                </td>
                            </tr>
                        ) : reportData.length === 0 ? (
                            <tr>
                                <td colSpan={2 + (categories.length * 4)} className="text-center py-8 text-slate-400 italic">
                                    No records found.
                                </td>
                            </tr>
                        ) : (
                                        reportData.map((row, idx) => {
                                        const salesmanTotalAmt = Object.values(row.categories).reduce((sum, c) => sum + (c.netSaleAmt || 0), 0);
                                        const salesmanTotalWt = Object.values(row.categories).reduce((sum, c) => sum + (c.netSaleWt || 0), 0);

                                        return (
                                            <tr key={row.salesmanId} className={`border-b border-slate-200 text-[12px] ${idx % 2 === 0 ? 'bg-[#f8f9fa]' : 'bg-white'} hover:bg-slate-100 transition-colors`}>
                                                <td className={`px-3 py-2.5 font-black text-slate-800 border-r border-slate-200 sticky left-0 z-10 ${idx % 2 === 0 ? 'bg-[#f8f9fa]' : 'bg-white'} shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]`}>
                                                    {row.salesmanName}
                                                </td>
                                                <td className="px-3 py-2.5 text-slate-600 border-r border-slate-200 font-bold uppercase tracking-tighter">
                                                    {row.empCode || '-'}
                                                </td>
                                                {categories.map((cat) => {
                                                    const catData = row.categories[cat.id];
                                                    if (!catData) {
                                                        return (
                                                            <React.Fragment key={`data-empty-${cat.id}`}>
                                                                <td className="px-3 py-2.5 text-right"></td>
                                                                <td className="px-3 py-2.5 text-right"></td>
                                                                <td className="px-3 py-2.5 text-right"></td>
                                                                <td className="px-3 py-2.5 text-center border-r border-slate-200"></td>
                                                            </React.Fragment>
                                                        )
                                                    }
                                                    const isAmt = isAmountCategory(cat.name);
                                                    const salesVal = isAmt 
                                                        ? (catData.salesAmt > 0 ? formatCurrency(catData.salesAmt) : '') 
                                                        : (catData.salesWt > 0 ? formatWeight(catData.salesWt) : '');
                                                    const returnVal = isAmt 
                                                        ? (catData.returnAmt > 0 ? formatCurrency(catData.returnAmt) : '') 
                                                        : (catData.returnWt > 0 ? formatWeight(catData.returnWt) : '');
                                                    const netVal = isAmt 
                                                        ? (catData.netSaleAmt > 0 ? formatCurrency(catData.netSaleAmt) : '') 
                                                        : (catData.netSaleWt > 0 ? formatWeight(catData.netSaleWt) : '');

                                                    return (
                                                        <React.Fragment key={`data-${cat.id}`}>
                                                            <td className="px-3 py-2.5 text-right text-slate-600 font-bold">
                                                                {salesVal}
                                                            </td>
                                                            <td className="px-3 py-2.5 text-right text-red-500 font-bold">
                                                                {returnVal}
                                                            </td>
                                                            <td className={`px-3 py-2.5 text-right font-black ${catData.netSaleWt > 0 || catData.netSaleAmt > 0 ? 'text-emerald-600' : 'text-slate-700'}`}>
                                                                {netVal}
                                                            </td>
                                                            <td className="px-3 py-2.5 text-center border-r border-slate-100 font-black text-slate-400">
                                                                {catData.bills > 0 ? catData.bills : ''}
                                                            </td>
                                                        </React.Fragment>
                                                    );
                                                })}
                                                <td className="px-4 py-2.5 text-right font-black text-primary bg-primary/5 border-l border-primary/10">
                                                    ₹{formatCurrency(salesmanTotalAmt)}
                                                </td>
                                            </tr>
                                        );
                                    })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
