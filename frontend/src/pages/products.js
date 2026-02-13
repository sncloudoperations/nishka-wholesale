import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiPrinter, FiSearch, FiEdit, FiTrash2, FiBox, FiChevronDown } from 'react-icons/fi';
import Barcode from 'react-barcode';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';

export default function Products() {
  const { theme } = useTheme();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [formData, setFormData] = useState({
    name: '', category: '', categoryId: '', price: '0', costPrice: '0',
    taxRate: '0', taxType: 'none', hsnCode: '',
    barcode: '', hasBarcode: true,
    baseTouch: '0', unitQuantity: '1',
    minTagWeight: '0', maxTagWeight: '0'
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
      const branchId = storedUser ? JSON.parse(storedUser).branchId : null;
      const [prodRes, compRes, catRes] = await Promise.all([
        api.get('/products', { params: { branchId } }),
        api.get('/company'),
        api.get('/categories')
      ]);
      setProducts(prodRes.data);
      setCompanyProfile(compRes.data);
      setCategories(catRes.data);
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
      maxTagWeight: product.maxTagWeight || 0
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const storedUser = localStorage.getItem('user');
      const branchId = storedUser ? JSON.parse(storedUser).branchId : null;
      const payload = { ...formData, branchId };

      if (formData.id) {
        await api.put(`/products/${formData.id}`, payload);
      } else {
        await api.post('/products', payload);
      }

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
      fetchProducts();
      toast.success('Product removed successfully');
    } catch (err) {
      toast.error('Failed to delete product');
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
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 italic">Jewellery Master</h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">Manage your premium jewellery inventory</p>
        </div>
        <button
          className="btn text-white shadow-lg transition-transform active:scale-95"
          style={{ backgroundColor: theme.primaryColor }}
          onClick={() => {
            setFormData({
              name: '', category: '', categoryId: '', price: '0', costPrice: '0',
              taxRate: '0', taxType: 'none', hsnCode: '',
              barcode: '', hasBarcode: true,
              baseTouch: '0', unitQuantity: '1', purity: ''
            });
            setShowModal(true);
          }}
        >
          <FiPlus className="text-lg" /> Create Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search products..."
            className="input pl-10 h-11 w-72"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="relative w-64">
          <button
            className="input w-full h-11 flex items-center justify-between text-left bg-white focus:ring-2 focus:ring-primary/20"
            onClick={() => {
              setShowCategoryDropdown(!showCategoryDropdown);
              setCategorySearchTerm('');
            }}
          >
            <span className="truncate">{filterCategory || "All Categories"}</span>
            <FiChevronDown className={`transition-transform duration-200 ${showCategoryDropdown ? 'rotate-180' : ''} text-slate-400`} />
          </button>

          {showCategoryDropdown && (
            <div className="absolute top-full left-0 w-full bg-white border border-slate-200 rounded-lg shadow-xl mt-1 z-50 max-h-60 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
              <div className="p-2 border-b border-slate-50">
                <input
                  autoFocus
                  placeholder="Search..."
                  className="w-full text-sm p-2 bg-slate-50 rounded-md border border-transparent focus:bg-white focus:border-primary/20 outline-none transition-all placeholder:text-slate-400"
                  value={categorySearchTerm}
                  onChange={e => setCategorySearchTerm(e.target.value)}
                  onClick={e => e.stopPropagation()}
                />
              </div>
              <div className="overflow-y-auto flex-1 p-1 custom-scrollbar">
                <div
                  className={`px-3 py-2 text-sm rounded-md cursor-pointer transition-colors ${filterCategory === '' ? 'bg-primary/10 text-primary font-bold' : 'text-slate-700 hover:bg-slate-50'}`}
                  onClick={() => {
                    setFilterCategory('');
                    setShowCategoryDropdown(false);
                  }}
                >
                  All Categories
                </div>
                {uniqueCategories
                  .filter(c => c.toLowerCase().includes(categorySearchTerm.toLowerCase()))
                  .map(cat => (
                    <div
                      key={cat}
                      className={`px-3 py-2 text-sm rounded-md cursor-pointer transition-colors ${filterCategory === cat ? 'bg-primary/10 text-primary font-bold' : 'text-slate-700 hover:bg-slate-50'}`}
                      onClick={() => {
                        setFilterCategory(cat);
                        setShowCategoryDropdown(false);
                      }}
                    >
                      {cat}
                    </div>
                  ))
                }
                {uniqueCategories.filter(c => c.toLowerCase().includes(categorySearchTerm.toLowerCase())).length === 0 && (
                  <div className="px-3 py-8 text-center text-xs text-slate-400 italic">No categories found</div>
                )}
              </div>
            </div>
          )}
        </div>

        <select className="input w-56 h-11" value={filterStock} onChange={e => setFilterStock(e.target.value)}>
          <option value="all">All Stock Status</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
      </div>

      {/* Product List */}
      <div className="card border-0 shadow-lg">
        <div className="table-container">
          <table className="table-modern">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Product Code</th>
                <th>Category</th>
                <th>Purity</th>
                <th>Base Touch</th>
                <th>HSN Code</th>
                <th>GST %</th>
                <th>Unit Qty</th>
                <th className="text-right">Actions</th>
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
                  <td className="text-slate-500 text-sm">
                    {product.taxRate}%
                  </td>
                  <td className="font-bold text-slate-600">{product.unitQuantity || 1}</td>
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">{formData.id ? 'Edit Jewellery' : 'New Jewellery Piece'}</h2>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-colors">&times;</button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Product name</label>
                <input
                  required
                  className="input w-full p-2 bg-slate-50 border rounded-lg focus:bg-white"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Product Code</label>
                <input
                  className="input w-full p-2 bg-slate-50 border rounded-lg focus:bg-white"
                  value={formData.barcode}
                  onChange={e => setFormData({ ...formData, barcode: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Category Name</label>
                <select
                  required
                  className="input w-full p-2 bg-slate-50 border rounded-lg"
                  value={formData.categoryId}
                  onChange={e => {
                    const selectedCat = categories.find(c => c.id.toString() === e.target.value);
                    setFormData({
                      ...formData,
                      categoryId: e.target.value,
                      categoryName: selectedCat ? selectedCat.name : ''
                    });
                  }}
                >
                  <option value="">Select Category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">GST %</label>
                <input
                  type="number"
                  step="0.01"
                  className="input w-full p-2 bg-slate-50 border rounded-lg"
                  value={formData.taxRate}
                  onChange={e => setFormData({ ...formData, taxRate: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Base Touch</label>
                <input
                  type="number"
                  step="0.01"
                  className="input w-full p-2 bg-slate-50 border rounded-lg"
                  value={formData.baseTouch}
                  onChange={e => setFormData({ ...formData, baseTouch: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Purity</label>
                <select
                  className="input w-full p-2 bg-slate-50 border rounded-lg"
                  value={formData.purity}
                  onChange={e => setFormData({ ...formData, purity: e.target.value })}
                >
                  <option value="">Select Purity</option>
                  <option value="24K">24K</option>
                  <option value="22K">22K</option>
                  <option value="18K">18K</option>
                  <option value="14K">14K</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">HSN Code</label>
                <input
                  className="input w-full p-2 bg-slate-50 border rounded-lg focus:bg-white"
                  value={formData.hsnCode}
                  onChange={e => setFormData({ ...formData, hsnCode: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Unit Quantity</label>
                <input
                  type="number"
                  className="input w-full p-2 bg-slate-50 border rounded-lg"
                  value={formData.unitQuantity}
                  onChange={e => setFormData({ ...formData, unitQuantity: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Min Tag Weight</label>
                  <input
                    type="number"
                    step="0.001"
                    className="input w-full p-2 bg-slate-50 border rounded-lg"
                    value={formData.minTagWeight}
                    onChange={e => setFormData({ ...formData, minTagWeight: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Max Tag Weight</label>
                  <input
                    type="number"
                    step="0.001"
                    className="input w-full p-2 bg-slate-50 border rounded-lg"
                    value={formData.maxTagWeight}
                    onChange={e => setFormData({ ...formData, maxTagWeight: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  id="nonBarcode"
                  className="w-4 h-4 text-primary rounded border-slate-300 focus:ring-primary"
                  checked={!formData.hasBarcode}
                  onChange={e => setFormData({ ...formData, hasBarcode: !e.target.checked })}
                />
                <label htmlFor="nonBarcode" className="text-sm font-bold text-primary uppercase select-none cursor-pointer">Non Barcode Stock</label>
              </div>

              <div className="flex justify-center pt-6">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-4 bg-[#013547] text-white font-bold rounded-xl shadow-lg transition-all active:scale-95"
                >
                  <FiPlus className="text-xl border-2 rounded-full" /> Create Product
                </button>
              </div>
            </form>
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
