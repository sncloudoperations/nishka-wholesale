import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import { QRCodeSVG } from 'qrcode.react';
import {
    FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers,
    FiPercent, FiHash, FiImage, FiCheckCircle, FiXCircle, FiGrid, FiDownload,
    FiList, FiMaximize2, FiX, FiShare2, FiMessageSquare, FiUser, FiChevronDown
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import { useCart } from '@/context/CartContext';
import { FiShoppingCart } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import MultiSearchableSelect from '@/components/MultiSearchableSelect';
import { showDeleteConfirm, showSuccess, showError } from '@/utils/sweetAlert';

export default function ModelMaster() {
    const { theme } = useTheme();
    const { addToCart, cartItems } = useCart();
    const router = useRouter();
    const [models, setModels] = useState([]);
    const [categories, setCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [filteredSubCategories, setFilteredSubCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [branches, setBranches] = useState([]); // Add branches state
    const [user, setUser] = useState(null); // Add user state
    const isStaff = user?.role?.toLowerCase() === 'staff';
    const [products, setProducts] = useState([]); // New Product state
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('grid'); // 'list' | 'grid'
    const [zoomImage, setZoomImage] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingModel, setEditingModel] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const fileInputRef = useRef(null);
    const [shareModel, setShareModel] = useState(null);
    const [sharePhone, setSharePhone] = useState('');
    const [chatShareModel, setChatShareModel] = useState(null);
    const [chatUsers, setChatUsers] = useState([]);
    const [chatSearch, setChatSearch] = useState('');
    const [isSendingChat, setIsSendingChat] = useState(false);
    const [selectedChatUser, setSelectedChatUser] = useState(null);
    const [activeTab, setActiveTab] = useState('general'); // 'general', 'pricing', 'specs', 'image'
    const [selectedStockModel, setSelectedStockModel] = useState(null);
    const [expandedModels, setExpandedModels] = useState(new Set());
    const [expandedStockBranches, setExpandedStockBranches] = useState(new Set());

    const toggleExpand = (modelId) => {
        setExpandedModels(prev => {
            const next = new Set(prev);
            if (next.has(modelId)) next.delete(modelId);
            else next.add(modelId);
            return next;
        });
    };

    const toggleStockBranch = (branchId) => {
        setExpandedStockBranches(prev => {
            const next = new Set(prev);
            if (next.has(branchId)) next.delete(branchId);
            else next.add(branchId);
            return next;
        });
    };

    const [formData, setFormData] = useState({
        name: '',
        touchPercent: '',
        touchCode: '',
        categoryId: '',
        subCategoryId: '',
        brandId: '',
        brandId: '',
        productIds: [], // New productIds array
        isActive: true,
        image: null,
        minTagWeight: '',
        maxTagWeight: '',
        size: '',
        makingChargePercent: '',
        makingChargePerGram: '',
        makingChargePerGram: '',
        makingChargeFixed: '',
        mrpRate: '',
        isMrpTaxInclusive: true,
        useTouchCalculation: true,
        allowedBranchIds: [] // New allowed branches
    });

    const fetchModels = async () => {
        try {
            const branchId = localStorage.getItem('branchId');
            const { data } = await api.get(`/model-masters${branchId ? `?branchId=${branchId}` : ''}`);
            setModels(data);
        } catch (error) {
            toast.error('Failed to fetch models');
        } finally {
            setLoading(false);
        }
    };

    // New Function to Fetch Products
    const fetchProducts = async () => {
        try {
            const branchId = localStorage.getItem('branchId');
            const { data } = await api.get(`/products${branchId ? `?branchId=${branchId}` : ''}`);
            setProducts(data);
        } catch (error) {
            console.error('Failed to fetch products');
        }
    };

    const fetchCategories = async () => {
        try {
            const { data } = await api.get('/categories');
            setCategories(data);
        } catch (error) {
            toast.error('Failed to fetch categories');
        }
    };

    const fetchBrands = async () => {
        try {
            const { data } = await api.get('/brands');
            setBrands(data);
        } catch (error) {
            console.error('Failed to fetch brands');
        }
    };

    const fetchSubCategories = async () => {
        try {
            const { data } = await api.get('/sub-categories');
            setSubCategories(data);
        } catch (error) {
            console.error('Failed to fetch sub-categories');
        }
    };

    useEffect(() => {
        fetchModels();
        fetchCategories();
        fetchBrands();
        fetchSubCategories();
        fetchProducts(); // Fetch on load

        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));

        api.get('/branches').then(res => setBranches(res.data)).catch(err => console.error(err));
    }, []);

    // Handle Deep Linking via ID Query Parameter
    useEffect(() => {
        if (router.query.id && models.length > 0) {
            const model = models.find(m => m.id.toString() === router.query.id.toString());
            if (model) {
                handleEdit(model);
                // Clear the query param to avoid re-opening on manual refreshes if desired, 
                // but usually, it's fine to keep it.
            }
        }
    }, [router.query.id, models]);

    useEffect(() => {
        if (formData.categoryId) {
            const filtered = subCategories.filter(sc => sc.categoryId === parseInt(formData.categoryId));
            setFilteredSubCategories(filtered);
        } else {
            setFilteredSubCategories([]);
        }
    }, [formData.categoryId, subCategories]);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFormData({ ...formData, image: file });
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            designCode: '',
            touchPercent: '',
            touchCode: '',
            categoryId: '',
            isActive: true,
            image: null,
            minTagWeight: '',
            categoryId: '',
            brandId: '',
            isActive: true,
            image: null,
            minTagWeight: '',
            maxTagWeight: '',
            size: '',
            makingChargePercent: '',
            makingChargePerGram: '',
            makingChargeFixed: '',
            mrpRate: '',
            isMrpTaxInclusive: true,
            useTouchCalculation: true,
            allowedBranchIds: []
        });
        setImagePreview(null);
        setEditingModel(null);
        setActiveTab('general');
        setDesignCodeMode('auto');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const branchId = localStorage.getItem('branchId');

        if (!formData.categoryId) {
            return toast.error('Please select a category');
        }

        // Duplication Check
        const isDuplicate = models.some(m =>
            m.designCode === formData.designCode &&
            (!editingModel || m.id !== editingModel.id)
        );

        if (isDuplicate) {
            return toast.error('Design Code already exists! Please use a unique code.');
        }

        const data = new FormData();
        data.append('name', formData.name);
        data.append('designCode', formData.designCode);
        data.append('touchPercent', formData.touchPercent);
        data.append('touchCode', formData.touchCode);
        data.append('categoryId', formData.categoryId);
        data.append('isActive', formData.isActive);
        data.append('minTagWeight', formData.minTagWeight || '0');
        data.append('maxTagWeight', formData.maxTagWeight || '0');
        data.append('size', formData.size || '');
        if (formData.brandId) data.append('brandId', formData.brandId);
        if (formData.brandId) data.append('brandId', formData.brandId);
        if (formData.productIds && formData.productIds.length > 0) {
            data.append('productIds', JSON.stringify(formData.productIds));
        }
        if (branchId) data.append('branchId', branchId);
        if (formData.image) data.append('image', formData.image);
        if (formData.allowedBranchIds && formData.allowedBranchIds.length > 0) {
            data.append('allowedBranchIds', JSON.stringify(formData.allowedBranchIds));
        }

        // New Fields
        data.append('makingChargePercent', formData.makingChargePercent || '0');
        data.append('makingChargePerGram', formData.makingChargePerGram || '0');
        data.append('makingChargeFixed', formData.makingChargeFixed || '0');
        data.append('mrpRate', formData.mrpRate || '0');
        data.append('isMrpTaxInclusive', formData.isMrpTaxInclusive);
        data.append('useTouchCalculation', formData.useTouchCalculation);

        try {
            if (editingModel) {
                await api.put(`/model-masters/${editingModel.id}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.success('Model updated successfully');
            } else {
                await api.post('/model-masters', data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.success('Model created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchModels();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Operation failed');
        }
    };

    const handleEdit = (model) => {
        setEditingModel(model);
        setFormData({
            name: model.name,
            designCode: model.designCode || '',
            touchPercent: model.touchPercent,
            touchCode: model.touchCode || '',
            categoryId: model.categoryId.toString(),
            subCategoryId: model.subCategoryId ? model.subCategoryId.toString() : '',
            brandId: model.brandId ? model.brandId.toString() : '',
            brandId: model.brandId ? model.brandId.toString() : '',
            productIds: model.products ? model.products.map(p => p.id) : [], // Populate productIds
            isActive: model.isActive,
            image: null,
            minTagWeight: model.minTagWeight || '',
            maxTagWeight: model.maxTagWeight || '',
            size: model.size || '',
            makingChargePercent: model.makingChargePercent || '',
            makingChargePerGram: model.makingChargePerGram || '',
            makingChargeFixed: model.makingChargeFixed || '',
            mrpRate: model.mrpRate || '',
            makingChargePerGram: model.makingChargePerGram || '',
            makingChargeFixed: model.makingChargeFixed || '',
            mrpRate: model.mrpRate || '',
            isMrpTaxInclusive: model.isMrpTaxInclusive,
            useTouchCalculation: model.useTouchCalculation !== false,
            branchId: model.branchId ? model.branchId.toString() : '', // Populate branch
            allowedBranchIds: model.allowedBranches ? model.allowedBranches.map(b => b.id) : [] // Load allowed branches
        });
        setDesignCodeMode('manual');
        setImagePreview(model.imageUrl ? `${getServerUrl()}${model.imageUrl}` : null);
        setIsModalOpen(true);
    };

    const handleDelete = async (model) => {
        const result = await showDeleteConfirm();
        if (result.isConfirmed) {
            try {
                await api.delete(`/model-masters/${model.id}`);
                showSuccess('Deleted!', 'Model deleted successfully');
                fetchModels();
            } catch (error) {
                showError('Error!', 'Failed to delete model');
            }
        }
    };

    const toggleActive = async (model) => {
        try {
            await api.put(`/model-masters/${model.id}`, { isActive: !model.isActive });
            fetchModels();
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const handleTouchChange = (val) => {
        const touch = parseFloat(val);
        let calculatedCode = formData.touchCode;

        if (!isNaN(touch)) {
            // Logic: 90.5 -> #090500 (multiply by 1000 and pad to 6 digits)
            calculatedCode = '#' + Math.round(touch * 1000).toString().padStart(6, '0');
        }

        setFormData({
            ...formData,
            touchPercent: val,
            touchCode: calculatedCode
        });
    };

    const handleShareClick = (model) => {
        setShareModel(model);
        setSharePhone('');
    };

    const handleShareSubmit = (e) => {
        e.preventDefault();
        if (!sharePhone) return toast.error('Please enter a phone number');

        const text = `*Model Details*\n\n` +
            `*Name:* ${shareModel.name}\n` +
            `*Design Code:* ${shareModel.designCode || '-'}\n` +
            `*Touch:* ${parseFloat(shareModel.touchPercent).toFixed(2)}%\n` +
            `*Category:* ${shareModel.category?.name || 'Uncategorized'}\n` +
            `*Touch Code:* ${shareModel.touchCode || '-'}`;

        const url = `https://wa.me/${sharePhone}?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
        setShareModel(null);
    };

    const fetchChatUsers = async () => {
        try {
            const { data } = await api.get('/chat/conversations');
            setChatUsers(data);
        } catch (error) {
            console.error(error);
        }
    };

    const handleChatShareClick = (model) => {
        setChatShareModel(model);
        setSelectedChatUser(null);
        setChatSearch('');
        fetchChatUsers();
    };

    const handleSendToChat = async () => {
        if (!selectedChatUser) return toast.error('Please select a user');
        setIsSendingChat(true);
        try {
            const text = `*Model Shared*\n` +
                `Name: ${chatShareModel.name}\n` +
                `Code: ${chatShareModel.designCode || '-'}\n` +
                `Touch: ${parseFloat(chatShareModel.touchPercent).toFixed(2)}%\n` +
                `Category: ${chatShareModel.category?.name || 'Uncategorized'}`;

            const formData = new FormData();
            formData.append('receiverId', selectedChatUser.id);
            formData.append('message', text);

            if (chatShareModel.imageUrl) {
                const imgUrl = `${getServerUrl()}${chatShareModel.imageUrl}`;
                const res = await fetch(imgUrl);
                const blob = await res.blob();
                const file = new File([blob], "model.jpg", { type: blob.type });
                formData.append('attachment', file);
            }

            await api.post('/chat/messages', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            toast.success(`Sent to ${selectedChatUser.name || selectedChatUser.username}`);
            setChatShareModel(null);

            // Open Chat Sidebar
            const event = new CustomEvent('open-chat', { detail: { userId: selectedChatUser.id } });
            window.dispatchEvent(event);
        } catch (error) {
            toast.error('Failed to send');
        } finally {
            setIsSendingChat(false);
        }
    };

    const handleExport = () => {
        const csvContent = [
            ['#', 'Model Name', 'Touch %', 'Category', 'Touch Code', 'Active'],
            ...filteredModels.map((m, i) => [
                i + 1,
                m.name,
                parseFloat(m.touchPercent).toFixed(2),
                m.category?.name || 'Uncategorized',
                m.touchCode || '-',
                m.isActive ? 'YES' : 'NO'
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'model-master.csv';
        a.click();
    };

    const filteredModels = models.filter(m =>
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.category?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.touchCode?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const [designCodeMode, setDesignCodeMode] = useState('auto'); // 'auto' | 'manual'

    const generateDesignCode = () => {
        const random = Math.floor(100000 + Math.random() * 900000);
        return `MOD-${random}`;
    };

    const handleDesignCodeModeChange = (mode) => {
        setDesignCodeMode(mode);
        if (mode === 'auto' && !formData.designCode) {
            setFormData(prev => ({ ...prev, designCode: generateDesignCode() }));
        } else if (mode === 'manual') {
            setFormData(prev => ({ ...prev, designCode: '' }));
        }
    };

    const ImageMagnifier = ({ src }) => {
        const [showMagnifier, setShowMagnifier] = useState(false);
        const [magnifierData, setMagnifierData] = useState({
            x: 0,
            y: 0,
            imgWidth: 0,
            imgHeight: 0
        });

        const handleMouseEnter = (e) => {
            setShowMagnifier(true);
        };

        const handleMouseLeave = () => {
            setShowMagnifier(false);
        };

        const handleMouseMove = (e) => {
            const el = e.currentTarget;
            const img = el.querySelector('img');
            if (!img) return;

            const { top, left, width, height } = img.getBoundingClientRect();

            // Calculate cursor position relative to the image
            const x = e.clientX - left;
            const y = e.clientY - top;

            setMagnifierData({
                x,
                y,
                imgWidth: width,
                imgHeight: height
            });
        };

        const zoomLevel = 2.5;
        const magnifierSize = 200;

        return (
            <div
                className="relative inline-block cursor-none"
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                onMouseMove={handleMouseMove}
            >
                <img
                    src={src}
                    alt="Zoom"
                    className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl block"
                />
                {showMagnifier && (
                    <div
                        style={{
                            position: "absolute",
                            pointerEvents: "none",
                            height: `${magnifierSize}px`,
                            width: `${magnifierSize}px`,
                            // Center the magnifier on the cursor position (relative to image)
                            left: `${magnifierData.x - magnifierSize / 2}px`,
                            top: `${magnifierData.y - magnifierSize / 2}px`,
                            opacity: "1",
                            border: "2px solid white",
                            backgroundColor: "white",
                            backgroundImage: `url('${src}')`,
                            backgroundRepeat: "no-repeat",

                            // Size of the background image should be ImageSize * ZoomLevel
                            backgroundSize: `${magnifierData.imgWidth * zoomLevel}px ${magnifierData.imgHeight * zoomLevel}px`,

                            // Position calculation to align magnified part with cursor
                            backgroundPositionX: `${magnifierSize / 2 - magnifierData.x * zoomLevel}px`,
                            backgroundPositionY: `${magnifierSize / 2 - magnifierData.y * zoomLevel}px`,

                            borderRadius: "50%",
                            boxShadow: "0 0 10px rgba(0,0,0,0.5)",
                            zIndex: 50
                        }}
                    />
                )}
            </div>
        );
    };

    return (
        <div className="p-6 max-w-[1600px] mx-auto">
            {/* Header Area */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-xl font-bold text-slate-800">Model Master</h1>
                    <p className="text-slate-500 text-[11px] mt-1">{filteredModels.length} models tracked</p>
                </div>
                <div className="flex gap-3">
                    {/* View Toggles */}
                    <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 h-[42px] items-center">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-white shadow' : 'text-slate-500 hover:text-slate-700'}`}
                            style={viewMode === 'list' ? { color: theme.primaryColor } : {}}
                            title="List View"
                        >
                            <FiList size={20} />
                        </button>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white shadow' : 'text-slate-500 hover:text-slate-700'}`}
                            style={viewMode === 'grid' ? { color: theme.primaryColor } : {}}
                            title="Grid View"
                        >
                            <FiGrid size={20} />
                        </button>
                    </div>

                    <button
                        onClick={handleExport}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-[13px] flex items-center gap-2 hover:bg-slate-50 transition-all h-[42px]"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                    {/* Total Stock Summary Label */}
                    <div className="flex bg-slate-100 px-3 rounded-lg border border-slate-200 h-[42px] items-center gap-2">
                        <span className="text-[10px] font-black uppercase text-slate-400">Inventory</span>
                        <span className="text-sm font-black text-slate-800" style={{ color: theme.primaryColor }}>
                            {filteredModels.reduce((sum, m) => sum + (m.totalQuantity || 0), 0)} PCS
                        </span>
                    </div>
                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && !isStaff && (
                        <button
                            onClick={() => {
                                resetForm();
                                setDesignCodeMode('auto');
                                setFormData(prev => ({ ...prev, designCode: generateDesignCode(), branchId: user.branchType === 'HEAD_OFFICE' ? '' : user.branchId }));
                                setIsModalOpen(true);
                            }}
                            className="text-white px-5 py-2 rounded-lg font-semibold text-[13px] flex items-center gap-2 hover:opacity-90 transition-all shadow-sm"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiPlus size={16} /> Add Model
                        </button>
                    )}
                </div>
            </div>

            {/* Search Bar */}
            <div className="mb-4">
                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search models, categories, or codes..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:border-transparent"
                        style={{ '--tw-ring-color': theme.primaryColor }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Model Grid Table */}
            {
                loading ? (
                    <div className="text-center py-12 text-slate-400 font-medium">Loading models...</div>
                ) : (
                    viewMode === 'list' ? (
                        <div className="card shadow-md border border-slate-200 overflow-hidden">
                            <div className="table-container">
                                <table className="table-modern">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '5%' }}>#</th>
                                            <th style={{ width: '20%' }}>Model Name</th>
                                            <th style={{ width: '10%' }}>Size</th>
                                            <th style={{ width: '15%' }}>Design Code</th>
                                            <th style={{ width: '10%' }}>Touch %</th>
                                            <th style={{ width: '20%' }}>Category</th>
                                            <th style={{ width: '10%' }}>Touch Code</th>
                                            <th className="text-center" style={{ width: '5%' }}>Status</th>
                                            <th className="text-center" style={{ width: '10%' }}>Stock</th>
                                            <th className="text-center" style={{ width: '10%' }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredModels.length === 0 ? (
                                            <tr>
                                                <td colSpan="8" className="text-center py-12 text-slate-400 font-bold uppercase tracking-widest italic">
                                                    No models found
                                                </td>
                                            </tr>
                                        ) : (
                                            <React.Fragment key={model.id}>
                                                <tr className="hover:bg-slate-50 transition-colors">
                                                    <td className="text-slate-500 font-medium text-[11px]">{index + 1}</td>
                                                    <td className="font-bold text-slate-800 text-sm">
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); toggleExpand(model.id); }}
                                                                className={`p-1 hover:bg-slate-200 rounded transition-all ${expandedModels.has(model.id) ? 'rotate-180' : ''}`}
                                                                style={{ color: theme.primaryColor }}
                                                            >
                                                                <FiChevronDown size={14} />
                                                            </button>
                                                            <div
                                                                className="w-9 h-9 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center text-slate-400 border border-slate-200/50 cursor-pointer transition-colors"
                                                                style={{ borderColor: model.imageUrl ? theme.primaryColor + '40' : undefined }}
                                                                onClick={() => model.imageUrl && setZoomImage(`${getServerUrl()}${model.imageUrl}`)}
                                                            >
                                                                {model.imageUrl ? (
                                                                    <img src={`${getServerUrl()}${model.imageUrl}`} alt={model.name} className="w-full h-full object-cover" />
                                                                ) : (
                                                                    <FiLayers size={16} />
                                                                )}
                                                            </div>
                                                            {model.name}
                                                        </div>
                                                    </td>
                                                    <td className="font-medium text-slate-700">{model.size || '-'}</td>
                                                    <td className="font-mono font-bold" style={{ color: theme.secondaryColor }}>{model.designCode || '-'}</td>
                                                    <td className="font-bold" style={{ color: theme.primaryColor }}>
                                                        {parseFloat(model.touchPercent).toFixed(2)}%
                                                    </td>
                                                    <td>
                                                        <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold uppercase border border-slate-200">
                                                            {model.category?.name || 'Uncategorized'}
                                                        </span>
                                                    </td>
                                                    <td className="font-mono text-slate-600 font-semibold tracking-wider text-xs">
                                                        {model.touchCode || '-'}
                                                    </td>
                                                    <td className="text-center">
                                                        <div className="flex justify-center">
                                                            <button
                                                                disabled={isStaff}
                                                                onClick={() => toggleActive(model)}
                                                                className={`relative inline-flex h-4 w-7 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${model.isActive ? 'bg-green-500' : 'bg-slate-300'} ${isStaff ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                                                            >
                                                                <span
                                                                    className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${model.isActive ? 'translate-x-3' : 'translate-x-0'}`}
                                                                />
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td className="text-center">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); setSelectedStockModel(model); }}
                                                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs font-black transition-all"
                                                            style={{ color: theme.primaryColor }}
                                                        >
                                                            {model.totalQuantity || 0}
                                                        </button>
                                                    </td>
                                                    <td className="text-center">
                                                        <div className="flex items-center justify-center gap-2">
                                                            <button
                                                                onClick={() => handleEdit(model)}
                                                                className="p-1.5 hover:bg-slate-100 rounded transition-colors"
                                                                style={{ color: theme.secondaryColor }}
                                                                title={isStaff ? "View Details" : "Edit"}
                                                            >
                                                                {isStaff ? <FiLayers size={16} /> : <FiEdit2 size={16} />}
                                                            </button>
                                                            {!isStaff && (
                                                                <button
                                                                    onClick={() => handleDelete(model)}
                                                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                                                    title="Delete"
                                                                >
                                                                    <FiTrash2 size={16} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                                {/* Expanded Price Row */}
                                                {expandedModels.has(model.id) && (
                                                    <tr className="bg-slate-50/50 border-b border-slate-100">
                                                        <td colSpan="10" className="px-12 py-3">
                                                            <div className="flex items-center gap-8 animate-in slide-in-from-left-2 duration-300">
                                                                <div className="flex flex-col">
                                                                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Making Charges</span>
                                                                    <div className="flex gap-4">
                                                                        {parseFloat(model.makingChargePercent) > 0 && <span className="text-xs font-black text-slate-700 bg-white px-2 py-1 rounded border border-slate-100">{model.makingChargePercent}% Rate</span>}
                                                                        {parseFloat(model.makingChargePerGram) > 0 && <span className="text-xs font-black text-slate-700 bg-white px-2 py-1 rounded border border-slate-100">₹{model.makingChargePerGram}/g</span>}
                                                                        {parseFloat(model.makingChargeFixed) > 0 && <span className="text-xs font-black text-slate-700 bg-white px-2 py-1 rounded border border-slate-100">₹{model.makingChargeFixed} Fixed</span>}
                                                                        {!parseFloat(model.makingChargePercent) && !parseFloat(model.makingChargePerGram) && !parseFloat(model.makingChargeFixed) &&
                                                                            <span className="text-xs font-bold text-slate-300 italic">No charges defined</span>
                                                                        }
                                                                    </div>
                                                                </div>
                                                                <div className="h-8 w-px bg-slate-200"></div>
                                                                <div className="flex flex-col">
                                                                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">MRP Specs</span>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-sm font-black text-slate-900">₹{model.mrpRate || 0}</span>
                                                                        <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-1.5 py-0.5 rounded">
                                                                            {model.isMrpTaxInclusive ? 'Tax Incl' : 'Tax Excl'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <div className="ml-auto flex items-center gap-3">
                                                                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Pricing Logic</span>
                                                                    <div className={`px-2 py-1 rounded-md text-[10px] font-black uppercase ${model.useTouchCalculation ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'}`}>
                                                                        {model.useTouchCalculation ? 'Touch Calculation Active' : 'Standard Pricing'}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Summary Footer */}
                            <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-between items-center">
                                <div className="text-sm text-slate-600 font-medium">
                                    Showing <span className="font-bold text-slate-800">{filteredModels.length}</span> models
                                </div>
                                <div className="text-sm text-slate-500 italic">
                                    * Touch percentages are normalized to base 100
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                            {filteredModels.map(model => (
                                <div key={model.id} className="card hover:shadow-lg transition-all group duration-300 flex flex-col">
                                    {/* Image Area */}
                                    <div className="relative aspect-square bg-slate-100 border-b border-slate-100 rounded-t-2xl overflow-hidden group/image">
                                        {model.imageUrl ? (
                                            <img
                                                src={`${getServerUrl()}${model.imageUrl}`}
                                                alt={model.name}
                                                className="w-full h-full object-cover transition-transform duration-500 group-hover/image:scale-110"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                                                <FiLayers size={48} />
                                            </div>
                                        )}
                                        {/* Zoom Button Overlay */}
                                        {model.imageUrl && (
                                            <button
                                                onClick={() => setZoomImage(`${getServerUrl()}${model.imageUrl}`)}
                                                className="absolute inset-0 bg-black/40 opacity-0 group-hover/image:opacity-100 flex items-center justify-center text-white transition-opacity"
                                            >
                                                <FiMaximize2 size={32} />
                                            </button>
                                        )}

                                        {/* QR Code & Share Overlay */}
                                        <div className="absolute bottom-2 left-2 flex gap-2 items-end z-10 transition-all duration-300 translate-y-2 opacity-0 group-hover/image:translate-y-0 group-hover/image:opacity-100">
                                            <div className="bg-white p-1 rounded-lg shadow-lg">
                                                <QRCodeSVG
                                                    value={model.designCode || model.name}
                                                    size={48}
                                                    level="L"
                                                    includeMargin={false}
                                                />
                                            </div>
                                        </div>

                                        <button
                                            onClick={() => handleShareClick(model)}
                                            className="absolute top-2 left-2 z-10 bg-white/90 p-2 rounded-full shadow-lg text-green-600 hover:bg-green-500 hover:text-white transition-all duration-300 -translate-y-2 opacity-0 group-hover/image:translate-y-0 group-hover/image:opacity-100"
                                            title="Share via WhatsApp"
                                        >
                                            <FiShare2 size={18} />
                                        </button>

                                        <button
                                            onClick={() => handleChatShareClick(model)}
                                            className="absolute top-12 left-2 z-10 bg-white/90 p-2 rounded-full shadow-lg transition-all duration-300 -translate-y-2 opacity-0 group-hover/image:translate-y-0 group-hover/image:opacity-100"
                                            title="Share via Internal Chat"
                                            style={{ color: theme.primaryColor }}
                                        >
                                            <FiMessageSquare size={18} />
                                        </button>

                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                addToCart(model);
                                            }}
                                            className="absolute top-2 left-12 z-10 bg-white/90 p-2 rounded-full shadow-lg transition-all duration-300 -translate-y-2 opacity-0 group-hover/image:translate-y-0 group-hover/image:opacity-100"
                                            title="Add to OMS Cart"
                                            style={{ color: theme.secondaryColor }}
                                        >
                                            <FiShoppingCart size={18} />
                                            {cartItems.find(item => item.id === model.id) && (
                                                <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></span>
                                            )}
                                        </button>
                                        {/* Status Badge */}
                                        <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
                                            <span className={`px-2 py-1 rounded-md text-xs font-black uppercase tracking-wider backdrop-blur-md ${model.isActive ? 'text-white' : 'bg-slate-500/90 text-white'
                                                }`}
                                                style={model.isActive ? { backgroundColor: theme.primaryColor } : {}}
                                            >
                                                {model.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                            {model.designCode && (
                                                <span
                                                    className="px-2 py-1 rounded-md text-xs font-bold uppercase tracking-wider backdrop-blur-md text-white"
                                                    style={{ backgroundColor: theme.secondaryColor }}
                                                >
                                                    {model.designCode}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Content */}
                                    <div className="p-4 flex-1 flex flex-col">
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <h3 className="font-bold text-slate-800 text-base leading-tight mb-1">{model.name}</h3>
                                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                                    <FiGrid size={12} /> {model.category?.name || 'Uncategorized'}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-base font-black" style={{ color: theme.primaryColor }}>
                                                    {parseFloat(model.touchPercent).toFixed(2)}%
                                                </div>
                                                <div className="text-xs font-mono text-slate-400">{model.touchCode || '-'}</div>
                                            </div>
                                        </div>

                                        {/* Stock Summary Row */}
                                        <div className="flex items-center gap-3 mb-4 bg-slate-50 p-2 rounded-lg border border-slate-100/50">
                                            <div className="flex flex-col flex-1">
                                                <span className="text-[9px] font-black uppercase text-slate-400 leading-none mb-1">Stock Availability</span>
                                                <span className="text-sm font-black text-slate-800">
                                                    {model.totalQuantity || 0} <span className="text-[10px] opacity-50">Pieces</span>
                                                </span>
                                            </div>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setSelectedStockModel(model); }}
                                                className="px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[10px] font-black uppercase hover:shadow-sm transition-all active:scale-95 flex items-center gap-1.5"
                                                style={{ color: theme.primaryColor }}
                                            >
                                                <FiLayers size={12} /> Breakdown
                                            </button>
                                        </div>

                                        {/* Actions */}
                                        <div className="mt-auto pt-4 flex flex-col gap-3 border-t border-slate-100">
                                            {/* Expandable Price Details */}
                                            {expandedModels.has(model.id) && (
                                                <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100 animate-in slide-in-from-top-2 duration-200">
                                                    <span className="text-[10px] font-black uppercase text-slate-400 mb-2 block tracking-widest">Price Specifications</span>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div className="space-y-1">
                                                            <span className="text-[9px] font-bold text-slate-500 uppercase">Making Charges</span>
                                                            <div className="flex flex-col gap-1">
                                                                {parseFloat(model.makingChargePercent) > 0 && <span className="text-[11px] font-black text-slate-700">{model.makingChargePercent}% Rate</span>}
                                                                {parseFloat(model.makingChargePerGram) > 0 && <span className="text-[11px] font-black text-slate-700">₹{model.makingChargePerGram}/g</span>}
                                                                {parseFloat(model.makingChargeFixed) > 0 && <span className="text-[11px] font-black text-slate-700">₹{model.makingChargeFixed} Fix</span>}
                                                                {!parseFloat(model.makingChargePercent) && !parseFloat(model.makingChargePerGram) && !parseFloat(model.makingChargeFixed) &&
                                                                    <span className="text-[11px] font-bold text-slate-300 italic">Not set</span>
                                                                }
                                                            </div>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <span className="text-[9px] font-bold text-slate-500 uppercase">MRP Info</span>
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[11px] font-black text-slate-900">₹{model.mrpRate || 0}</span>
                                                                <span className="text-[9px] font-bold text-slate-400 capitalize">{model.isMrpTaxInclusive ? 'Tax Inclusive' : 'Tax Exclusive'}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="mt-2 pt-2 border-t border-slate-200/50 flex items-center justify-between">
                                                        <span className="text-[9px] font-bold text-slate-400 uppercase">Logic</span>
                                                        <span className={`text-[9px] font-black uppercase ${model.useTouchCalculation ? 'text-green-600' : 'text-slate-400'}`}>
                                                            {model.useTouchCalculation ? 'Touch Based' : 'Standard'}
                                                        </span>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`text-[11px] font-bold uppercase tracking-wider ${model.isActive ? 'text-green-600' : 'text-slate-400'}`}>
                                                            {model.isActive ? 'Active' : 'Inactive'}
                                                        </span>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); toggleExpand(model.id); }}
                                                            className={`p-1 hover:bg-white hover:shadow-sm rounded transition-all ${expandedModels.has(model.id) ? 'rotate-180' : ''}`}
                                                            style={{ color: theme.primaryColor }}
                                                        >
                                                            <FiChevronDown size={14} />
                                                        </button>
                                                    </div>
                                                    <button
                                                        disabled={isStaff}
                                                        onClick={() => toggleActive(model)}
                                                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${model.isActive ? 'bg-green-500' : 'bg-slate-300'} ${isStaff ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${model.isActive ? 'translate-x-4' : 'translate-x-0'}`}
                                                        />
                                                    </button>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleEdit(model)}
                                                        className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                                                        style={{ color: theme.secondaryColor }}
                                                        title={isStaff ? "View Details" : "Edit"}
                                                    >
                                                        {isStaff ? <FiLayers size={18} /> : <FiEdit2 size={18} />}
                                                    </button>
                                                    {!isStaff && (
                                                        <button onClick={() => handleDelete(model)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                            <FiTrash2 size={18} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )
                )
            }

            {/* Add/Edit Modal */}
            {
                isModalOpen && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
                        <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden animate-in zoom-in-95 duration-200">
                            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                                <h2 className="text-lg font-bold text-slate-800 tracking-tight">
                                    {isStaff ? 'Model Details (View Only)' : (editingModel ? 'Update Model Details' : 'Register New Model')}
                                </h2>
                                <button
                                    onClick={() => { setIsModalOpen(false); resetForm(); }}
                                    className="p-2 hover:bg-slate-200 rounded-full transition-colors"
                                >
                                    <FiXCircle className="text-slate-400" size={24} />
                                </button>
                            </div>

                            <div className="flex border-b border-slate-200 mb-4 overflow-x-auto">
                                {['general', 'pricing', 'specs', 'image'].map(tab => (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${activeTab === tab
                                            ? 'border-slate-800 text-slate-800'
                                            : 'border-transparent text-slate-400 hover:text-slate-600'
                                            }`}
                                    >
                                        {tab === 'specs' ? 'Specifications' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                                    </button>
                                ))}
                            </div>

                            <form onSubmit={handleSubmit} className="p-1 space-y-4">
                                {/* GENERAL TAB */}
                                {/* GENERAL TAB */}
                                {/* GENERAL TAB */}
                                {/* GENERAL TAB */}
                                {activeTab === 'general' && (
                                    <div className="space-y-6 animate-in slide-in-from-right-4 duration-200">
                                        <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <span className="w-1 h-4 bg-slate-800 rounded-full"></span>
                                                Model Details
                                            </h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiLayers /> Linked Products
                                                    </label>
                                                    <MultiSearchableSelect
                                                        options={products.map(p => ({ value: p.id, label: p.name }))}
                                                        value={formData.productIds}
                                                        onChange={(val) => {
                                                            const lastId = val[val.length - 1];
                                                            const prod = products.find(p => p.id === parseInt(lastId));
                                                            let newCategory = formData.categoryId;
                                                            if (prod && !newCategory) {
                                                                newCategory = prod.categoryId ? prod.categoryId.toString() : '';
                                                            }
                                                            setFormData({
                                                                ...formData,
                                                                productIds: val,
                                                                categoryId: newCategory
                                                            });
                                                        }}
                                                        placeholder="Select Products (Optional)"
                                                        fixed={true}
                                                        disabled={isStaff}
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiLayers /> Model Name <span className="text-red-500">*</span>
                                                    </label>
                                                    <input
                                                        required
                                                        type="text"
                                                        placeholder="e.g. Moulding, Handmade"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : ''}`}
                                                        value={formData.name}
                                                        readOnly={isStaff}
                                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiHash /> Design Code <span className="text-red-500">*</span>
                                                    </label>
                                                    <div className="flex gap-2 h-[38px]">
                                                        <div className="flex bg-slate-100 rounded-lg p-1 border border-slate-200 shrink-0">
                                                            <button
                                                                type="button"
                                                                disabled={isStaff}
                                                                onClick={() => handleDesignCodeModeChange('auto')}
                                                                className={`px-3 flex items-center justify-center text-[10px] font-bold rounded-md transition-all ${designCodeMode === 'auto' ? 'bg-white shadow text-primary' : 'text-slate-500'} ${isStaff ? 'opacity-50' : ''}`}
                                                                style={designCodeMode === 'auto' ? { color: theme.primaryColor } : {}}
                                                            >
                                                                Auto
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={isStaff}
                                                                onClick={() => handleDesignCodeModeChange('manual')}
                                                                className={`px-3 flex items-center justify-center text-[10px] font-bold rounded-md transition-all ${designCodeMode === 'manual' ? 'bg-white shadow text-primary' : 'text-slate-500'} ${isStaff ? 'opacity-50' : ''}`}
                                                                style={designCodeMode === 'manual' ? { color: theme.primaryColor } : {}}
                                                            >
                                                                Manual
                                                            </button>
                                                        </div>
                                                        <input
                                                            required
                                                            readOnly={designCodeMode === 'auto' || isStaff}
                                                            type="text"
                                                            placeholder="Design Code"
                                                            className={`w-full px-3 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 h-full ${designCodeMode === 'auto' || isStaff ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''}`}
                                                            value={formData.designCode || ''}
                                                            onChange={e => setFormData({ ...formData, designCode: e.target.value })}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiPercent /> Touch % <span className="text-red-500">*</span>
                                                    </label>
                                                    <input
                                                        required
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        max="100"
                                                        placeholder="e.g. 91.6"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : ''}`}
                                                        value={formData.touchPercent}
                                                        onChange={e => handleTouchChange(e.target.value)}
                                                    />
                                                </div>

                                                <div className="space-y-1.5 md:col-span-2">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiHash /> Touch Code
                                                    </label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="text"
                                                        placeholder="e.g. #090500"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : ''}`}
                                                        value={formData.touchCode}
                                                        onChange={e => setFormData({ ...formData, touchCode: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <span className="w-1 h-4 bg-slate-800 rounded-full"></span>
                                                Product Classification
                                            </h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiGrid /> Category
                                                    </label>
                                                    <div className="h-[38px]">
                                                        <SearchableSelect
                                                            options={categories.map(c => ({ value: c.id, label: c.name }))}
                                                            value={formData.categoryId}
                                                            onChange={(val) => setFormData({ ...formData, categoryId: val, subCategoryId: '' })}
                                                            placeholder="Select Category"
                                                            className="w-full text-xs h-full"
                                                            fixed={true}
                                                            disabled={isStaff}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiLayers /> Sub-Category
                                                    </label>
                                                    <div className="h-[38px]">
                                                        <SearchableSelect
                                                            options={filteredSubCategories.map(sc => ({ value: sc.id, label: sc.name }))}
                                                            value={formData.subCategoryId}
                                                            onChange={(val) => setFormData({ ...formData, subCategoryId: val })}
                                                            placeholder="Select Sub-Category"
                                                            className="w-full text-xs h-full"
                                                            disabled={!formData.categoryId || isStaff}
                                                            fixed={true}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-1.5 md:col-span-2">
                                                    <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                                        <FiLayers /> Brand
                                                    </label>
                                                    <div className="h-[38px]">
                                                        <SearchableSelect
                                                            options={brands.map(b => ({ value: b.id, label: b.name }))}
                                                            value={formData.brandId}
                                                            onChange={(val) => setFormData({ ...formData, brandId: val })}
                                                            placeholder="Select Brand"
                                                            className="w-full text-xs h-full"
                                                            fixed={true}
                                                            disabled={isStaff}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* PRICING TAB */}
                                {activeTab === 'pricing' && (
                                    <div className="space-y-6 animate-in slide-in-from-right-4 duration-200">
                                        <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                            <div className="flex justify-between items-center mb-4">
                                                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                                                    <span className="w-1 h-4 bg-slate-800 rounded-full"></span>
                                                    Making Charges
                                                </h3>
                                                <div className="flex items-center gap-2 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
                                                    <span className={`text-[9px] font-black uppercase tracking-tighter ${!formData.useTouchCalculation ? 'text-primary' : 'text-slate-400'}`}>Manual</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData(prev => ({ ...prev, useTouchCalculation: !prev.useTouchCalculation }))}
                                                        className={`w-8 h-4 rounded-full relative transition-all duration-300 ${formData.useTouchCalculation ? 'bg-primary' : 'bg-slate-300'}`}
                                                    >
                                                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow-sm transition-all duration-300 ${formData.useTouchCalculation ? 'right-0.5' : 'left-0.5'}`}></div>
                                                    </button>
                                                    <span className={`text-[9px] font-black uppercase tracking-tighter ${formData.useTouchCalculation ? 'text-primary' : 'text-slate-400'}`}>Touch Wise</span>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">MC Percentage (%)</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="0.00%"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        value={formData.makingChargePercent}
                                                        onChange={e => setFormData({ ...formData, makingChargePercent: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">MC Per Gram (₹)</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="₹ 0.00"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        value={formData.makingChargePerGram}
                                                        onChange={e => setFormData({ ...formData, makingChargePerGram: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Piece Rate / Fixed (₹)</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="₹ 0.00"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        value={formData.makingChargeFixed}
                                                        onChange={e => setFormData({ ...formData, makingChargeFixed: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <span className="w-1 h-4 bg-slate-800 rounded-full"></span>
                                                MRP Settings
                                            </h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">MRP Rate (₹)</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="₹ 0.00"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        value={formData.mrpRate}
                                                        onChange={e => setFormData({ ...formData, mrpRate: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Tax Type</label>
                                                    <div className="flex bg-white rounded-lg p-1 border border-slate-200 h-[38px]">
                                                        <button
                                                            disabled={isStaff}
                                                            type="button"
                                                            onClick={() => setFormData({ ...formData, isMrpTaxInclusive: true })}
                                                            className={`flex-1 text-[10px] font-bold rounded transition-all ${formData.isMrpTaxInclusive ? 'bg-slate-800 text-white shadow' : 'text-slate-500 hover:bg-slate-50'} ${isStaff ? 'opacity-50' : ''}`}
                                                        >
                                                            Inclusive
                                                        </button>
                                                        <button
                                                            disabled={isStaff}
                                                            type="button"
                                                            onClick={() => setFormData({ ...formData, isMrpTaxInclusive: false })}
                                                            className={`flex-1 text-[10px] font-bold rounded transition-all ${!formData.isMrpTaxInclusive ? 'bg-slate-800 text-white shadow' : 'text-slate-500 hover:bg-slate-50'} ${isStaff ? 'opacity-50' : ''}`}
                                                        >
                                                            Exclusive
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* SPECIFICATIONS TAB */}
                                {activeTab === 'specs' && (
                                    <div className="space-y-6 animate-in slide-in-from-right-4 duration-200">
                                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                                                <FiHash className="text-slate-400" /> Weight Range
                                            </h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-1">
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase">Min Weight (g)</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.001"
                                                        className={`w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        value={formData.minTagWeight}
                                                        onChange={(e) => setFormData({ ...formData, minTagWeight: e.target.value })}
                                                        placeholder="0.000"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase">Max Weight (g)</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="number"
                                                        step="0.001"
                                                        className={`w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        value={formData.maxTagWeight}
                                                        onChange={(e) => setFormData({ ...formData, maxTagWeight: e.target.value })}
                                                        placeholder="0.000"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                                                <FiMaximize2 className="text-slate-400" /> Dimensions
                                            </h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase">Size / Dimensions</label>
                                                    <input
                                                        readOnly={isStaff}
                                                        type="text"
                                                        className={`w-full px-3 h-[38px] border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 ${isStaff ? 'bg-slate-50' : 'bg-white'}`}
                                                        placeholder="e.g. 12, 2.4, Free Size"
                                                        value={formData.size}
                                                        onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <SearchableSelect
                                                        label="Owner Branch"
                                                        options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                                        value={formData.branchId}
                                                        onChange={(val) => setFormData({ ...formData, branchId: val })}
                                                        placeholder="Select Owner Branch"
                                                        fixed={true}
                                                        disabled={isStaff}
                                                        className="h-[38px]"
                                                    />
                                                </div>
                                                <div className="space-y-1.5 md:col-span-2">
                                                    <SearchableSelect
                                                        label="Allowed Branches"
                                                        options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                                        value={formData.allowedBranchIds}
                                                        onChange={(vals) => setFormData({ ...formData, allowedBranchIds: vals })}
                                                        placeholder="Select Allowed Branches"
                                                        multiple={true}
                                                        fixed={true}
                                                        disabled={isStaff}
                                                    />
                                                    <p className="text-[10px] text-slate-400 font-medium">Select branches where this model should be visible.</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* IMAGE TAB */}
                                {activeTab === 'image' && (
                                    <div className="space-y-2 animate-in slide-in-from-right-4 duration-200">
                                        <label className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                                            <FiImage /> Showcase Image
                                        </label>
                                        <div
                                            onClick={() => fileInputRef.current.click()}
                                            className="relative h-64 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 transition-all overflow-hidden group/img"
                                        >
                                            {imagePreview ? (
                                                <div className="w-full h-full relative">
                                                    <img src={imagePreview} alt="Preview" className="w-full h-full object-contain" />
                                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity">
                                                        <p className="text-white font-bold bg-black/50 px-4 py-2 rounded-lg backdrop-blur-sm">Click to Change</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center gap-3 text-slate-400">
                                                    <div className="p-4 bg-white rounded-full shadow-sm">
                                                        <FiPlus className="text-3xl" />
                                                    </div>
                                                    <span className="text-xs font-bold uppercase tracking-widest">Upload New Image</span>
                                                </div>
                                            )}
                                        </div>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleImageChange}
                                        />
                                        {imagePreview && (
                                            <div className="text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setFormData({ ...formData, image: null });
                                                        setImagePreview(null);
                                                        if (fileInputRef.current) fileInputRef.current.value = '';
                                                    }}
                                                    className="text-red-500 text-xs font-bold hover:underline"
                                                >
                                                    Remove Image
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                                <div className="flex gap-3 pt-2 border-t border-slate-100 mt-2">
                                    <button
                                        type="button"
                                        onClick={() => { setIsModalOpen(false); resetForm(); }}
                                        className="flex-1 px-4 py-2.5 border border-slate-300 rounded-lg font-bold text-slate-600 hover:bg-slate-50 transition-all uppercase tracking-widest text-xs"
                                    >
                                        {isStaff ? 'Close' : 'Dismiss'}
                                    </button>
                                    {!isStaff && (
                                        <button
                                            type="submit"
                                            className="flex-1 px-4 py-2.5 rounded-lg font-black text-white flex items-center justify-center gap-2 shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 uppercase tracking-tighter text-xs"
                                            style={{ backgroundColor: theme.primaryColor }}
                                        >
                                            <FiCheckCircle size={16} />
                                            {editingModel ? 'Update Model' : 'Save Model'}
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>
                    </div >
                )
            }

            {/* WhatsApp Share Modal */}
            {
                shareModel && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4 animate-in fade-in duration-200">
                        <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 animate-in zoom-in-95 duration-200">
                            <div className="text-center mb-6">
                                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3 text-green-600">
                                    <FiShare2 size={24} />
                                </div>
                                <h3 className="text-lg font-bold text-slate-800">Share Model</h3>
                                <p className="text-slate-500 text-sm">Enter phone number to share details via WhatsApp</p>
                                <div className="mt-2 text-xs font-bold bg-slate-50 py-1 px-2 rounded border border-slate-100 inline-block text-slate-600">
                                    {shareModel.name}
                                </div>
                            </div>

                            <form onSubmit={handleShareSubmit}>
                                <div className="mb-4">
                                    <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Phone Number (with Country Code)</label>
                                    <input
                                        autoFocus
                                        type="text"
                                        placeholder="e.g. 919876543210"
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                                        value={sharePhone}
                                        onChange={e => setSharePhone(e.target.value)}
                                    />
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setShareModel(null)}
                                        className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-1 py-3 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl shadow-lg shadow-green-500/30 transition-all active:scale-95"
                                    >
                                        Send
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Internal Chat Share Modal */}
            {
                chatShareModel && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[150] p-4 animate-in fade-in duration-200">
                        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200 flex flex-col max-h-[80vh]">
                            <div className="text-center mb-4">
                                <div
                                    className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3"
                                    style={{ backgroundColor: `${theme.primaryColor}20`, color: theme.primaryColor }}
                                >
                                    <FiMessageSquare size={24} />
                                </div>
                                <h3 className="text-lg font-bold text-slate-800">Share to Internal Chat</h3>
                                <p className="text-slate-500 text-sm">Select a user to share this model with</p>
                            </div>

                            <div className="mb-4">
                                <div className="relative">
                                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search users..."
                                        className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2"
                                        style={{ '--tw-ring-color': `${theme.primaryColor}40` }}
                                        value={chatSearch}
                                        onChange={e => setChatSearch(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto mb-4 space-y-2 pr-2">
                                {chatUsers.filter(u => (u.name || u.username).toLowerCase().includes(chatSearch.toLowerCase())).map(user => (
                                    <div
                                        key={user.id}
                                        onClick={() => setSelectedChatUser(user)}
                                        className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${selectedChatUser?.id === user.id ? 'bg-blue-50 ring-1' : 'border-slate-100 hover:bg-slate-50'}`}
                                        style={selectedChatUser?.id === user.id ? {
                                            borderColor: theme.primaryColor,
                                            backgroundColor: `${theme.primaryColor}10`,
                                            '--tw-ring-color': theme.primaryColor
                                        } : {}}
                                    >
                                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 overflow-hidden">
                                            {user.profileImage ? (
                                                <img src={`${getServerUrl()}${user.profileImage}`} alt={user.username} className="w-full h-full object-cover" />
                                            ) : <FiUser size={20} />}
                                        </div>
                                        <div className="flex-1">
                                            <div className="font-bold text-slate-800 text-sm">{user.name || user.username}</div>
                                            <div className="text-xs text-slate-500">{user.branch?.name || 'Main Office'}</div>
                                        </div>
                                        {selectedChatUser?.id === user.id && <FiCheckCircle style={{ color: theme.primaryColor }} />}
                                    </div>
                                ))}
                                {chatUsers.length === 0 && <div className="text-center text-slate-400 py-4">No users found</div>}
                            </div>

                            <div className="flex gap-3 mt-auto">
                                <button
                                    onClick={() => setChatShareModel(null)}
                                    className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSendToChat}
                                    disabled={!selectedChatUser || isSendingChat}
                                    className="flex-1 py-3 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}50` }}
                                >
                                    {isSendingChat ? 'Sending...' : 'Send'}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Image Lightbox with Zoom */}
            {
                zoomImage && (
                    <div
                        className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in duration-300"
                        onClick={() => setZoomImage(null)}
                    >
                        <button
                            className="absolute top-4 right-4 text-white/50 hover:text-white transition-colors z-[210]"
                            onClick={() => setZoomImage(null)}
                        >
                            <FiX size={40} />
                        </button>
                        <div onClick={(e) => e.stopPropagation()}>
                            <ImageMagnifier src={zoomImage} />
                        </div>
                    </div>
                )
            }

            {/* Stock Breakdown Modal */}
            {selectedStockModel && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[250] p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
                            <div>
                                <h3 className="font-bold text-slate-800">Stock Availability</h3>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{selectedStockModel.name}</p>
                            </div>
                            <button onClick={() => setSelectedStockModel(null)} className="p-2 hover:bg-slate-200 rounded-full">
                                <FiX size={20} className="text-slate-500" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto">
                            <div className="space-y-3">
                                <div className="flex justify-between items-center p-4 rounded-xl text-white mb-6 shadow-lg shadow-slate-200" style={{ backgroundColor: theme.primaryColor }}>
                                    <span className="text-xs font-bold uppercase tracking-widest opacity-60">Total Quantity</span>
                                    <span className="text-2xl font-black">{selectedStockModel.totalQuantity || 0} <span className="text-xs opacity-40">PCS</span></span>
                                </div>

                                <div className="space-y-1">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Branch-wise Breakdown</span>
                                    {(selectedStockModel.branchStock && selectedStockModel.branchStock.length > 0) ? (
                                        selectedStockModel.branchStock.map((stock, i) => {
                                            const isExpanded = expandedStockBranches.has(stock.branchId) || (selectedStockModel.branchStock.length === 1);
                                            return (
                                                <div key={i} className="mb-4 bg-slate-50 rounded-xl border border-slate-100 overflow-hidden transition-all duration-300">
                                                    <div
                                                        className="flex justify-between items-center p-3 bg-slate-100/50 border-b border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors"
                                                        onClick={() => toggleStockBranch(stock.branchId)}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <FiChevronDown
                                                                size={16}
                                                                className={`text-slate-400 transition-transform duration-300 ${isExpanded ? 'rotate-0' : '-rotate-90'}`}
                                                            />
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                                                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">{stock.branchName}</span>
                                                            </div>
                                                        </div>
                                                        <span className="text-[10px] font-black text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">{stock.quantity} PCS</span>
                                                    </div>

                                                    {isExpanded && (
                                                        <div className="overflow-x-auto animate-in slide-in-from-top-2 duration-300">
                                                            <table className="w-full text-[10px]">
                                                                <thead className="bg-white text-slate-400 uppercase font-black tracking-tighter border-b border-slate-100">
                                                                    <tr>
                                                                        <th className="px-3 py-2 text-left">Barcode</th>
                                                                        <th className="px-3 py-2 text-right">Gross Wt</th>
                                                                        <th className="px-3 py-2 text-right">Net Wt</th>
                                                                        <th className="px-3 py-2 text-right">Aged</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-slate-100">
                                                                    {(stock.items || []).map((item, idx) => (
                                                                        <tr key={idx} className="hover:bg-white transition-colors">
                                                                            <td className="px-3 py-2 font-mono font-bold text-slate-700">{item.barcodeNo}</td>
                                                                            <td className="px-3 py-2 text-right font-bold text-slate-900">{Number(item.grossWeight || 0).toFixed(3)}g</td>
                                                                            <td className="px-3 py-2 text-right font-bold text-slate-500">{Number(item.netWeight || 0).toFixed(3)}g</td>
                                                                            <td className="px-3 py-2 text-right font-bold">
                                                                                <span className={`px-1.5 py-0.5 rounded ${item.agedDays > 90 ? 'bg-red-50 text-red-600' :
                                                                                    item.agedDays > 30 ? 'bg-orange-50 text-orange-600' :
                                                                                        'bg-green-50 text-green-600'
                                                                                    }`}>
                                                                                    {item.agedDays} d
                                                                                </span>
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                            <FiLayers className="mx-auto text-slate-300 mb-2" size={32} />
                                            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">No stock available</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-100 shrink-0">
                            <button
                                onClick={() => setSelectedStockModel(null)}
                                className="w-full py-3 text-white font-black uppercase tracking-widest text-xs rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                                style={{
                                    backgroundColor: theme.primaryColor,
                                    boxShadow: `0 10px 15px -3px ${theme.primaryColor}40`
                                }}
                            >
                                Close Breakdown
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
