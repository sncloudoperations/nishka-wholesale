import { useState, useEffect } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { toast } from 'react-toastify';
import { FiImage, FiBriefcase, FiGlobe, FiMapPin, FiPhone, FiMail, FiCalendar } from 'react-icons/fi';

export default function CompanyProfile() {
  const [formData, setFormData] = useState({
    registrationNumber: '', logoUrl: '', website: '', pincode: '',
    currencyCode: 'INR', currencySymbol: '₹', country: 'India', taxSystem: 'GST',
    currencyCode: 'INR', currencySymbol: '₹', country: 'India', taxSystem: 'GST',
    bankId: '', defaultLabelTemplateId: ''
  });
  const [states, setStates] = useState([]);
  const [banks, setBanks] = useState([]);
  const [labelTemplates, setLabelTemplates] = useState([]);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [profileRes, statesRes, banksRes, templatesRes] = await Promise.all([
        api.get('/company'),
        api.get('/states'),
        api.get('/banks'),
        api.get('/label-templates')
      ]);

      if (profileRes.data) {
        setFormData({
          ...profileRes.data,
          bankId: profileRes.data.bankId || '',
          defaultLabelTemplateId: profileRes.data.defaultLabelTemplateId || ''
        });
      }
      setStates(statesRes.data);
      setBanks(banksRes.data || []);
      setLabelTemplates(templatesRes.data || []);
    } catch (err) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const data = new FormData();
      Object.keys(formData).forEach(key => {
        if (formData[key] !== null && key !== 'logoUrl') {
          data.append(key, formData[key]);
        }
      });

      if (logoFile) {
        data.append('logo', logoFile);
      }

      const res = await api.post('/company', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setFormData(res.data);
      setLogoFile(null);
      setLogoPreview(null);
      toast.success('Profile Updated Successfully');
    } catch (err) {
      toast.error('Company update failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading Profile...</div>;

  return (
    <div className="p-6 bg-slate-50 min-h-screen">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Company Profile</h1>
            <p className="text-slate-500 text-sm mt-1">Manage your business identity and billing details</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Logo Section */}
          <div className="md:col-span-1">
            <div className="card bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col items-center">
              <h3 className="text-sm font-bold text-slate-700 mb-4 w-full text-center">Business Logo</h3>
              <div className="relative group w-48 h-48 bg-slate-50 rounded-xl border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden mb-4 hover:border-primary transition-colors">
                {(logoPreview || formData.logoUrl) ? (
                  <img
                    src={logoPreview || (formData.logoUrl ? `${getServerUrl()}${formData.logoUrl}` : null)}
                    alt="Logo"
                    className="w-full h-full object-contain p-4"
                  />
                ) : (
                  <div className="text-slate-400 text-center">
                    <FiImage className="text-4xl mb-2 mx-auto" />
                    <p className="text-xs font-semibold">Upload Logo</p>
                  </div>
                )}
                <label className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer text-white text-sm font-bold">
                  Change Logo
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                </label>
              </div>
              <p className="text-xs text-slate-500 text-center leading-relaxed max-w-[200px]">
                Recommended: Square PNG or JPG<br />Max size: 2MB
              </p>
            </div>
          </div>

          {/* Details Section */}
          <div className="md:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="card bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Company Legal Name <span className="text-red-500">*</span></label>
                    <input
                      className="input w-full"
                      value={formData.companyName}
                      onChange={e => setFormData({ ...formData, companyName: e.target.value })}
                      required
                      placeholder="e.g. Acme Corp Pvt Ltd"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">GSTIN / Registration No.</label>
                    <input
                      className="input w-full"
                      value={formData.registrationNumber}
                      onChange={e => setFormData({ ...formData, registrationNumber: e.target.value })}
                      placeholder="e.g. 27ABCDE1234F1Z5"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Website</label>
                    <input
                      className="input w-full"
                      value={formData.website || ''}
                      onChange={e => setFormData({ ...formData, website: e.target.value })}
                      placeholder="https://example.com"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Business Address</label>
                    <textarea
                      className="input w-full"
                      rows="3"
                      value={formData.address}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                      placeholder="Street address, building, suite, etc."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">City</label>
                    <input
                      className="input w-full"
                      value={formData.city || ''}
                      onChange={e => setFormData({ ...formData, city: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">State</label>
                    <select
                      className="input w-full"
                      value={formData.state || ''}
                      onChange={e => setFormData({ ...formData, state: e.target.value })}
                    >
                      <option value="">Select State...</option>
                      {states.map(state => (
                        <option key={state.id} value={state.name}>{state.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
                    <input
                      className="input w-full"
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                    <input
                      className="input w-full"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>



                  <div className="md:col-span-2 mt-2 pt-6 border-t border-slate-100">
                    <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                      <FiCalendar /> Business System Clocks
                    </h3>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-sm font-medium text-slate-700">Current Bill Date</label>
                        <span className="text-[10px] bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded font-bold border border-yellow-200">
                          Admin Override
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <input
                          type="date"
                          className="input w-full"
                          value={formData.billDate ? new Date(formData.billDate).toISOString().split('T')[0] : ''}
                          onChange={e => setFormData({ ...formData, billDate: e.target.value })}
                        />
                        <p className="text-xs text-slate-400">
                          Caution: Changing this manually overrides the "Day Closing" sequence.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-2 mt-2 pt-6 border-t border-slate-100">
                    <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                      <FiBriefcase /> Primary Bank (for Statements)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 mb-1">Company Default Bank</label>
                        <select
                          className="input w-full"
                          value={formData.bankId || ''}
                          onChange={e => setFormData({ ...formData, bankId: e.target.value })}
                        >
                          <option value="">Select Bank from Master...</option>
                          {banks.map(bank => (
                            <option key={bank.id} value={bank.id}>{bank.name} - {bank.accountNumber}</option>
                          ))}
                        </select>
                        <p className="text-[10px] text-slate-400 mt-1.5 italic">* This bank's details will appear as the "Source Bank" on your Salary Bank Statements.</p>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-2 mt-2 pt-6 border-t border-slate-100">
                    <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                      <FiBriefcase /> POS Settings (Bulllion Wholesale)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Daily Gold Rate (99.5) Inclusive</label>
                        <input
                          type="number"
                          step="0.01"
                          className="input w-full"
                          value={formData.dailyRate || ''}
                          onChange={e => setFormData({ ...formData, dailyRate: e.target.value })}
                          placeholder="e.g. 7500"
                        />
                        <p className="text-[10px] text-slate-400 mt-1 italic">Used as default board rate in POS bills.</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Default Conversion %</label>
                        <input
                          type="number"
                          step="0.01"
                          className="input w-full"
                          value={formData.defaultConv || ''}
                          onChange={e => setFormData({ ...formData, defaultConv: e.target.value })}
                          placeholder="99.5"
                        />
                        <p className="text-[10px] text-slate-400 mt-1 italic">Standard purity conversion (e.g. 99.5).</p>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-2 mt-2 pt-6 border-t border-slate-100">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 mb-1">Default Label Template</label>
                        <select
                          className="input w-full"
                          value={formData.defaultLabelTemplateId || ''}
                          onChange={e => setFormData({ ...formData, defaultLabelTemplateId: e.target.value })}
                        >
                          <option value="">Select Template...</option>
                          {labelTemplates.map(t => (
                            <option key={t.id} value={t.id}>{t.name} ({t.widthMm}x{t.heightMm}mm)</option>
                          ))}
                        </select>
                        <p className="text-[10px] text-slate-400 mt-1.5 italic">This template will be used for one-click printing across the system.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-lg font-semibold shadow-sm transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
