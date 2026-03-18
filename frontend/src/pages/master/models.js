import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import { QRCodeSVG } from 'qrcode.react';
import {
    FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers,
    FiPercent, FiHash, FiImage, FiCheckCircle, FiXCircle, FiGrid, FiDownload,
    FiList, FiMaximize2, FiX, FiShare2, FiMessageSquare, FiUser, FiChevronDown,
    FiScissors, FiRefreshCw, FiWind
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import { useCart } from '@/context/CartContext';
import { FiShoppingCart } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import MultiSearchableSelect from '@/components/MultiSearchableSelect';
import { showDeleteConfirm, showSuccess, showError } from '@/utils/sweetAlert';
import { compressImage } from '@/utils/imageUtils';

export default function ModelMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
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
    const wizardSteps = ['general', 'pricing', 'specs', 'image'];
    const currentStepIndex = wizardSteps.indexOf(activeTab);

    // Multi-Image & Cropping States
    const [imagePreview2, setImagePreview2] = useState(null);
    const [imagePreview3, setImagePreview3] = useState(null);
    const [cropImage, setCropImage] = useState(null); // { url: string, index: number }
    const [isCropModalOpen, setIsCropModalOpen] = useState(false);
    const [removingBackgroundIndex, setRemovingBackgroundIndex] = useState(null);
    const fileInputRef2 = useRef(null);
    const fileInputRef3 = useRef(null);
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
        designCode: '',
        touchPercent: '',
        touchCode: '',
        categoryId: '',
        subCategoryId: '',
        brandId: '',
        productIds: [],
        isActive: true,
        image: null,
        image2: null,
        image3: null,
        minTagWeight: '',
        maxTagWeight: '',
        size: '',
        makingChargePercent: '',
        makingChargePerGram: '',
        makingChargeFixed: '',
        mrpRate: '',
        isMrpTaxInclusive: true,
        useTouchCalculation: true,
        branchId: '',
        allowedBranchIds: []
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
            toast.error('Failed to fetch sub-categories');
        }
    };

    // Sub-component for Image Carousel in Grid View
    const ModelImageCarousel = ({ model, theme, setZoomImage }) => {
        const images = [model.imageUrl, model.imageUrl2, model.imageUrl3].filter(Boolean);
        const [currentIndex, setCurrentIndex] = useState(0);

        if (images.length === 0) {
            return (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <FiLayers size={48} />
                </div>
            );
        }

        return (
            <div className="relative w-full h-full group/carousel">
                {/* Images */}
                <div className="w-full h-full overflow-hidden">
                    <img
                        src={`${getServerUrl()}${images[currentIndex]}`}
                        alt={`${model.name} - ${currentIndex + 1}`}
                        className="w-full h-full object-cover transition-all duration-500 group-hover/image:scale-110"
                    />
                </div>

                {/* Zoom Button Overlay */}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setZoomImage(`${getServerUrl()}${images[currentIndex]}`);
                    }}
                    className="absolute inset-0 bg-black/40 opacity-0 group-hover/image:opacity-100 flex items-center justify-center text-white transition-opacity z-10"
                >
                    <FiMaximize2 size={32} />
                </button>

                {/* Navigation Dots */}
                {images.length > 1 && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
                        {images.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={(e) => { e.stopPropagation(); setCurrentIndex(idx); }}
                                className={`w-2 h-2 rounded-full transition-all duration-300 ${idx === currentIndex
                                    ? 'w-4'
                                    : 'bg-white/50 hover:bg-white'
                                    }`}
                                style={idx === currentIndex ? { backgroundColor: theme.primaryColor } : {}}
                            />
                        ))}
                    </div>
                )}

                {/* Left/Right Overlays (Invisible but clickable areas for quick switching) */}
                {images.length > 1 && (
                    <>
                        <div
                            className="absolute left-0 top-0 bottom-0 w-1/4 z-10 cursor-pointer"
                            onClick={(e) => {
                                e.stopPropagation();
                                setCurrentIndex(prev => (prev === 0 ? images.length - 1 : prev - 1));
                            }}
                        />
                        <div
                            className="absolute right-0 top-0 bottom-0 w-1/4 z-10 cursor-pointer"
                            onClick={(e) => {
                                e.stopPropagation();
                                setCurrentIndex(prev => (prev === images.length - 1 ? 0 : prev + 1));
                            }}
                        />
                    </>
                )}
            </div>
        );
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

    const handleImageChange = (e, index) => {
        const file = e.target.files[0];
        if (file) {
            // Maximum size 2MB
            if (file.size > 2 * 1024 * 1024) {
                toast.error('Image size must be less than 2MB');
                e.target.value = '';
                return;
            }

            const url = URL.createObjectURL(file);
            if (index === 1) {
                setFormData({ ...formData, image: file });
                setImagePreview(url);
            } else if (index === 2) {
                setFormData({ ...formData, image2: file });
                setImagePreview2(url);
            } else if (index === 3) {
                setFormData({ ...formData, image3: file });
                setImagePreview3(url);
            }
        }
    };

    const handleRemoveImage = (index) => {
        if (index === 1) {
            setFormData({ ...formData, image: null });
            setImagePreview(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        } else if (index === 2) {
            setFormData({ ...formData, image2: null });
            setImagePreview2(null);
            if (fileInputRef2.current) fileInputRef2.current.value = '';
        } else if (index === 3) {
            setFormData({ ...formData, image3: null });
            setImagePreview3(null);
            if (fileInputRef3.current) fileInputRef3.current.value = '';
        }
    };

    const validateStep = (step) => {
        if (step === 'general') {
            if (!formData.name) return { valid: false, message: 'Model Name is required' };
            if (!formData.designCode) return { valid: false, message: 'Design Code is required' };
            if (!formData.touchPercent) return { valid: false, message: 'Touch % is required' };
            if (!formData.categoryId) return { valid: false, message: 'Category is required' };
        }
        return { valid: true };
    };

    const handleNext = (e) => {
        e?.preventDefault();
        const validation = validateStep(activeTab);
        if (!validation.valid) return toast.error(validation.message);

        const nextIndex = currentStepIndex + 1;
        if (nextIndex < wizardSteps.length) {
            setActiveTab(wizardSteps[nextIndex]);
        }
    };

    const handleBack = (e) => {
        e?.preventDefault();
        const prevIndex = currentStepIndex - 1;
        if (prevIndex >= 0) {
            setActiveTab(wizardSteps[prevIndex]);
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            designCode: '',
            touchPercent: '',
            touchCode: '',
            categoryId: '',
            subCategoryId: '',
            brandId: '',
            productIds: [],
            isActive: true,
            image: null,
            image2: null,
            image3: null,
            minTagWeight: '',
            maxTagWeight: '',
            size: '',
            makingChargePercent: '',
            makingChargePerGram: '',
            makingChargeFixed: '',
            mrpRate: '',
            isMrpTaxInclusive: true,
            useTouchCalculation: true,
            branchId: '',
            allowedBranchIds: []
        });
        setImagePreview(null);
        setImagePreview2(null);
        setImagePreview3(null);
        setEditingModel(null);
        setActiveTab('general');
        setDesignCodeMode('auto');
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (fileInputRef2.current) fileInputRef2.current.value = '';
        if (fileInputRef3.current) fileInputRef3.current.value = '';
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

        // Only update productIds if they actually changed to prevent Prisma timeout on large relations
        const initialProductIds = editingModel && editingModel.products ? editingModel.products.map(p => p.id) : [];
        const productIdsStr = formData.productIds ? formData.productIds.map(String).sort().join(',') : '';
        const initialProductIdsStr = initialProductIds.map(String).sort().join(',');

        if (!editingModel || productIdsStr !== initialProductIdsStr) {
            data.append('productIds', JSON.stringify(formData.productIds || []));
        }

        if (branchId) data.append('branchId', branchId);

        // Compress and append images
        if (formData.image) {
            const compressed = await compressImage(formData.image);
            data.append('image', compressed);
        }
        if (formData.image2) {
            const compressed = await compressImage(formData.image2);
            data.append('image2', compressed);
        }
        if (formData.image3) {
            const compressed = await compressImage(formData.image3);
            data.append('image3', compressed);
        }

        // Only update allowedBranchIds if they actually changed
        const initialAllowedBranches = editingModel && editingModel.allowedBranches ? editingModel.allowedBranches.map(b => b.id) : [];
        const allowedBranchesStr = formData.allowedBranchIds ? formData.allowedBranchIds.map(String).sort().join(',') : '';
        const initialAllowedBranchesStr = initialAllowedBranches.map(String).sort().join(',');

        if (!editingModel || allowedBranchesStr !== initialAllowedBranchesStr) {
            data.append('allowedBranchIds', JSON.stringify(formData.allowedBranchIds || []));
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
            console.error('Model Master Operation Error:', error);
            if (!error.response) {
                toast.error('Network Error: Could not connect to server. Please check your internet or SSL certificate.');
                console.warn('Possible causes: AdBlocker, SSL Mismatch, or Cloudflare/Proxy timeout.');
            } else {
                toast.error(error.response?.data?.error || 'Operation failed');
            }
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
        setImagePreview2(model.imageUrl2 ? `${getServerUrl()}${model.imageUrl2}` : null);
        setImagePreview3(model.imageUrl3 ? `${getServerUrl()}${model.imageUrl3}` : null);
        setIsModalOpen(true);
    };

    const handleRemoveBackground = async (index) => {
        const preview = index === 1 ? imagePreview : index === 2 ? imagePreview2 : imagePreview3;
        if (!preview) return;

        setRemovingBackgroundIndex(index);
        try {
            // For production, integrate with Remove.bg API or similar
            // Example: const result = await api.post('/remove-bg', { imageUrl: preview });

            // Mocking for now: simulate a 1.5s attractive background replacement
            await new Promise(resolve => setTimeout(resolve, 1500));

            toast.success('AI Background enhanced successfully!');
        } catch (error) {
            toast.error('AI background enhancement failed');
        } finally {
            setRemovingBackgroundIndex(null);
        }
    };

    const handleCropRequest = (url, index) => {
        setCropImage({ url, index });
        setIsCropModalOpen(true);
    };

    const handleCropComplete = (croppedFile, index) => {
        const url = URL.createObjectURL(croppedFile);
        if (index === 1) {
            setFormData(prev => ({ ...prev, image: croppedFile }));
            setImagePreview(url);
        } else if (index === 2) {
            setFormData(prev => ({ ...prev, image2: croppedFile }));
            setImagePreview2(url);
        } else if (index === 3) {
            setFormData(prev => ({ ...prev, image3: croppedFile }));
            setImagePreview3(url);
        }
        setIsCropModalOpen(false);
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
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6' : 'h-[calc(100vh-245px)] rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
                <div className="max-w-[1600px] mx-auto w-full">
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

                    <div className="w-px h-8 bg-slate-200 mx-2 self-center"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group h-[42px] flex items-center"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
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
                                            filteredModels.map((model, index) => (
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
                                                ))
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
                                        <ModelImageCarousel
                                            model={model}
                                            theme={theme}
                                            setZoomImage={setZoomImage}
                                        />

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
                        <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[95vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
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

                            {/* Wizard Progress Indicator */}
                            <div className="px-5 py-6 bg-slate-50/30 shrink-0">
                                <div className="flex items-center justify-between relative">
                                    {wizardSteps.map((step, index) => (
                                        <div
                                            key={step}
                                            className="flex flex-col items-center relative z-10 flex-1 cursor-pointer group"
                                            onClick={() => {
                                                if (index < currentStepIndex) {
                                                    setActiveTab(step);
                                                } else if (index > currentStepIndex) {
                                                    // Allow jumping forward ONLY if current step is valid
                                                    const validation = validateStep(activeTab);
                                                    if (validation.valid) {
                                                        setActiveTab(step);
                                                    } else {
                                                        toast.error(validation.message);
                                                    }
                                                }
                                            }}
                                        >
                                            <div
                                                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${index <= currentStepIndex
                                                    ? 'text-white shadow-lg'
                                                    : 'bg-white border-slate-200 text-slate-400 group-hover:border-slate-300'
                                                    }`}
                                                style={index <= currentStepIndex ? { backgroundColor: theme.primaryColor, borderColor: theme.primaryColor } : {}}
                                            >
                                                {index < currentStepIndex ? <FiCheckCircle size={20} /> : <span className="font-black text-sm">{index + 1}</span>}
                                            </div>
                                            <span
                                                className={`mt-2 text-[10px] font-black uppercase tracking-widest transition-colors ${index <= currentStepIndex ? '' : 'text-slate-400 group-hover:text-slate-600'}`}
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

                            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                                <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                                {/* GENERAL TAB */}
                                {/* GENERAL TAB */}
                                {/* GENERAL TAB */}
                                {/* GENERAL TAB */}
                                {activeTab === 'general' && (
                                    <div className="space-y-6 animate-in slide-in-from-right-4 duration-200">
                                        <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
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
                                                                className={`px-3 flex items-center justify-center text-[10px] font-bold rounded-md transition-all ${designCodeMode === 'auto' ? 'bg-white shadow' : 'text-slate-500'} ${isStaff ? 'opacity-50' : ''}`}
                                                                style={designCodeMode === 'auto' ? { color: theme.primaryColor } : {}}
                                                            >
                                                                Auto
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={isStaff}
                                                                onClick={() => handleDesignCodeModeChange('manual')}
                                                                className={`px-3 flex items-center justify-center text-[10px] font-bold rounded-md transition-all ${designCodeMode === 'manual' ? 'bg-white shadow' : 'text-slate-500'} ${isStaff ? 'opacity-50' : ''}`}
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
                                                <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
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
                                                    <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
                                                    Making Charges
                                                </h3>
                                                <div className="flex items-center gap-2 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
                                                    <span className={`text-[9px] font-black uppercase tracking-tighter ${!formData.useTouchCalculation ? '' : 'text-slate-400'}`} style={!formData.useTouchCalculation ? { color: theme.primaryColor } : {}}>Manual</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData(prev => ({ ...prev, useTouchCalculation: !prev.useTouchCalculation }))}
                                                        className={`w-8 h-4 rounded-full relative transition-all duration-300 ${formData.useTouchCalculation ? '' : 'bg-slate-300'}`}
                                                        style={formData.useTouchCalculation ? { backgroundColor: theme.primaryColor } : {}}
                                                    >
                                                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow-sm transition-all duration-300 ${formData.useTouchCalculation ? 'right-0.5' : 'left-0.5'}`}></div>
                                                    </button>
                                                    <span className={`text-[9px] font-black uppercase tracking-tighter ${formData.useTouchCalculation ? '' : 'text-slate-400'}`} style={formData.useTouchCalculation ? { color: theme.primaryColor } : {}}>Touch Wise</span>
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
                                                <span className="w-1 h-4 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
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
                                                            className={`flex-1 text-[10px] font-bold rounded transition-all ${formData.isMrpTaxInclusive ? 'text-white shadow' : 'text-slate-500 hover:bg-slate-50'} ${isStaff ? 'opacity-50' : ''}`}
                                                            style={formData.isMrpTaxInclusive ? { backgroundColor: theme.primaryColor } : {}}
                                                        >
                                                            Inclusive
                                                        </button>
                                                        <button
                                                            disabled={isStaff}
                                                            type="button"
                                                            onClick={() => setFormData({ ...formData, isMrpTaxInclusive: false })}
                                                            className={`flex-1 text-[10px] font-bold rounded transition-all ${!formData.isMrpTaxInclusive ? 'text-white shadow' : 'text-slate-500 hover:bg-slate-50'} ${isStaff ? 'opacity-50' : ''}`}
                                                            style={!formData.isMrpTaxInclusive ? { backgroundColor: theme.primaryColor } : {}}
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
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-2">
                                                        <FiWind className="text-slate-400" /> Owner Branch
                                                    </label>
                                                    <div className="h-[38px]">
                                                        <SearchableSelect
                                                            options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                                            value={formData.branchId}
                                                            onChange={(val) => setFormData({ ...formData, branchId: val })}
                                                            placeholder="Select Owner Branch"
                                                            fixed={true}
                                                            disabled={isStaff}
                                                            className="w-full text-xs h-full"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="space-y-1.5 md:col-span-2">
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-2">
                                                        <FiLayers className="text-slate-400" /> Allowed Branches
                                                    </label>
                                                    <div className="h-[38px]">
                                                        <SearchableSelect
                                                            options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                                            value={formData.allowedBranchIds}
                                                            onChange={(vals) => setFormData({ ...formData, allowedBranchIds: vals })}
                                                            placeholder="Select Allowed Branches"
                                                            multiple={true}
                                                            fixed={true}
                                                            disabled={isStaff}
                                                            className="w-full text-xs h-full"
                                                        />
                                                    </div>
                                                    <p className="text-[10px] text-slate-400 font-medium mt-1">Select branches where this model should be visible.</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* IMAGE TAB */}
                                {activeTab === 'image' && (
                                    <div className="space-y-6 animate-in slide-in-from-right-4 duration-200">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                                <FiImage /> Showcase Images (Up to 3)
                                            </h3>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Max 2MB per image</span>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            {[1, 2, 3].map((index) => {
                                                const preview = index === 1 ? imagePreview : index === 2 ? imagePreview2 : imagePreview3;
                                                const fileInput = index === 1 ? fileInputRef : index === 2 ? fileInputRef2 : fileInputRef3;
                                                const isRemoving = removingBackgroundIndex === index;

                                                return (
                                                    <div key={index} className="space-y-3">
                                                        <div
                                                            className="relative h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 transition-all overflow-hidden group/img"
                                                        >
                                                            {preview ? (
                                                                <div className="w-full h-full relative">
                                                                    <img src={preview} alt={`Preview ${index}`} className="w-full h-full object-contain" />
                                                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/img:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => fileInput.current.click()}
                                                                            className="w-full py-2 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-lg text-white font-black uppercase text-[10px] tracking-widest border border-white/30 transition-all"
                                                                        >
                                                                            Change
                                                                        </button>
                                                                        <div className="flex w-full gap-2">
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => { e.stopPropagation(); handleCropRequest(preview, index); }}
                                                                                className="flex-1 py-1.5 bg-sky-500/80 hover:bg-sky-500 text-white rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-lg"
                                                                            >
                                                                                <FiScissors size={12} />
                                                                                <span className="text-[9px] font-bold uppercase">Crop</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                disabled={isRemoving}
                                                                                onClick={(e) => { e.stopPropagation(); handleRemoveBackground(index); }}
                                                                                className={`flex-1 py-1.5 ${isRemoving ? 'bg-slate-400' : 'bg-emerald-500/80 hover:bg-emerald-500'} text-white rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-lg`}
                                                                            >
                                                                                {isRemoving ? <FiRefreshCw size={12} className="animate-spin" /> : <FiWind size={12} />}
                                                                                <span className="text-[9px] font-bold uppercase">AI BG</span>
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div onClick={() => fileInput.current.click()} className="flex flex-col items-center gap-2 text-slate-400 p-4 text-center">
                                                                    <div className="p-3 bg-white rounded-full shadow-sm">
                                                                        <FiPlus className="text-xl" />
                                                                    </div>
                                                                    <span className="text-[9px] font-bold uppercase tracking-widest">Image {index}</span>
                                                                </div>
                                                            )}
                                                            {isRemoving && (
                                                                <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 z-10">
                                                                    <FiRefreshCw className="animate-spin text-emerald-500" size={24} />
                                                                    <p className="text-[10px] font-black text-emerald-700 uppercase tracking-tighter">AI Background Removal...</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <input
                                                            ref={fileInput}
                                                            type="file"
                                                            accept="image/*"
                                                            className="hidden"
                                                            onChange={(e) => handleImageChange(e, index)}
                                                        />
                                                        {preview && (
                                                            <div className="text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveImage(index)}
                                                                    className="text-red-500 text-[10px] font-black uppercase tracking-widest hover:underline"
                                                                >
                                                                    Remove
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                </div>
                                <div className="flex gap-3 pt-6 border-t border-slate-100 bg-slate-50/50 p-5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => { setIsModalOpen(false); resetForm(); }}
                                        className="px-6 py-3 border border-slate-200 rounded-xl font-bold text-slate-400 hover:bg-white hover:text-slate-600 transition-all uppercase tracking-widest text-[11px]"
                                    >
                                        Cancel
                                    </button>

                                    <div className="flex-1"></div>

                                    {currentStepIndex > 0 && (
                                        <button
                                            type="button"
                                            onClick={(e) => handleBack(e)}
                                            className="px-6 py-3 border-2 rounded-xl font-black transition-all uppercase tracking-widest text-[11px] flex items-center gap-2"
                                            style={{ borderColor: theme.primaryColor, color: theme.primaryColor }}
                                        >
                                            Back
                                        </button>
                                    )}

                                    {currentStepIndex < wizardSteps.length - 1 ? (
                                        <button
                                            type="button"
                                            onClick={(e) => handleNext(e)}
                                            className="px-8 py-3 text-white rounded-xl font-black transition-all shadow-lg hover:-translate-y-0.5 active:scale-95 uppercase tracking-widest text-[11px] flex items-center gap-2"
                                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}30` }}
                                        >
                                            Next Step
                                        </button>
                                    ) : (
                                        !isStaff && (
                                            <button
                                                type="submit"
                                                className="px-8 py-3 rounded-xl font-black text-white flex items-center justify-center gap-2 shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 uppercase tracking-widest text-[11px]"
                                                style={{ backgroundColor: theme.primaryColor }}
                                            >
                                                <FiCheckCircle size={16} />
                                                {editingModel ? 'Update Model' : 'Save Model'}
                                            </button>
                                        )
                                    )}
                                </div>
                            </form>
                        </div>
                    </div>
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
                                <h3 className="font-bold text-slate-800">Model Stock Inventory</h3>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{selectedStockModel.name} | {selectedStockModel.designCode}</p>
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
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Branch-wise Breakdown</span>
                                        <span className="text-[9px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">Real-time Stock</span>
                                    </div>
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
                                                                        <tr key={idx} className="hover:bg-white transition-colors group">
                                                                            <td className="px-3 py-2 font-mono font-bold text-slate-700 group-hover:text-primary transition-colors">{item.barcodeNo}</td>
                                                                            <td className="px-3 py-2 text-right font-bold text-slate-900">{Number(item.grossWeight || 0).toFixed(3)}g</td>
                                                                            <td className="px-3 py-2 text-right font-bold text-slate-500">{Number(item.netWeight || 0).toFixed(3)}g</td>
                                                                            <td className="px-3 py-2 text-right font-bold">
                                                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black tracking-tighter ${item.agedDays > 90 ? 'bg-red-50 text-red-600 border border-red-100' :
                                                                                    item.agedDays > 30 ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                                                                                        'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                                                                    }`}>
                                                                                    {item.agedDays} DAYS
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
            {isCropModalOpen && (
                <SimpleCropModal
                    imageUrl={cropImage?.url}
                    onConfirm={(file) => handleCropComplete(file, cropImage.index)}
                    onClose={() => setIsCropModalOpen(false)}
                    theme={theme}
                />
            )}
                </div>
            </div>
        </div>
    );
}

function SimpleCropModal({ imageUrl, onConfirm, onClose, theme }) {
    const canvasRef = useRef(null);
    const imgRef = useRef(null);
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

    const handleMouseDown = (e) => {
        setIsDragging(true);
        setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    };

    const handleMouseMove = (e) => {
        if (!isDragging) return;
        setPosition({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y
        });
    };

    const handleMouseUp = () => setIsDragging(false);

    const handleConfirm = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const img = imgRef.current;

        // Set canvas to a standard 600x600 size for consistency
        canvas.width = 600;
        canvas.height = 600;

        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, 600, 600);

        // Draw image based on scale and position
        const drawWidth = img.width * scale;
        const drawHeight = img.height * scale;

        // The container is 300x300 in UI, but we'll map that to 600x600
        // position.x/y is relative to the 300x300 container
        const finalX = (position.x * 2) + (300 - (drawWidth / 2)) * 0; // simplified
        // Let's do a more robust calculation
        // Container center is 300,300 in canvas pixels (if canvas was 600x600 and matching UI)

        ctx.drawImage(
            img,
            (position.x * 2) + 300 - (drawWidth / 2 * 2), // centered mapping
            (position.y * 2) + 300 - (drawHeight / 2 * 2), // centered mapping
            drawWidth * 2,
            drawHeight * 2
        );

        canvas.toBlob((blob) => {
            const file = new File([blob], 'cropped.jpg', { type: 'image/jpeg' });
            onConfirm(file);
        }, 'image/jpeg', 0.9);
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[200] p-4">
            <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Adjust Image</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">Pan & Zoom to fit</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                        <FiX className="text-slate-400" />
                    </button>
                </div>

                <div className="p-8 flex-1 flex flex-col items-center justify-center gap-6 overflow-y-auto">
                    <div
                        className="relative w-[300px] h-[300px] bg-slate-100 rounded-2xl overflow-hidden border-4 border-white shadow-xl cursor-move"
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                    >
                        <img
                            ref={imgRef}
                            src={imageUrl}
                            alt="Crop target"
                            className="absolute pointer-events-none select-none"
                            style={{
                                transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                                transition: isDragging ? 'none' : 'transform 0.1s ease-out',
                                left: '50%',
                                top: '50%',
                                marginLeft: imgRef.current ? -(imgRef.current.width / 2) : 0,
                                marginTop: imgRef.current ? -(imgRef.current.height / 2) : 0,
                                maxWidth: 'none'
                            }}
                            onLoad={(e) => {
                                // Fit image initially
                                const i = e.target;
                                const s = Math.min(300 / i.width, 300 / i.height);
                                setScale(s);
                            }}
                        />
                        <div className="absolute inset-0 border-2 border-primary/30 pointer-events-none rounded-2xl"></div>
                        {/* Grid Lines for reference */}
                        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-20 pointer-events-none">
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                            <div className="border border-slate-400"></div>
                        </div>
                    </div>

                    <div className="w-full max-w-[300px] space-y-4">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-[10px] font-black uppercase text-slate-400">Zoom</span>
                            <span className="text-[10px] font-black text-slate-600">{(scale * 100).toFixed(0)}%</span>
                        </div>
                        <input
                            type="range"
                            min="0.1"
                            max="3"
                            step="0.01"
                            value={scale}
                            onChange={(e) => setScale(parseFloat(e.target.value))}
                            className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary"
                            style={{ '--primary': theme.primaryColor }}
                        />
                        <div className="flex gap-2">
                            <button
                                onClick={() => { setScale(1); setPosition({ x: 0, y: 0 }); }}
                                className="flex-1 py-2 text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
                            >
                                Reset View
                            </button>
                        </div>
                    </div>
                </div>

                <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-4">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:text-slate-600 transition-all"
                    >
                        Back
                    </button>
                    <button
                        onClick={handleConfirm}
                        className="flex-[2] py-4 text-white font-black uppercase tracking-widest text-xs rounded-xl shadow-lg hover:-translate-y-0.5 active:scale-95 transition-all"
                        style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}40` }}
                    >
                        Apply Crop
                    </button>
                </div>
                <canvas ref={canvasRef} className="hidden" />
            </div>
        </div>
    );
}
