import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import api, { getServerUrl } from '@/lib/api';
import { 
  FiPackage, FiUsers, FiShoppingBag, FiTrendingUp, FiArrowUpRight, 
  FiArrowDownRight, FiCheckCircle, FiClock, FiAlertCircle, FiBriefcase,
  FiArrowRight, FiInfo, FiBarChart2, FiDollarSign, FiCalendar, FiChevronRight,
  FiFileText, FiSearch, FiLayout, FiMaximize2, FiMinimize2, FiSettings, FiGrid, FiActivity, FiBox, FiPieChart, FiPrinter
} from 'react-icons/fi';
import { hasAccess as checkPermission } from '@/utils/permissionUtils';
import { HiOutlineReceiptRefund } from 'react-icons/hi';
import { TbBusinessplan } from 'react-icons/tb';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import DynamicInvoice from '@/components/DynamicInvoice';
import { useTheme } from '../context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function Dashboard() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [printSale, setPrintSale] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [invoiceSettings, setInvoiceSettings] = useState(null);
  const componentRef = useRef();
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [data, setData] = useState(null);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) return; // Prevent unauthorized requests before redirection

    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      const parsed = JSON.parse(storedUser);
      setUserData(parsed);
      if (parsed.branchType !== 'HEAD_OFFICE' && parsed.role !== 'admin') {
        setSelectedBranch(parsed.branchId?.toString() || 'all');
      }
    }
    fetchDashboardData();
    fetchCompanyData();
    fetchBranches();

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchDashboardData();
      }
    }, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchDashboardData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedBranch]);

  const fetchBranches = async () => {
    try {
      const res = await api.getWithCache('/branches');
      setBranches(res.data);
    } catch (err) {
      console.error('Failed to fetch branches:', err.message || err);
    }
  };

  const fetchCompanyData = async () => {
    try {
      const storedUser = localStorage.getItem('user');
      let bId = null;
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          if (parsed && !isNaN(parseInt(parsed.branchId))) {
            bId = parseInt(parsed.branchId);
          }
        } catch (e) {
          console.error("Error parsing stored user", e);
        }
      }

      const [compRes, branchRes] = await Promise.all([
        api.get('/company'),
        bId ? api.get(`/branches/${bId}`) : null
      ]);

      if (compRes.data) {
        setCompanyProfile(compRes.data);
      }

      if (branchRes?.data?.invoiceSettings) {
        setInvoiceSettings(branchRes.data.invoiceSettings);
      } else if (compRes.data?.invoiceSettings) {
        setInvoiceSettings(compRes.data.invoiceSettings);
      }
    } catch (err) {
      console.error('Failed to fetch company profile:', err.message || err);
    }
  };

  const fetchDashboardData = async () => {
    try {
      const res = await api.get('/dashboard/stats', {
        params: { branchId: selectedBranch === 'all' ? undefined : selectedBranch }
      });
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch dashboard stats:', err.message || err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
  });

  const triggerPrint = (sale) => {
    setPrintSale(sale);
    toast.loading("Preparing Invoice...", { duration: 1000 });
    setTimeout(() => {
      handlePrint();
    }, 500);
  };

  // Permissions Helper
  const hasAccess = (moduleName) => {
    if (userData?.role === 'admin') return true;
    return checkPermission(userData?.allowedModules, moduleName);
  };

  const hasItemAccess = (group, item) => {
    if (userData?.role === 'admin') return true;
    return checkPermission(userData?.allowedModules, group, item);
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Loading Dashboard...</div>;
  }

  if (!data) return null;

  // If "Screen Layout Only" is enabled, hide stats and just show existing background from Layout.js
  if (companyProfile?.showOnlyLogoOnDashboard) {
    return (
      <div className="flex-1 w-full h-full flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Abstract Background Accents */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/3 rounded-full blur-[140px] animate-pulse"></div>
          <div className="absolute top-1/3 left-1/4 w-[400px] h-[400px] bg-secondary/5 rounded-full blur-[120px] animate-bounce-slow"></div>
        </div>

        <style jsx>{`
          @keyframes premium-reveal {
            0% { opacity: 0; transform: scale(0.9) translateY(20px); filter: blur(10px); }
            100% { opacity: 1; transform: scale(1) translateY(0); filter: blur(0); }
          }
          @keyframes floating {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-15px); }
          }
          @keyframes breathing {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.03); }
          }
          .animate-premium-reveal {
            animation: premium-reveal 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          .animate-floating {
            animation: floating 6s ease-in-out infinite;
          }
          .animate-breathing {
            animation: breathing 8s ease-in-out infinite;
          }
          .animate-bounce-slow {
            animation: floating 12s ease-in-out infinite alternate;
          }
        `}</style>

        {companyProfile?.dashboardImageUrl ? (
          <div className="w-full h-full flex items-center justify-center animate-premium-reveal">
            <div className="relative group">
              <div className="absolute -inset-10 bg-primary/10 rounded-[60px] blur-[100px] opacity-0 group-hover:opacity-100 transition-opacity duration-1000"></div>
              <div className="animate-floating">
                <div className="animate-breathing">
                  <img 
                    src={getServerUrl(companyProfile.dashboardImageUrl)} 
                    alt="Dashboard Branding" 
                    className="max-w-[95%] max-h-[85vh] w-auto h-auto object-contain relative z-10 drop-shadow-[0_25px_25px_rgba(0,0,0,0.12)] transform transition-all duration-700 group-hover:drop-shadow-[0_40px_40px_rgba(0,0,0,0.2)]" 
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-slate-300 italic flex flex-col items-center gap-6">
            <div className="w-24 h-24 rounded-3xl border-2 border-dashed border-slate-200 flex items-center justify-center">
              <FiBox size={40} className="opacity-20" />
            </div>
            <p className="text-lg font-medium tracking-wide text-slate-400">Welcome to {companyProfile?.companyName || 'Jewellery ERP'}</p>
          </div>
        )}
      </div>
    );
  }
  return (
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="space-y-8 font-sans relative">
      <header className="flex justify-between items-end relative z-10">
        <div className="flex flex-col">
          <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Main Menu (Updated)</h1>
          <p className="text-slate-500 mt-1">Welcome back, {userData?.name || userData?.username || 'User'}!</p>
        </div>

        <div className="flex items-center gap-4">
          {(userData?.role === 'admin' || userData?.branchType === 'HEAD_OFFICE') && (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl shadow-sm border border-slate-100">
              <FiPieChart className="text-slate-400" size={16} />
              <div className="w-[180px]">
                <SearchableSelect
                  options={[
                    { value: 'all', label: 'Global View' },
                    ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                  ]}
                  value={selectedBranch}
                  onChange={(val) => setSelectedBranch(val)}
                  placeholder="Filter by Branch"
                  className="border-none shadow-none bg-transparent"
                />
              </div>
            </div>
          )}
          <div className="text-sm text-slate-400 font-medium">
            {new Date().toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
          <div className="w-px h-8 bg-slate-200 mx-2"></div>
          <button
            onClick={() => toggleFullScreen(moduleRef.current)}
            className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
          >
            {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
          </button>
        </div>
      </header>

      {/* Metal Rates moved to Global Footer in Layout.js */}

      {/* Top Stats Grid - Dark Theme */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {hasAccess('SALES') && (
          <DarkStatCard
            title="Total Sales"
            value={`${companyProfile?.currencySymbol || '₹'}${Number(data.sales.total).toFixed(2)}`}
            subtext={`${data.sales.count} transactions`}
            icon={<FiTrendingUp />}
          />
        )}
        {hasAccess('SALES') && (
          <DarkStatCard
            title="Today's Sales"
            value={`${companyProfile?.currencySymbol || '₹'}${Number(data.sales.today).toFixed(2)}`}
            subtext={`${data.sales.todayCount} sales today`}
            icon={<FiDollarSign />}
          />
        )}
        {hasAccess('INVENTORY') && (
          <DarkStatCard
            title="Total Products"
            value={data.inventory.totalProducts}
            subtext={`${data.inventory.inStock} in stock`}
            icon={<FiBox />}
          />
        )}
        {(hasAccess('SALES') || hasAccess('CRM')) && (
          <DarkStatCard
            title="Customers"
            value={data.customers.total}
            subtext={`${data.customers.active} Active customers`}
            icon={<FiUsers />}
          />
        )}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6">
        {hasAccess('SALES') && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 transition-all hover:shadow-md">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-2">
                <FiPieChart style={{ color: theme.primaryColor }} />
                <h3 className="text-lg font-bold text-slate-800">Sales by Category</h3>
              </div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Revenue Distribution</p>
            </div>

            <div className="h-[300px] w-full">
              {!data.categorySales || data.categorySales.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm italic">
                  No category data available for the current period
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.categorySales} layout="vertical" margin={{ left: 40, right: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }}
                      width={100}
                    />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      formatter={(value) => [`₹${Number(value).toLocaleString()}`, 'Revenue']}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
                      {data.categorySales.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={index === 0 ? theme.primaryColor : `${theme.primaryColor}80`}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Middle Section: Recent Sales, Stock Balance & Fast Moving Products */}
      <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Sales */}
        {hasAccess('SALES') && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col transition-all hover:shadow-md">
            <div className="flex items-center space-x-2 mb-6" style={{ color: theme.primaryColor }}>
              <FiShoppingBag />
              <h3 className="text-lg font-bold text-slate-800">Recent Sales</h3>
            </div>
            <div className="space-y-4 flex-1">
              {data.recentSales.length === 0 ? (
                <p className="text-slate-400 text-sm">No recent sales</p>
              ) : (
                data.recentSales.map(sale => (
                  <div key={sale.id} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0 hover:bg-gray-50/50 rounded-lg px-2 -mx-2 transition-colors group">
                    <div>
                      <p className="font-medium text-slate-700 text-sm uppercase">INV-{new Date(sale.createdAt).getFullYear()}-{sale.id}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{new Date(sale.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-sm" style={{ color: theme.primaryColor }}>₹{Number(sale.totalAmount).toFixed(2)}</span>
                      <button
                        onClick={() => triggerPrint(sale)}
                        className="p-1.5 text-slate-400 hover:text-white rounded-md transition-all opacity-0 group-hover:opacity-100"
                        style={{ '--hover-bg': theme.primaryColor }}
                        onMouseEnter={(e) => { e.target.closest('button').style.backgroundColor = theme.primaryColor; }}
                        onMouseLeave={(e) => { e.target.closest('button').style.backgroundColor = 'transparent'; }}
                        title="Print Invoice"
                      >
                        <FiPrinter size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Stock Balance (Low Stock) */}
        {hasAccess('INVENTORY') && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col transition-all hover:shadow-md">
            <div className="flex items-center space-x-2 mb-6">
              <FiBox style={{ color: theme.primaryColor }} />
              <h3 className="text-lg font-bold text-slate-800">Stock Balance</h3>
            </div>
            <div className="space-y-4 flex-1">
              {data.inventory.stockBalance.length === 0 ? (
                <p className="text-slate-400 text-sm">No stock data</p>
              ) : (
                data.inventory.stockBalance.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0 hover:bg-gray-50/50 rounded-lg px-2 -mx-2 transition-colors">
                    <div className="max-w-[150px]">
                      <p className="font-medium text-slate-700 text-sm truncate" title={item.name}>{item.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{item.category || 'Uncategorized'}</p>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold text-sm ${item.stock < 10 ? 'text-red-500' : 'text-slate-800'}`}>{item.stock} units</p>
                      <p className="text-xs text-slate-400 mt-0.5">₹{Number(item.price).toFixed(2)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Fast Moving Products */}
        {(hasAccess('SALES') || hasAccess('REPORTS')) && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 flex flex-col transition-all hover:shadow-md">
            <div className="flex items-center space-x-2 mb-6">
              <FiTrendingUp style={{ color: theme.primaryColor }} />
              <h3 className="text-lg font-bold text-slate-800">Fast Moving</h3>
            </div>
            <div className="space-y-4 flex-1">
              {!data.fastMovingProducts || data.fastMovingProducts.length === 0 ? (
                <p className="text-slate-400 text-sm">No sales data yet</p>
              ) : (
                data.fastMovingProducts.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center py-3 border-b border-gray-50 last:border-0 hover:bg-gray-50/50 rounded-lg px-2 -mx-2 transition-colors">
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border"
                        style={{
                          backgroundColor: `${theme.primaryColor}20`,
                          color: theme.primaryColor,
                          borderColor: `${theme.primaryColor}30`
                        }}
                      >
                        {idx + 1}
                      </div>
                      <div className="max-w-[120px]">
                        <p className="font-medium text-slate-700 text-sm truncate" title={item.name}>{item.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{item.category}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-800 text-sm">{item.sold} Sold</p>
                      <div className="flex items-center justify-end text-[10px] font-bold mt-0.5" style={{ color: theme.primaryColor }}>
                        <FiArrowUpRight className="mr-0.5" />
                        TOP SELLER
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>

      {/* Financial Summary */}
      {hasAccess('ACCOUNTING') && (
        <div className="transition-all animate-in fade-in slide-in-from-bottom-4 duration-500">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Financial Summary</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <FinanceCard
              label="Total Receipts"
              value={data.finance.receipts}
              colorStyle={{ color: theme.primaryColor }}
              bgStyle={{ backgroundColor: `${theme.primaryColor}10`, borderColor: `${theme.primaryColor}20` }}
            />
            <FinanceCard
              label="Total Expenses"
              value={data.finance.expenses}
              colorStyle={{ color: '#ef4444' }}
              bgStyle={{ backgroundColor: '#fef2f2', borderColor: '#fee2e2' }}
            />
            <FinanceCard
              label="Total Purchases"
              value={data.finance.purchases}
              colorStyle={{ color: theme.secondaryColor }}
              bgStyle={{ backgroundColor: `${theme.secondaryColor}10`, borderColor: `${theme.secondaryColor}20` }}
            />
            <FinanceCard
              label="Net Profit"
              value={data.finance.netProfit}
              colorStyle={{ color: theme.primaryColor }}
              bgStyle={{ backgroundColor: `${theme.primaryColor}10`, borderColor: `${theme.primaryColor}20` }}
            />
          </div>
        </div>
      )}

      {/* Hidden Print Component */}
      <div style={{ display: 'none' }}>
        <DynamicInvoice
          ref={componentRef}
          printData={printSale}
          companyProfile={companyProfile}
          invoiceSettings={invoiceSettings}
        />
      </div>
    </div>
  </div>
  );
}

function DarkStatCard({ title, value, subtext, icon }) {
  const { theme } = useTheme();

  return (
    <div
      className="rounded-xl p-6 relative overflow-hidden group hover:shadow-xl transition-shadow shadow-lg"
      style={{
        background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor})`
      }}
    >
      <div className="relative z-10 flex justify-between items-start">
        <div>
          <p className="text-white/90 text-sm font-medium mb-2">{title}</p>
          <h2 className="text-3xl font-bold tracking-tight mb-1 text-white">{value}</h2>
          <p className="text-xs text-white/80 font-medium">{subtext}</p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center backdrop-blur-sm group-hover:bg-white/30 transition-colors">
          <span className="text-xl text-white">{icon}</span>
        </div>
      </div>
      {/* Decorative */}
      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:bg-white/15 transition-colors"></div>
    </div>
  );
}

function FinanceCard({ label, value, colorStyle, bgStyle }) {
  return (
    <div
      className="rounded-xl p-6 flex flex-col items-center justify-center text-center border-2 shadow-sm"
      style={bgStyle}
    >
      <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">{label}</p>
      <p className="text-2xl font-bold" style={colorStyle}>
        {Number(value) < 0 ? '-' : ''}₹{Math.abs(Number(value)).toFixed(2)}
      </p>
    </div>
  );
}
