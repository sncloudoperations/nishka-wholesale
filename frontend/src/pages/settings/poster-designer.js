import { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import { Rnd } from 'react-rnd';
import html2canvas from 'html2canvas';
import { FiDownload, FiImage, FiType, FiMove, FiTrash2, FiSettings, FiGrid, FiLayers, FiChevronsUp, FiChevronsDown, FiChevronUp, FiChevronDown } from 'react-icons/fi';
import api, { getServerUrl } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-hot-toast';

const CANVAS_SIZES = {
    SQUARE: { width: 1080, height: 1080, label: 'Square (1:1)' },
    PORTRAIT: { width: 1080, height: 1350, label: 'Portrait (4:5)' },
    STORY: { width: 1080, height: 1920, label: 'Story (9:16)' },
    LANDSCAPE: { width: 1200, height: 628, label: 'Landscape' }
};

export default function PosterDesigner() {
    const { theme } = useTheme();
    const canvasRef = useRef(null);

    // State
    const [elements, setElements] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [canvasSize, setCanvasSize] = useState('SQUARE');
    const [bgColor, setBgColor] = useState('#1a1a1a');
    const [bgImage, setBgImage] = useState(null);
    const [metalRates, setMetalRates] = useState([]);
    const [models, setModels] = useState([]);
    const [loading, setLoading] = useState(true);
    const [scale, setScale] = useState(0.4); // Viewport scale

    // Fetch Data
    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [ratesRes, modelsRes] = await Promise.all([
                api.get('/metal-prices'),
                api.get('/model-masters')
            ]);
            setMetalRates(ratesRes.data || []);
            setModels(modelsRes.data || []);

            // Auto-add Elements if empty
            if (elements.length === 0) {
                const newElements = [];

                // 1. Company Details (Top)
                newElements.push({
                    id: 'default-company',
                    type: 'company-details',
                    x: 50, y: 50,
                    width: 980, height: 200, // Wider for header
                    zIndex: 1
                });

                // 2. Rate Table (Bottom)
                if (ratesRes.data && ratesRes.data.length > 0) {
                    newElements.push({
                        id: 'default-rates',
                        type: 'rate-table',
                        x: 50, y: 950,
                        width: 980, height: 100, // Height for single row
                        zIndex: 2,
                        theme: 'pill' // Default to new pill style
                    });
                }

                setElements(newElements);
            }
        } catch (error) {
            console.error("Failed to load data", error);
            toast.error("Failed to load assets");
        } finally {
            setLoading(false);
        }
    };

    // Add Elements
    const addText = () => {
        const id = Date.now().toString();
        setElements([...elements, {
            id,
            type: 'text',
            content: 'New Text',
            x: 100, y: 100,
            width: 300, height: 50,
            fontSize: 40,
            color: '#ffffff',
            fontFamily: 'Inter',
            fontWeight: 'bold',
            textAlign: 'center',
            zIndex: elements.length + 1
        }]);
        setSelectedId(id);
    };

    const addImage = (url) => {
        const id = Date.now().toString();
        setElements([...elements, {
            id,
            type: 'image',
            src: url,
            x: 100, y: 100,
            width: 400, height: 400, // Default size
            zIndex: elements.length + 1,
            opacity: 1
        }]);
        setSelectedId(id);
    };

    const addRateTable = () => {
        if (metalRates.length === 0) return toast.error("No metal rates available");
        const id = Date.now().toString();
        setElements([...elements, {
            id,
            type: 'rate-table',
            x: 50, y: 800,
            width: 980, height: 100,
            zIndex: elements.length + 1,
            zIndex: elements.length + 1,
            theme: 'pill', // dark, light, or pill
            visiblePurities: metalRates.map(r => `${r.metalType} ${r.purity}`) // Default show all
        }]);
        setSelectedId(id);
    };

    const addCompanyDetails = () => {
        const id = Date.now().toString();
        setElements([...elements, {
            id,
            type: 'company-details',
            x: 50, y: 50,
            width: 500, height: 150,
            zIndex: elements.length + 1,
            fontSize: 16 // Base font size
        }]);
        setSelectedId(id);
    };

    const addLogo = () => {
        // Debugging logs
        console.log("Current Theme:", theme);
        console.log("Company Profile:", theme?.companyProfile);

        if (!theme?.companyProfile) {
            toast.error("Company profile data not loaded yet.");
            return;
        }

        if (!theme.companyProfile.logoUrl) {
            toast.error("No logo uploaded in Company Profile settings.");
            return;
        }

        const logoUrl = `${getServerUrl()}${theme.companyProfile.logoUrl}`;
        console.log("Adding Logo URL:", logoUrl);
        addImage(logoUrl);
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => addImage(e.target.result);
            reader.readAsDataURL(file);
        }
    };

    // Element Updates
    const updateElement = (id, props) => {
        setElements(elements.map(el => el.id === id ? { ...el, ...props } : el));
    };

    const deleteElement = (id) => {
        setElements(elements.filter(el => el.id !== id));
        setSelectedId(null);
    };

    // Layer Management
    const moveLayer = (action) => {
        if (!selectedId) return;
        const index = elements.findIndex(el => el.id === selectedId);
        if (index === -1) return;

        let newElements = [...elements];
        const el = newElements[index];
        const maxZ = Math.max(...elements.map(e => e.zIndex || 1));
        const minZ = Math.min(...elements.map(e => e.zIndex || 1));

        switch (action) {
            case 'front':
                el.zIndex = maxZ + 1;
                break;
            case 'back':
                el.zIndex = Math.max(0, minZ - 1); // Avoid negative if possible, though CSS handles it
                break;
            case 'forward':
                el.zIndex = (el.zIndex || 1) + 1;
                break;
            case 'backward':
                el.zIndex = (el.zIndex || 1) - 1;
                break;
        }

        // Normalize z-indices to prevent infinite growth/shrinkage gaps
        newElements.sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
        newElements.forEach((e, i) => e.zIndex = i + 1);

        setElements(newElements);
    };

    // Model Click Handler
    const handleModelClick = (model) => {
        if (!model.imageUrl) return;
        const url = `${getServerUrl()}${model.imageUrl}`;

        // If an image is selected, replace it
        if (selectedId) {
            const selected = elements.find(el => el.id === selectedId);
            if (selected && selected.type === 'image') {
                updateElement(selectedId, { src: url });
                return;
            }
        }
        // Otherwise add new
        addImage(url);
    };

    // Export
    const downloadPoster = async () => {
        if (!canvasRef.current) return;

        // Temporarily remove selection border
        const currentSelection = selectedId;
        setSelectedId(null);

        // Wait for render
        await new Promise(resolve => setTimeout(resolve, 100));

        try {
            const canvas = await html2canvas(canvasRef.current, {
                useCORS: true,
                scale: 2, // High res
                backgroundColor: null
            });

            const items = canvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = `poster-${Date.now()}.png`;
            link.href = items;
            link.click();
            toast.success("Poster downloaded!");
        } catch (err) {
            console.error("Export failed", err);
            toast.error("Failed to export poster");
        } finally {
            setSelectedId(currentSelection);
        }
    };

    const selectedElement = elements.find(el => el.id === selectedId);
    const currentSize = CANVAS_SIZES[canvasSize];

    return (
        <div className="flex h-screen bg-gray-900 text-white overflow-hidden">
            <Head>
                <title>Poster Designer | {theme.companyProfile?.companyName || 'Master Settings'}</title>
            </Head>

            {/* LEFT SIDEBAR - CONTROLS */}
            <div className="w-80 flex flex-col border-r border-gray-800 bg-gray-900 z-10">
                <div className="p-4 border-b border-gray-800">
                    <h1 className="text-xl font-bold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
                        Poster Designer
                    </h1>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin scrollbar-track-gray-900 scrollbar-thumb-gray-700">

                    {/* Add Elements */}
                    <div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Add Elements</h3>
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={addText} className="flex flex-col items-center justify-center p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors">
                                <FiType size={20} className="mb-1 text-emerald-400" />
                                <span className="text-xs">Text</span>
                            </button>
                            <button onClick={() => document.getElementById('img-upload').click()} className="flex flex-col items-center justify-center p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors">
                                <FiImage size={20} className="mb-1 text-blue-400" />
                                <span className="text-xs">Upload Image</span>
                                <input id="img-upload" type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                            </button>
                            <button onClick={addRateTable} className="flex flex-col items-center justify-center p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors">
                                <FiGrid size={20} className="mb-1 text-yellow-400" />
                                <span className="text-xs">Rate Table</span>
                            </button>
                            <button onClick={addCompanyDetails} className="flex flex-col items-center justify-center p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors">
                                <FiLayers size={20} className="mb-1 text-purple-400" />
                                <span className="text-xs">Company Info</span>
                            </button>
                            <button onClick={addLogo} className="flex flex-col items-center justify-center p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors">
                                <FiImage size={20} className="mb-1 text-orange-400" />
                                <span className="text-xs">Add Logo</span>
                            </button>
                        </div>
                    </div>

                    {/* Canvas Settings */}
                    <div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Canvas Settings</h3>
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs text-gray-400 block mb-1">Size</label>
                                <select
                                    value={canvasSize}
                                    onChange={(e) => setCanvasSize(e.target.value)}
                                    className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-sm text-white"
                                >
                                    {Object.entries(CANVAS_SIZES).map(([key, val]) => (
                                        <option key={key} value={key}>{val.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs text-gray-400 block mb-1">Background Color</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={bgColor}
                                        onChange={(e) => { setBgColor(e.target.value); setBgImage(null); }}
                                        className="h-8 w-8 rounded cursor-pointer border-none"
                                    />
                                    <span className="text-xs text-gray-400">{bgColor}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Model Gallery */}
                    <div>
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Product Models</h3>
                        <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                            {models.map(model => (
                                <div
                                    key={model.id}
                                    onClick={() => handleModelClick(model)}
                                    className="cursor-pointer rounded-lg overflow-hidden border border-gray-800 hover:border-emerald-500 aspect-square relative group"
                                >
                                    {model.imageUrl ? (
                                        <img src={`${getServerUrl()}${model.imageUrl}`} alt={model.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full bg-gray-800 flex items-center justify-center text-xs text-gray-500">No Image</div>
                                    )}
                                    <div className="absolute inset-x-0 bottom-0 bg-black/60 p-1 text-[10px] truncate">
                                        {model.name}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                </div>

                <div className="p-4 border-t border-gray-800 text-xs text-gray-500 text-center">
                    Poster Designer v1.1
                </div>
            </div>

            {/* MAIN CANVAS AREA */}
            <div className="flex-1 bg-gray-950 flex flex-col relative overflow-hidden">

                {/* Toolbar (Zoom / Header) */}
                <div className="h-12 border-b border-gray-800 flex items-center justify-between px-4 bg-gray-900">
                    <span className="text-xs text-gray-500">Canvas: {currentSize.width} x {currentSize.height}px</span>
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">Zoom:</span>
                        <input
                            type="range" min="0.1" max="1" step="0.1"
                            value={scale} onChange={(e) => setScale(parseFloat(e.target.value))}
                            className="w-24 accent-emerald-500"
                        />
                        <span className="text-xs w-8">{Math.round(scale * 100)}%</span>
                        <button
                            onClick={() => setElements([])}
                            className="ml-4 text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                        >
                            <FiTrash2 /> Clear All
                        </button>
                        <button
                            onClick={downloadPoster}
                            className="ml-4 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 rounded text-xs font-bold flex items-center gap-2 transition-colors"
                        >
                            <FiDownload /> Download
                        </button>
                    </div>
                </div>

                {/* Scrollable Container */}
                <div className="flex-1 overflow-auto p-8 flex items-center justify-center">

                    {/* The Canvas */}
                    <div
                        id="poster-canvas"
                        ref={canvasRef}
                        className="relative shadow-2xl transition-all duration-200"
                        style={{
                            width: currentSize.width,
                            height: currentSize.height,
                            backgroundColor: bgColor,
                            backgroundImage: bgImage ? `url(${bgImage})` : 'none',
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                            transform: `scale(${scale})`,
                            transformOrigin: 'center center',
                            // Keep dimensions fixed for html2canvas to capture correct resolution
                            minWidth: currentSize.width,
                            minHeight: currentSize.height,
                        }}
                        onClick={() => setSelectedId(null)}
                    >
                        {elements.map(el => (
                            <Rnd
                                key={el.id}
                                size={{ width: el.width, height: el.height }}
                                position={{ x: el.x, y: el.y }}
                                onDragStop={(e, d) => updateElement(el.id, { x: d.x, y: d.y })}
                                onResizeStop={(e, direction, ref, delta, position) => {
                                    const newWidth = parseInt(ref.style.width);
                                    const newHeight = parseInt(ref.style.height);
                                    let changes = {
                                        width: newWidth,
                                        height: newHeight,
                                        ...position,
                                    };

                                    // Auto-scale font size for Text and Company Details
                                    if (el.type === 'text' || el.type === 'company-details') {
                                        // Calculate scale based on Height change (usually most relevant for single-line text blocks)
                                        // or use the larger of width/height ratio to ensure it grows
                                        const scaleFactor = newHeight / el.height;

                                        if (el.type === 'text') {
                                            changes.fontSize = Math.max(12, Math.round(el.fontSize * scaleFactor));
                                        } else if (el.type === 'company-details') {
                                            changes.fontSize = Math.max(10, Math.round((el.fontSize || 16) * scaleFactor));
                                        }
                                    }

                                    updateElement(el.id, changes);
                                }}
                                bounds="parent"
                                lockAspectRatio={el.type === 'image' || el.type === 'logo'}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedId(el.id);
                                }}
                                className={`border-2 ${selectedId === el.id ? 'border-emerald-500 z-50' : 'border-transparent hover:border-blue-300/30'}`}
                                style={{ zIndex: el.zIndex }}
                            >
                                {/* Element Content Renderer */}
                                <div className="w-full h-full relative group">

                                    {el.type === 'image' && (
                                        <img src={el.src} className="w-full h-full object-cover pointer-events-none" alt="Asset" />
                                    )}

                                    {el.type === 'text' && (
                                        <div
                                            className="w-full h-full flex items-center justify-center outline-none"
                                            style={{
                                                color: el.color, fontSize: el.fontSize,
                                                fontFamily: el.fontFamily, fontWeight: el.fontWeight,
                                                textAlign: el.textAlign
                                            }}
                                            contentEditable={selectedId === el.id}
                                            suppressContentEditableWarning
                                            onBlur={(e) => updateElement(el.id, { content: e.target.innerText })}
                                        >
                                            {el.content}
                                        </div>
                                    )}

                                    {el.type === 'rate-table' && (
                                        <>
                                            {el.theme === 'pill' ? (
                                                <div className="w-full h-full flex items-center justify-evenly px-4 gap-4 overflow-hidden">
                                                    {metalRates
                                                        .filter(rate => !el.visiblePurities || el.visiblePurities.includes(`${rate.metalType} ${rate.purity}`))
                                                        .map((rate, i) => (
                                                            <div key={i} className="flex bg-white rounded-lg overflow-hidden shadow-md text-sm whitespace-nowrap transform hover:scale-105 transition-transform">
                                                                <div className="bg-gray-100 px-4 py-3 font-bold text-gray-800 flex items-center uppercase tracking-wider border-r border-gray-200">
                                                                    {rate.metalType} {rate.purity}
                                                                </div>
                                                                <div className="px-4 py-3 font-bold text-black flex items-center text-lg">
                                                                    ₹{rate.rate} <span className="text-gray-400 text-xs ml-1 font-normal">/g</span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                </div>
                                            ) : (
                                                <div className={`w-full h-full p-4 ${el.theme === 'light' ? 'bg-white text-black' : 'bg-black/50 backdrop-blur-sm text-white border border-white/20'} rounded-xl`}>
                                                    <h3 className="text-center font-bold uppercase tracking-widest text-sm mb-2 opacity-80">Today's Gold Rate</h3>
                                                    <div className="grid grid-cols-2 gap-4 text-center">
                                                        {metalRates
                                                            .filter(rate => !el.visiblePurities || el.visiblePurities.includes(`${rate.metalType} ${rate.purity}`))
                                                            .map((rate, i) => (
                                                                <div key={i} className="flex flex-col">
                                                                    <span className="text-xs opacity-60 uppercase">{rate.metalType} {rate.purity}</span>
                                                                    <span className="text-xl font-bold">₹{rate.rate}</span>
                                                                </div>
                                                            ))}
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}

                                    {el.type === 'company-details' && theme.companyProfile && (
                                        <div
                                            className="w-full h-full flex flex-col items-center justify-center text-center"
                                            style={{ fontSize: el.fontSize || 16 }}
                                        >
                                            {theme.companyProfile.logoUrl && (
                                                <img src={`${getServerUrl()}${theme.companyProfile.logoUrl}`} alt="Logo" className="h-[2em] object-contain mb-2" />
                                            )}
                                            <h2
                                                className="font-bold text-yellow-500 uppercase tracking-widest leading-none"
                                                style={{ fontSize: '2em' }}
                                            >
                                                {theme.companyProfile.companyName}
                                            </h2>
                                            <p className="mt-1 opacity-80" style={{ fontSize: '0.75em' }}>{theme.companyProfile.address}, {theme.companyProfile.city}</p>
                                            <p className="font-mono mt-1" style={{ fontSize: '0.75em' }}>{theme.companyProfile.phone}</p>
                                        </div>
                                    )}

                                    {/* Delete Button (Visible when selected) */}

                                    {selectedId === el.id && (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); deleteElement(el.id); }}
                                            className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full p-1 shadow-lg hover:scale-110 transition-transform z-50"
                                        >
                                            <FiTrash2 size={12} />
                                        </button>
                                    )}
                                </div>
                            </Rnd>
                        ))}
                    </div>
                </div>
            </div>

            {/* RIGHT SIDEBAR - PROPERTY INSPECTOR */}
            {selectedElement && (
                <div className="w-64 bg-gray-900 border-l border-gray-800 p-4 flex flex-col z-10 overflow-y-auto">
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Properties</h3>

                    {/* Common Size Properties */}
                    <div className="space-y-4 mb-6 border-b border-gray-800 pb-4">

                        {/* Layer Controls */}
                        <div>
                            <label className="text-xs text-gray-500 block mb-1">Layer Position</label>
                            <div className="flex bg-gray-800 rounded p-1 gap-1">
                                <button onClick={() => moveLayer('back')} title="Send to Back" className="flex-1 p-1 hover:bg-gray-700 rounded flex justify-center"><FiChevronsDown /></button>
                                <button onClick={() => moveLayer('backward')} title="Send Backward" className="flex-1 p-1 hover:bg-gray-700 rounded flex justify-center"><FiChevronDown /></button>
                                <button onClick={() => moveLayer('forward')} title="Bring Forward" className="flex-1 p-1 hover:bg-gray-700 rounded flex justify-center"><FiChevronUp /></button>
                                <button onClick={() => moveLayer('front')} title="Bring to Front" className="flex-1 p-1 hover:bg-gray-700 rounded flex justify-center"><FiChevronsUp /></button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="text-xs text-gray-500 block mb-1">Width</label>
                                <input
                                    type="number"
                                    value={selectedElement.width}
                                    onChange={(e) => updateElement(selectedElement.id, { width: parseInt(e.target.value) })}
                                    className="w-full bg-gray-800 border border-gray-700 rounded p-1 text-xs text-white"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-gray-500 block mb-1">Height</label>
                                <input
                                    type="number"
                                    value={selectedElement.height}
                                    onChange={(e) => updateElement(selectedElement.id, { height: parseInt(e.target.value) })}
                                    className="w-full bg-gray-800 border border-gray-700 rounded p-1 text-xs text-white"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="text-xs text-gray-500 block mb-1">X</label>
                                <input
                                    type="number"
                                    value={selectedElement.x}
                                    onChange={(e) => updateElement(selectedElement.id, { x: parseInt(e.target.value) })}
                                    className="w-full bg-gray-800 border border-gray-700 rounded p-1 text-xs text-white"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-gray-500 block mb-1">Y</label>
                                <input
                                    type="number"
                                    value={selectedElement.y}
                                    onChange={(e) => updateElement(selectedElement.id, { y: parseInt(e.target.value) })}
                                    className="w-full bg-gray-800 border border-gray-700 rounded p-1 text-xs text-white"
                                />
                            </div>
                        </div>
                    </div>

                    {selectedElement.type === 'text' && (
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs text-gray-500 block mb-1">Color</label>
                                <div className="flex gap-2 flex-wrap">
                                    {['#ffffff', '#000000', '#facc15', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6'].map(c => (
                                        <button
                                            key={c}
                                            className={`w-6 h-6 rounded-full border ${selectedElement.color === c ? 'border-white' : 'border-gray-700'}`}
                                            style={{ backgroundColor: c }}
                                            onClick={() => updateElement(selectedElement.id, { color: c })}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs text-gray-500 block mb-1">Font Size</label>
                                <input
                                    type="range" min="12" max="200"
                                    value={selectedElement.fontSize}
                                    onChange={(e) => updateElement(selectedElement.id, { fontSize: parseInt(e.target.value) })}
                                    className="w-full accent-emerald-500"
                                />
                                <div className="text-right text-xs text-gray-400">{selectedElement.fontSize}px</div>
                            </div>

                            <div>
                                <label className="text-xs text-gray-500 block mb-1">Alignment</label>
                                <div className="flex bg-gray-800 rounded p-1">
                                    {['left', 'center', 'right'].map(align => (
                                        <button
                                            key={align}
                                            onClick={() => updateElement(selectedElement.id, { textAlign: align })}
                                            className={`flex-1 py-1 text-xs capitalize rounded ${selectedElement.textAlign === align ? 'bg-gray-700 text-white' : 'text-gray-500'}`}
                                        >
                                            {align}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {selectedElement.type === 'rate-table' && (
                        <div>
                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Table Style</h3>
                            <div className="flex bg-gray-800 rounded p-1 mb-4">
                                {['dark', 'light', 'pill'].map(t => (
                                    <button
                                        key={t}
                                        onClick={() => updateElement(selectedElement.id, { theme: t })}
                                        className={`flex-1 py-1 text-xs capitalize rounded ${selectedElement.theme === t ? 'bg-gray-700 text-white' : 'text-gray-500'}`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>

                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Visible Rates</h3>
                            <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                                {metalRates.map((rate, i) => {
                                    const key = `${rate.metalType} ${rate.purity}`;
                                    // Default to true if visiblePurities is undefined
                                    const isVisible = !selectedElement.visiblePurities || selectedElement.visiblePurities.includes(key);

                                    return (
                                        <div key={i} className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                id={`check-${i}`}
                                                checked={isVisible}
                                                onChange={(e) => {
                                                    // Initialize with all if undefined
                                                    const current = selectedElement.visiblePurities || metalRates.map(r => `${r.metalType} ${r.purity}`);
                                                    let updated;
                                                    if (e.target.checked) {
                                                        updated = [...current, key];
                                                    } else {
                                                        updated = current.filter(k => k !== key);
                                                    }
                                                    updateElement(selectedElement.id, { visiblePurities: updated });
                                                }}
                                                className="rounded bg-gray-800 border-gray-700 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-gray-900"
                                            />
                                            <label htmlFor={`check-${i}`} className="text-xs text-gray-300 cursor-pointer select-none">
                                                {rate.metalType} {rate.purity}
                                            </label>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}

        </div>
    );
}
