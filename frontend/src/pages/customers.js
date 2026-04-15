import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { FiMaximize2, FiMinimize2, FiPlus, FiTrash2, FiEdit2, FiUsers, FiMapPin, FiPhone, FiSearch, FiCheck, FiLoader, FiGrid, FiList, FiClock, FiActivity, FiMaximize, FiMinimize } from 'react-icons/fi';
import { toast } from 'react-toastify';

import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';
import CustomerModal from '@/components/CustomerModal';

export default function Customers() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('card'); // 'card' or 'grid'
  const [historyCustomer, setHistoryCustomer] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      const { data } = await api.getWithCache('/customers');
      setCustomers(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch customers');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerSuccess = () => {
    api.clearCache('/customers');
    fetchCustomers();
  };

  const handleDelete = async (id) => {
    const result = await showDeleteConfirm('Delete Customer', 'Are you sure you want to delete this customer?');
    if (!result.isConfirmed) return;

    try {
      await api.delete(`/customers/${id}`);
      api.clearCache('/customers');
      toast.success('Customer deleted');
      fetchCustomers();
    } catch (err) {
      toast.error('Failed to delete customer');
    }
  };

  const openEdit = (customer) => {
    setSelectedCustomer(customer);
    setShowModal(true);
  };

  const openAdd = () => {
    setSelectedCustomer(null);
    setShowModal(true);
  };

  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.phone && c.phone.includes(searchQuery)) ||
    (c.gstin && c.gstin.includes(searchQuery.toUpperCase())) ||
    (c.panNumber && c.panNumber.includes(searchQuery.toUpperCase())) ||
    (c.address && c.address.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const fetchTransactions = async (customer) => {
    setHistoryCustomer(customer);
    setLoadingTransactions(true);
    try {
      const { data } = await api.get(`/customers/${customer.id}/transactions`);
      setTransactions(data);
    } catch (err) {
      toast.error('Failed to load transaction history');
    } finally {
      setLoadingTransactions(false);
    }
  };

  const renderCardView = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredCustomers.map(customer => (
        <div key={customer.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow group">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${customer.partyType === 'B2B' ? 'bg-blue-50 text-blue-600' : 'bg-primary-light text-primary'}`}>
                <FiUsers />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 line-clamp-1">{customer.name}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <FiPhone className="text-[10px]" /> {customer.phone || 'N/A'}
                </p>
              </div>
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => openEdit(customer)} className="p-1.5 text-slate-400 hover:text-primary rounded hover:bg-primary-light" title="Edit"><FiEdit2 /></button>
              <button onClick={() => handleDelete(customer.id)} className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50" title="Delete"><FiTrash2 /></button>
            </div>
          </div>
          <div className="text-sm text-slate-600 space-y-1">
            <div className="flex justify-between items-center mb-2">
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${customer.partyType === 'B2B' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                {customer.partyType}
              </span>
              {customer.gstin && (
                <span className="text-[10px] font-mono bg-green-50 text-green-700 px-2 py-0.5 rounded border border-green-100">GST verified</span>
              )}
            </div>
            {customer.address && <p className="flex items-start gap-2 text-xs line-clamp-2 min-h-[32px]"><FiMapPin className="mt-0.5 text-slate-400 flex-shrink-0" /> {customer.address}</p>}

            <div className="pt-3 mt-3 border-t border-slate-50 flex justify-between items-center">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-black">Orders</span>
                <span className="font-bold text-slate-700">{customer._count?.sales || 0}</span>
              </div>
               <button
                onClick={() => fetchTransactions(customer)}
                className="flex items-center gap-1.5 text-slate-500 hover:bg-slate-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
              >
                <FiClock /> History
              </button>
              <button
                onClick={() => window.open(`/crm/customer-360/${customer.id}`, '_blank')}
                className="flex items-center gap-1.5 text-primary hover:bg-primary-light px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
              >
                <FiActivity /> View 360
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const renderGridView = () => (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Customer</th>
              <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Type</th>
              <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Contact</th>
              <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Location</th>
              <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider">Orders</th>
              <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filteredCustomers.map(customer => (
              <tr key={customer.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-6 py-4">
                  <div className="font-bold text-slate-800">{customer.name}</div>
                  {customer.gstin && <div className="text-[10px] font-mono text-slate-400">{customer.gstin}</div>}
                </td>
                <td className="px-6 py-4">
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${customer.partyType === 'B2B' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                    {customer.partyType}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-slate-600">{customer.phone || 'N/A'}</div>
                  <div className="text-xs text-slate-400">{customer.email || ''}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-slate-600 line-clamp-1 max-w-[200px]">{customer.address || 'N/A'}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="font-bold text-slate-700">{customer._count?.sales || 0}</div>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => window.open(`/crm/customer-360/${customer.id}`, '_blank')} className="p-2 text-primary hover:bg-primary-light rounded-lg" title="View 360"><FiActivity /></button>
                    <button onClick={() => fetchTransactions(customer)} className="p-2 text-slate-400 hover:text-primary rounded-lg hover:bg-primary-light" title="History"><FiClock /></button>
                    <button onClick={() => openEdit(customer)} className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50" title="Edit"><FiEdit2 /></button>
                    <button onClick={() => handleDelete(customer.id)} className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50" title="Delete"><FiTrash2 /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Customers</h1>
          <p className="text-slate-500 text-sm">Manage your directory and view customer history</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <div className="relative group flex-1 sm:w-64">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
            <input
              type="text"
              placeholder="Search name, phone, GSTIN..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggleFullScreen(moduleRef.current)}
              className="p-2.5 text-slate-500 hover:text-primary hover:bg-white border border-slate-200 rounded-xl transition-all shadow-sm"
              title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
            >
              {isModuleFullscreen ? <FiMinimize2 className="text-xl" /> : <FiMaximize2 className="text-xl" />}
            </button>
            <button className="btn btn-primary px-6 py-2.5 rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95" onClick={openAdd}>
              <FiPlus className="text-lg" /> Add Customer
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('card')}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'card' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <FiGrid /> Card View
          </button>
          <button
            onClick={() => setViewMode('grid')}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <FiList /> Grid View
          </button>
        </div>
      <div className="text-xs text-slate-400 font-bold uppercase tracking-widest">
        Showing {filteredCustomers.length} Customers
      </div>
      </div>

      <div className="flex-1 overflow-y-auto thin-scrollbar pr-2">
        {viewMode === 'card' ? renderCardView() : renderGridView()}

        {filteredCustomers.length === 0 && !loading && (
          <div className="col-span-full text-center py-20 text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200 mt-6">
            <FiSearch size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg font-medium">No customers found</p>
            <p className="text-sm">Try adjusting your search or add a new customer.</p>
          </div>
        )}
      </div>

      {/* History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="bg-slate-50 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col border border-white/20">
            <div className="p-6 bg-white border-b border-slate-100 flex justify-between items-center">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary-light text-primary rounded-2xl flex items-center justify-center text-xl">
                  <FiClock />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-800 tracking-tight leading-none">{historyCustomer.name}</h2>
                  <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-1">Transaction Timeline</p>
                </div>
              </div>
              <button
                onClick={() => setHistoryCustomer(null)}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-red-50 hover:text-red-500 transition-colors text-2xl"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingTransactions ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
                  <FiLoader className="animate-spin text-4xl text-primary" />
                  <p className="text-sm font-bold uppercase tracking-widest">Loading transactions...</p>
                </div>
              ) : transactions.length > 0 ? (
                <div className="relative border-l-2 border-slate-200 ml-3 space-y-8 pl-8 py-2">
                  {transactions.map((tx, idx) => (
                    <div key={tx.id} className="relative group">
                      <div className="absolute -left-[41px] top-1 w-6 h-6 bg-white border-2 border-slate-200 rounded-full group-hover:border-primary transition-colors flex items-center justify-center z-10">
                        <div className="w-2 h-2 bg-slate-200 group-hover:bg-primary rounded-full transition-colors" />
                      </div>

                      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 group-hover:border-primary/20 group-hover:shadow-md transition-all">
                        <div className="flex justify-between items-start mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase text-slate-400">{new Date(tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-slate-100 ${tx.color}`}>{tx.type}</span>
                          </div>
                          <div className="text-sm font-black text-slate-800">₹{tx.amount.toLocaleString('en-IN')}</div>
                        </div>
                        <h4 className="text-sm font-bold text-slate-700">{tx.reference}</h4>
                        <p className="text-xs text-slate-500 mt-1">{tx.description}</p>
                        {tx.branch && (
                          <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-400 font-bold uppercase">
                            <FiMapPin className="text-[8px]" /> {tx.branch}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                  <FiActivity className="text-6xl opacity-10 mb-4" />
                  <p className="text-sm font-bold uppercase tracking-widest">No transactions found</p>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-[10px]">
              <div className="text-slate-400 font-bold uppercase tracking-widest">
                Showing {transactions.length} entries
              </div>
              <button
                onClick={() => setHistoryCustomer(null)}
                className="px-6 py-2 bg-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-300 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Customer Modal */}
      <CustomerModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        initialData={selectedCustomer}
        onSuccess={handleCustomerSuccess}
      />
    </div>
  );
}
