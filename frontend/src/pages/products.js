import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import useFullScreen from '@/hooks/useFullScreen';
import { FiMaximize2, FiMinimize2, FiPlus, FiPrinter, FiSearch, FiEdit, FiTrash2, FiBox, FiChevronDown, FiXCircle, FiGrid, FiHash, FiLayers, FiPercent, FiDollarSign, FiCheckCircle } from 'react-icons/fi';
import Barcode from 'react-barcode';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import SearchablePuritySelect from '@/components/SearchablePuritySelect';

export default function Products() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]); // Add branches state
  const [user, setUser] = useState(null); // Add user state
  const [companyProfile, setCompanyProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const wizardSteps = ['general', 'pricing', 'specs', 'settings'];
  const [activeTab, setActiveTab] = useState('general');
  const currentStepIndex = wizardSteps.indexOf(activeTab);
  const [formData, setFormData] = useState({
    name: '', category: '', categoryId: '', price: '0', costPrice: '0',
    taxRate: '0', taxType: 'none', hsnCode: '',
    barcode: '', hasBarcode: true,
    baseTouch: '0', unitQuantity: '1',
    minTagWeight: '0', maxTagWeight: '0',
    purity: '', isOldStock: false
  });
  const [file, setFile] = useState(null); // For Image Upload
  const [imagePreview, setImagePreview] = useState(null);

  // Filters
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStock, setFilterStock] = useState('all'); // all, low, out
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [categorySearchTerm, setCategorySearchTerm] = useState('');

  const fetchProducts = async () => {
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) setUser(JSON.parse(storedUser));

      // Load critical data first
      const prodRes = await api.getWithCache('/products');
      setProducts(prodRes.data);
      setLoading(false); // Show products as soon as they are ready

      // Load other data in background or cached
      const [compRes, catRes, branchRes] = await Promise.all([
        api.getWithCache('/company'),
        api.getWithCache('/categories'),
        api.getWithCache('/branches')
      ]);
      setCompanyProfile(compRes.data);
      setCategories(catRes.data);
      setBranches(branchRes.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setImagePreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleEdit = (product) => {
    setFormData({
      ...product,
      categoryId: product.categoryId || '',
      category: product.categoryName || '',
      barcode: product.barcode || '',
      taxRate: product.taxRate || 0,
      baseTouch: product.baseTouch || 0,
      unitQuantity: product.unitQuantity || 1,
      purity: product.purity || '',
      minTagWeight: product.minTagWeight || 0,
      maxTagWeight: product.maxTagWeight || 0,
      isOldStock: product.isOldStock || false,
      allowedBranchIds: product.allowedBranches ? product.allowedBranches.map(b => b.id) : [] // Load allowed branches
    });
    setActiveTab('general');
    setShowModal(true);
  };

  const validateStep = (step) => {
    if (step === 'general') {
      if (!formData.name || !formData.categoryId) {
        toast.warning('Product Name and Category are required');
        return false;
      }
    }
    return true;
  };

  const handleNext = (e) => {
    e.preventDefault();
    if (validateStep(activeTab)) {
      const nextIndex = currentStepIndex + 1;
      if (nextIndex < wizardSteps.length) {
        setActiveTab(wizardSteps[nextIndex]);
      }
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setActiveTab(wizardSteps[prevIndex]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const payload = { ...formData };

      if (formData.id) {
        await api.put(`/products/${formData.id}`, payload);
      } else {
        await api.post('/products', payload);
      }

      api.clearCache('/products');
      setShowModal(false);
      fetchProducts();
      toast.success('Product saved successfully!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save product');
    }
  };

  const handleDelete = (product) => {
    setProductToDelete(product);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    try {
      await api.delete(`/products/${productToDelete.id}`);
      api.clearCache('/products');
      fetchProducts();
      toast.success('Product removed successfully');
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to delete product');
    } finally {
      setShowDeleteConfirm(false);
      setProductToDelete(null);
    }
  };

  // Filter Logic
  const filteredProducts = products.filter(product => {
    const matchesCategory = filterCategory === '' || (product.category?.name?.toLowerCase() || product.categoryName?.toLowerCase() || '').includes(filterCategory.toLowerCase());
    const matchesSearch = searchTerm === '' ||
      (product.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (product.barcode?.toLowerCase() || '').includes(searchTerm.toLowerCase());

    let matchesStock = true;
    if (filterStock === 'low') matchesStock = product.stock > 0 && product.stock <= product.minStockLevel;
    if (filterStock === 'out') matchesStock = product.stock === 0;

    return matchesCategory && matchesStock && matchesSearch;
  });

  const uniqueCategories = [...new Set(products.map(p => p.category?.name || p.categoryName).filter(Boolean))];

  return (
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 italic">Jewellery Master</h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">Manage your premium jewellery inventory</p>
        </div>
        <div className="flex items-center gap-2">
          {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
            <button
              className="btn text-white shadow-lg transition-transform active:scale-95"
              style={{ backgroundColor: theme.primaryColor }}
              onClick={() => {
                setFormData({
                  name: '', category: '', categoryId: '', price: '0', costPrice: '0',
                  taxRate: '0', taxType: 'none', hsnCode: '',
                  barcode: '', hasBarcode: true,
                  baseTouch: '0', unitQuantity: '1', purity: '', isOldStock: false
                });
                setActiveTab('general');
                setShowModal(true);
              }}
            >
              <FiPlus className="text-lg" /> Create Product
            </button>
          )}
          <div className="w-px h-8 bg-slate-200 mx-2"></div>
          <button
            onClick={() => toggleFullScreen(moduleRef.current)}
            className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
          >
            {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
          </button>
        </div>
      </div>

      {/* Filters & Actions Area */}
      <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-slate-100 shadow-sm mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[280px] relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name or barcode..."
              className="w-full pl-10 pr-4 h-11 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="w-64 relative">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 z-10">
              <FiGrid size={16} />
            </div>
            <button
              className="w-full pl-10 pr-4 h-11 flex items-center justify-between text-left bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm group"
              onClick={() => {
                setShowCategoryDropdown(!showCategoryDropdown);
                setCategorySearchTerm('');
              }}
            >
              <span className="truncate">{filterCategory || "All Categories"}</span>
              <FiChevronDown className={`transition-transform duration-200 ${showCategoryDropdown ? 'rotate-180' : ''} text-slate-400 group-hover:text-primary`} />
            </button>

            {showCategoryDropdown && (
              <div className="absolute top-full left-0 w-full bg-white border border-slate-200 rounded-xl shadow-2xl mt-2 z-50 max-h-64 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 border-t-4 border-t-primary">
                <div className="p-2.5 border-b border-slate-50 bg-slate-50/50">
                  <div className="relative">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      autoFocus
                      placeholder="Find category..."
                      className="w-full pl-8 pr-3 py-2 text-xs bg-white rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all"
                      value={categorySearchTerm}
                      onChange={e => setCategorySearchTerm(e.target.value)}
                      onClick={e => e.stopPropagation()}
                    />
                  </div>
                </div>
                <div className="overflow-y-auto flex-1 p-1 custom-scrollbar">
                  <div
                    className={`px-3 py-2.5 text-xs rounded-lg cursor-pointer transition-all flex items-center justify-between ${filterCategory === '' ? 'bg-primary/10 text-primary font-bold' : 'text-slate-600 hover:bg-slate-50 hover:text-primary'}`}
                    onClick={() => {
                      setFilterCategory('');
                      setShowCategoryDropdown(false);
                    }}
                  >
                    <span>All Categories</span>
                    {filterCategory === '' && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                  </div>
                  {uniqueCategories
                    .filter(c => c.toLowerCase().includes(categorySearchTerm.toLowerCase()))
                    .map(cat => (
                      <div
                        key={cat}
                        className={`px-3 py-2.5 text-xs rounded-lg cursor-pointer transition-all flex items-center justify-between ${filterCategory === cat ? 'bg-primary/10 text-primary font-bold' : 'text-slate-600 hover:bg-slate-50 hover:text-primary'}`}
                        onClick={() => {
                          setFilterCategory(cat);
                          setShowCategoryDropdown(false);
                        }}
                      >
                        <span className="truncate">{cat}</span>
                        {filterCategory === cat && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                      </div>
                    ))
                  }
                  {uniqueCategories.filter(c => c.toLowerCase().includes(categorySearchTerm.toLowerCase())).length === 0 && (
                    <div className="px-3 py-10 text-center text-[10px] text-slate-400 italic">No categories match your search</div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="w-56 relative">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <FiBox size={16} />
            </div>
            <select
              className="w-full pl-10 pr-10 h-11 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none shadow-sm cursor-pointer hover:border-slate-300 transition-all"
              value={filterStock}
              onChange={e => setFilterStock(e.target.value)}
            >
              <option value="all">All Stock Status</option>
              <option value="low">Low Stock Alert</option>
              <option value="out">Out of Stock</option>
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <FiChevronDown size={16} />
            </div>
          </div>
        </div>
      </div>

      {/* Product List */}
      <div className="flex-1 overflow-hidden card border-0 shadow-lg flex flex-col">
        <div className="table-container flex-1 overflow-y-auto thin-scrollbar">
          <table className="table-modern">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Product Code</th>
                <th>Category</th>
                <th>Purity</th>
                <th>Base Touch</th>
                <th>HSN Code</th>
                <th>Stock Type</th>
                <th>GST %</th>
                <th>Unit Qty</th>
                {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <th className="text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td className="font-medium text-slate-700">
                    {product.name}
                  </td>
                  <td className="font-mono text-xs">{product.barcode || '-'}</td>
                  <td>
                    <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-semibold">
                      {product.category?.name || product.categoryName || 'Uncategorized'}
                    </span>
                  </td>
                  <td>
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                      style={{ backgroundColor: `var(--primary-light)`, color: theme.primaryColor }}
                    >
                      {product.purity || '-'}
                    </span>
                  </td>
                  <td className="font-bold text-slate-600">
                    {product.baseTouch !== null && product.baseTouch !== undefined ? `${product.baseTouch}%` : '-'}
                  </td>
                  <td className="text-slate-500 text-sm">{product.hsnCode || '-'}</td>
                  <td>
                    {!product.hasBarcode ? (
                      <span 
                        className="px-2 py-1 rounded text-[10px] font-bold border uppercase whitespace-nowrap"
                        style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor, borderColor: `${theme.primaryColor}30` }}
                      >
                        Non-Barcode
                      </span>
                    ) : product.isOldStock ? (
                      <span 
                        className="px-2 py-1 rounded text-[10px] font-bold border uppercase whitespace-nowrap"
                        style={{ backgroundColor: `${theme.secondaryColor}15`, color: theme.secondaryColor, borderColor: `${theme.secondaryColor}30` }}
                      >
                        Old Stock
                      </span>
                    ) : (
                      <span 
                        className="px-2 py-1 rounded text-[10px] font-bold border uppercase whitespace-nowrap"
                        style={{ backgroundColor: `${theme.primaryColor}10`, color: theme.primaryColor, borderColor: `${theme.primaryColor}20` }}
                      >
                        Barcode
                      </span>
                    )}
                  </td>
                  <td className="text-slate-500 text-sm">
                    {product.taxRate}%
                  </td>
                  <td className="font-bold text-slate-600">{product.unitQuantity || 1}</td>
                  {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleEdit(product)}
                          className="p-2 rounded-lg transition-colors"
                          style={{ color: theme.primaryColor }}
                        >
                          <FiEdit />
                        </button>
                        <button
                          onClick={() => handleDelete(product)}
                          className="p-2 hover:bg-red-50 rounded-lg text-red-500 transition-colors"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="7" className="text-center py-12 text-slate-400">
                    <FiBox size={40} className="mx-auto mb-2 opacity-20" />
                    No jewellery found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in run-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-none">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">{formData.id ? 'Edit Jewellery' : 'New Jewellery Piece'}</h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
              >
                <FiXCircle className="text-slate-400" size={24} />
              </button>
            </div>

            {/* Wizard Progress Indicator */}
            <div className="px-8 py-6 bg-slate-50/30 border-b border-slate-100 flex-none">
              <div className="flex items-center justify-between relative">
                {wizardSteps.map((step, index) => (
                  <div key={step} className="flex flex-col items-center relative z-10 flex-1">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${index <= currentStepIndex
                        ? 'text-white shadow-lg'
                        : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      style={index <= currentStepIndex ? { backgroundColor: theme.primaryColor, borderColor: theme.primaryColor } : {}}
                    >
                      {index < currentStepIndex ? <FiCheckCircle size={20} /> : <span className="font-black text-sm">{index + 1}</span>}
                    </div>
                    <span
                      className={`mt-2 text-[10px] font-black uppercase tracking-widest transition-colors ${index <= currentStepIndex ? '' : 'text-slate-400'}`}
                      style={index <= currentStepIndex ? { color: theme.primaryColor } : {}}
                    >
                      {step === 'specs' ? 'Specs' : step}
                    </span>
                  </div>
                ))}
                {/* Connection Lines */}
                <div className="absolute top-5 left-0 w-full h-0.5 bg-slate-100 -z-0">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${(currentStepIndex / (wizardSteps.length - 1)) * 100}%`,
                      backgroundColor: theme.primaryColor
                    }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
              <form id="productForm" onSubmit={handleSubmit} className="space-y-6">

                {/* GENERAL TAB */}
                {activeTab === 'general' && (
                  <div className="animate-in slide-in-from-right-4 duration-200 space-y-6">
                    <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
                        Basic Information
                      </h3>

                      <div className="space-y-4">

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                            <FiLayers /> Product Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            required
                            placeholder="e.g. Gold Ring"
                            className="w-full px-3 h-[42px] border border-slate-200 rounded-lg text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                              <FiHash /> Product Code
                            </label>
                            <input
                              placeholder="Auto-generated if empty"
                              className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                              value={formData.barcode}
                              onChange={e => setFormData({ ...formData, barcode: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                              <FiHash /> HSN Code
                            </label>
                            <input
                              placeholder="e.g. 7113"
                              className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                              value={formData.hsnCode}
                              onChange={e => setFormData({ ...formData, hsnCode: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                            <FiGrid /> Category <span className="text-red-500">*</span>
                          </label>
                          <div className="h-[38px]">
                            <SearchableSelect
                              options={categories.map(c => ({ value: c.id, label: c.name }))}
                              value={formData.categoryId}
                              onChange={(val) => {
                                const selectedCat = categories.find(c => c.id.toString() === val.toString());
                                setFormData({
                                  ...formData,
                                  categoryId: val,
                                  categoryName: selectedCat ? selectedCat.name : ''
                                });
                              }}
                              placeholder="Select Category"
                              className="w-full text-xs h-full"
                              fixed={true}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                            <FiBox /> Unit Quantity
                          </label>
                          <input
                            type="number"
                            className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                            value={formData.unitQuantity}
                            onChange={e => setFormData({ ...formData, unitQuantity: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* PRICING TAB */}
                {activeTab === 'pricing' && (
                  <div className="animate-in slide-in-from-right-4 duration-200 space-y-6">
                    <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
                        Tax & Pricing
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                            <FiPercent /> GST Rate (%)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="3.00"
                            className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                            value={formData.taxRate}
                            onChange={e => setFormData({ ...formData, taxRate: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SPECS TAB */}
                {activeTab === 'specs' && (
                  <div className="animate-in slide-in-from-right-4 duration-200 space-y-6">
                    <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
                        Product Specifications
                      </h3>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                              <FiLayers /> Purity
                            </label>
                            <SearchablePuritySelect
                              value={formData.purity}
                              onChange={(val) => setFormData({ ...formData, purity: val })}
                              placeholder="Select Purity"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                              <FiPercent /> Base Touch
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              placeholder="91.6"
                              className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                              value={formData.baseTouch}
                              onChange={e => setFormData({ ...formData, baseTouch: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-2">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Min Tag Weight</label>
                            <input
                              type="number"
                              step="0.001"
                              className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                              value={formData.minTagWeight}
                              onChange={e => setFormData({ ...formData, minTagWeight: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Max Tag Weight</label>
                            <input
                              type="number"
                              step="0.001"
                              className="w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                              value={formData.maxTagWeight}
                              onChange={e => setFormData({ ...formData, maxTagWeight: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SETTINGS TAB */}
                {activeTab === 'settings' && (
                  <div className="animate-in slide-in-from-right-4 duration-200 space-y-6">
                    <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
                        Configuration
                      </h3>
                      <div className="flex items-center gap-3 py-2 bg-white p-3 rounded-lg border border-slate-200 shadow-sm cursor-pointer" onClick={() => setFormData({ ...formData, hasBarcode: !formData.hasBarcode })}>
                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${!formData.hasBarcode ? 'border-transparent' : 'border-slate-300'}`} style={!formData.hasBarcode ? { backgroundColor: theme.primaryColor } : {}}>
                          {!formData.hasBarcode && <FiCheckCircle className="text-white text-xs" />}
                        </div>
                        <div>
                          <label className="text-sm font-bold text-slate-800 cursor-pointer block">Non-Barcode Stock</label>
                          <p className="text-xs text-slate-500">Enable this for items sold without unique barcodes (e.g. loose stones)</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 py-2 bg-white p-3 rounded-lg border border-slate-200 shadow-sm cursor-pointer mt-4" onClick={() => setFormData({ ...formData, isOldStock: !formData.isOldStock })}>
                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${formData.isOldStock ? 'border-transparent' : 'border-slate-300'}`} style={formData.isOldStock ? { backgroundColor: theme.primaryColor } : {}}>
                          {formData.isOldStock && <FiCheckCircle className="text-white text-xs" />}
                        </div>
                        <div>
                          <label className="text-sm font-bold text-slate-800 cursor-pointer block">Old Stock Item</label>
                          <p className="text-xs text-slate-500">Mark this item as old inventory for better categorization</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </form>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center gap-3 flex-none">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider text-slate-400 hover:bg-white hover:text-slate-600 transition-all border border-transparent hover:border-slate-200"
              >
                Cancel
              </button>

              <div className="flex-1"></div>

              {currentStepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-6 py-3 border-2 rounded-xl font-black transition-all uppercase tracking-widest text-[11px] flex items-center gap-2"
                  style={{ borderColor: theme.primaryColor, color: theme.primaryColor }}
                >
                  Back
                </button>
              )}

              {currentStepIndex < wizardSteps.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-8 py-3 text-white rounded-xl font-black transition-all shadow-lg hover:-translate-y-0.5 active:scale-95 uppercase tracking-widest text-[11px] flex items-center gap-2"
                  style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}30` }}
                >
                  Next Step
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  className="px-8 py-3 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center gap-2 text-xs uppercase tracking-wider"
                  style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}50` }}
                >
                  <FiCheckCircle size={16} /> {formData.id ? 'Update Piece' : 'Save Piece'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in duration-300">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6 text-red-500 border-4 border-white shadow-xl">
                <FiTrash2 size={32} />
              </div>
              <h3 className="text-2xl font-black mb-2 italic" style={{ color: theme.primaryColor }}>Confirm Deletion</h3>
              <p className="text-slate-500 mb-8 font-medium px-4">
                Are you sure you want to remove <span className="text-slate-800 font-bold">"{productToDelete?.name}"</span>?
                This action is permanent and cannot be undone.
              </p>

              <div className="flex gap-4">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-4 font-bold rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2"
                  style={{ backgroundColor: `var(--primary-light)`, color: theme.primaryColor }}
                >
                  Stay Safe
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 py-4 bg-red-500 text-white font-bold rounded-2xl shadow-lg shadow-red-200 hover:bg-red-600 transition-all active:scale-95"
                >
                  Delete Piece
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
