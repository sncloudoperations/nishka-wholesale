import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { FiMaximize2, FiMinimize2, FiPlus, FiTrash2, FiEdit2, FiTruck, FiMapPin, FiPhone, FiBox, FiSearch, FiCheck, FiLoader, FiMaximize, FiMinimize } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

export default function Suppliers() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstin: '',
    contactPerson: '',
    partyType: 'B2B',
    tdsId: '',
    panNumber: '',
    kycStatus: 'Pending'
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [verifyingGST, setVerifyingGST] = useState(false);
  const [gstVerified, setGstVerified] = useState(false);
  const [states, setStates] = useState([]);
  const [tdsRules, setTdsRules] = useState([]);

  useEffect(() => {
    fetchSuppliers();
    fetchStates();
    fetchTDSRules();
  }, []);

  const fetchTDSRules = async () => {
    try {
      const { data } = await api.get('/tds');
      setTdsRules(data.filter(r => r.isActive));
    } catch (err) {
      console.error('Failed to fetch TDS rules', err);
    }
  };

  const fetchStates = async () => {
    try {
      const { data } = await api.get('/states');
      setStates(data);
    } catch (err) {
      console.error('Failed to fetch states', err);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const { data } = await api.get('/suppliers');
      setSuppliers(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch suppliers');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Concatenate address if needed, or save separately. 
      // For now, checks if backend supports city/pincode. 
      // Based on schema, we only have state and address. 
      // We will append city/pincode to address for legacy support if backend doesn't change schema.
      const payload = {
        ...formData,
        gstNumber: formData.gstin, // Map gstin to gstNumber
        address: `${formData.address}${formData.city ? `, ${formData.city}` : ''}${formData.pincode ? ` - ${formData.pincode}` : ''}`
      };

      if (isEdit) {
        await api.put(`/suppliers/${currentId}`, payload);
        toast.success('Supplier updated');
      } else {
        await api.post('/suppliers', payload);
        toast.success('Supplier added');
      }
      setShowModal(false);
      resetForm();
      fetchSuppliers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Operation failed');
    }
  };

  const handleDelete = async (id) => {
    const result = await showDeleteConfirm('Delete Supplier', 'Are you sure you want to delete this supplier?');
    if (!result.isConfirmed) return;

    try {
      await api.delete(`/suppliers/${id}`);
      toast.success('Supplier deleted');
      fetchSuppliers();
    } catch (err) {
      toast.error('Failed to delete supplier');
    }
  };

  const openEdit = (supplier) => {
    // Extract address parts if possible or just load as is
    setFormData({
      name: supplier.name,
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      city: '', // Cannot easily extract from string without specific format
      state: supplier.state || '',
      pincode: '',
      gstin: supplier.gstNumber || '',
      contactPerson: supplier.contactPerson || '',
      partyType: 'B2B',
      tdsId: supplier.tdsId || '',
      panNumber: supplier.panNumber || '',
      kycStatus: supplier.kycStatus || 'Pending'
    });
    setCurrentId(supplier.id);
    setIsEdit(true);
    setGstVerified(!!supplier.gstNumber);
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      gstin: '',
      contactPerson: '',
      partyType: 'B2B',
      tdsId: '',
      panNumber: '',
      kycStatus: 'Pending'
    });
    setIsEdit(false);
    setCurrentId(null);
    setGstVerified(false);
  };

  // Verify GSTIN and fetch details
  const verifyGSTIN = async () => {
    const gstin = formData.gstin.trim().toUpperCase();

    if (!gstin) {
      toast.error('Please enter a GSTIN number');
      return;
    }

    if (gstin.length !== 15) {
      toast.error('GSTIN must be 15 characters');
      return;
    }

    setVerifyingGST(true);
    try {
      const { data } = await api.get(`/gst/verify/${gstin}`);

      if (data.valid) {
        // Auto-fill form with fetched data
        setFormData(prev => ({
          ...prev,
          gstin: data.gstin,
          name: data.legalName || data.tradeName || prev.name,
          address: data.address || prev.address,
          city: data.city || prev.city,
          state: data.state || prev.state,
          pincode: data.pincode || prev.pincode,
          partyType: 'B2B'
        }));

        setGstVerified(true);

        if (data.manualEntry) {
          toast.warning(data.message || 'GSTIN verified. Please enter name and address manually.');
        } else {
          toast.success(`GSTIN verified! ${data.legalName || data.tradeName}`);
        }
      } else {
        toast.error(data.error || 'Invalid GSTIN');
        setGstVerified(false);
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to verify GSTIN');
      setGstVerified(false);
    } finally {
      setVerifyingGST(false);
    }
  };

  const handleGSTINChange = (value) => {
    setFormData({ ...formData, gstin: value.toUpperCase() });
    setGstVerified(false);
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      await api.put(`/suppliers/${id}`, { kycStatus: status });
      toast.success(`Supplier status updated to ${status}`);
      fetchSuppliers();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const getStatusBadge = (status) => {
    const colors = {
      'Verified': 'bg-green-100 text-green-700 border-green-200',
      'Rejected': 'bg-red-100 text-red-700 border-red-200',
      'Pending': 'bg-orange-100 text-orange-700 border-orange-200'
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${colors[status] || colors.Pending}`}>
        {status?.toUpperCase() || 'PENDING'}
      </span>
    );
  };

  const filteredSuppliers = suppliers.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.contactPerson && s.contactPerson.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (s.gstNumber && s.gstNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (s.phone && s.phone.includes(searchQuery))
  );

  return (
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Suppliers</h1>
          <p className="text-slate-500 text-sm">Manage product vendors and supply chain</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <div className="relative group flex-1 sm:w-64">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
            <input
              type="text"
              placeholder="Search vendor, contact or GST..."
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
            <button className="btn btn-primary px-6 py-2.5 rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95" onClick={() => { resetForm(); setShowModal(true); }}>
              <FiPlus className="text-lg" /> Add Supplier
            </button>
          </div>
        </div>
      </div>

      <div className="card shadow-lg border-0 overflow-hidden rounded-[2rem] flex-1 flex flex-col bg-white">
        <div className="table-container flex-1 overflow-auto">
          <table className="table-modern w-full">
          <thead>
            <tr>
              <th>Supplier Name</th>
              <th>Contact Person</th>
              <th>Phone</th>
              <th>GST Number</th>
              <th>State</th>
              <th>Address</th>
              <th>KYC Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredSuppliers.map(supplier => (
              <tr key={supplier.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="font-bold text-slate-700">{supplier.name}</td>
                <td className="text-sm text-slate-600">{supplier.contactPerson || '-'}</td>
                <td className="text-sm text-slate-600">{supplier.phone}</td>
                <td className="text-sm text-slate-600 font-mono">{supplier.gstNumber || '-'}</td>
                <td className="text-sm text-slate-600">{supplier.state || '-'}</td>
                <td className="text-sm text-slate-500 truncate max-w-xs">{supplier.address}</td>
                <td>{getStatusBadge(supplier.kycStatus)}</td>
                <td className="text-right flex justify-end gap-2">
                  {supplier.kycStatus !== 'Verified' && (
                    <button onClick={() => handleStatusUpdate(supplier.id, 'Verified')} className="p-1.5 text-green-600 hover:bg-green-50 rounded" title="Verify Supplier"><FiCheck /></button>
                  )}
                  {supplier.kycStatus === 'Pending' && (
                    <button onClick={() => handleStatusUpdate(supplier.id, 'Rejected')} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Reject Supplier">&times;</button>
                  )}
                  <button onClick={() => openEdit(supplier)} className="p-1.5 text-slate-400 hover:text-primary rounded hover:bg-primary-light"><FiEdit2 /></button>
                  <button onClick={() => handleDelete(supplier.id)} className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"><FiTrash2 /></button>
                </td>
              </tr>
            ))}
            {filteredSuppliers.length === 0 && !loading && (
              <tr>
                <td colSpan="7" className="text-center py-12 text-slate-400 italic">
                  <FiSearch size={32} className="mx-auto mb-2 opacity-20" />
                  No suppliers found matching "{searchQuery}"
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white z-10">
              <h2 className="text-xl font-bold text-slate-800">{isEdit ? 'Edit Supplier' : 'Add Supplier'}</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">

              {/* GSTIN Verification Section */}
              <div
                className="border rounded-xl p-4"
                style={{
                  backgroundColor: `${theme.primaryColor}10`, // 10% opacity for bg
                  borderColor: `${theme.primaryColor}30` // 30% opacity for border
                }}
              >
                <label
                  className="block text-sm font-semibold mb-2"
                  style={{ color: theme.primaryColor }}
                >
                  🔍 GST Number Lookup
                </label>
                <div className="flex gap-2">
                  <input
                    className="input flex-1 font-mono uppercase focus:ring-opacity-50"
                    placeholder="Enter 15-digit GSTIN"
                    value={formData.gstin}
                    onChange={e => handleGSTINChange(e.target.value)}
                    maxLength={15}
                    style={{ borderColor: `${theme.primaryColor}30` }}
                  />
                  <button
                    type="button"
                    onClick={verifyGSTIN}
                    disabled={verifyingGST || formData.gstin.length !== 15}
                    className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-all text-white disabled:opacity-50 disabled:cursor-not-allowed`}
                    style={{
                      backgroundColor: gstVerified ? theme.secondaryColor : theme.primaryColor
                    }}
                  >
                    {verifyingGST ? (
                      <><FiLoader className="animate-spin" /> Verifying...</>
                    ) : gstVerified ? (
                      <><FiCheck /> Verified</>
                    ) : (
                      'Verify GST'
                    )}
                  </button>
                </div>
                <p
                  className="text-xs mt-2"
                  style={{ color: theme.primaryColor }}
                >
                  Enter GSTIN to auto-fill business details from GST portal
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">Supplier Name <span className="text-red-500">*</span></label>
                  <input required className="input" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder={gstVerified ? 'Auto-filled from GST' : 'Enter name'} />
                </div>
                <div>
                  <label className="label">Contact Person</label>
                  <input className="input" value={formData.contactPerson} onChange={e => setFormData({ ...formData, contactPerson: e.target.value })} />
                </div>
                <div>
                  <label className="label">Phone</label>
                  <input className="input" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="label">Email</label>
                  <input type="email" className="input" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="label">Address</label>
                  <textarea className="input" rows="2" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })}></textarea>
                </div>
                <div>
                  <label className="label">City</label>
                  <input className="input" value={formData.city} onChange={e => setFormData({ ...formData, city: e.target.value })} placeholder="City" />
                </div>
                <div>
                  <label className="label">State</label>
                  <select
                    className="input"
                    value={formData.state}
                    onChange={e => setFormData({ ...formData, state: e.target.value })}
                  >
                    <option value="">Select State</option>
                    {states.map(state => (
                      <option key={state.id} value={state.name}>{state.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Pincode</label>
                  <input className="input" value={formData.pincode} onChange={e => setFormData({ ...formData, pincode: e.target.value })} placeholder="Pincode" />
                </div>
                <div>
                  <label className="label">PAN Number</label>
                  <input className="input font-mono uppercase" value={formData.panNumber} onChange={e => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" maxLength={10} />
                </div>
                <div>
                  <label className="label">TDS Rule</label>
                  <select
                    className="input"
                    value={formData.tdsId}
                    onChange={e => setFormData({ ...formData, tdsId: e.target.value })}
                  >
                    <option value="">No TDS</option>
                    {tdsRules.map(rule => (
                      <option key={rule.id} value={rule.id}>
                        {rule.sectionCode} - {rule.description} ({rule.rateWithPan}%)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">KYC Status</label>
                  <select
                    className="input"
                    value={formData.kycStatus}
                    onChange={e => setFormData({ ...formData, kycStatus: e.target.value })}
                  >
                    <option value="Pending">Pending</option>
                    <option value="Verified">Verified</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{isEdit ? 'Update' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
