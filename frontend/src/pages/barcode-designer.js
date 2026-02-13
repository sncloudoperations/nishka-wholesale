import React, { useState, useEffect } from 'react';

import ToolboxPanel from '../components/label-designer/ToolboxPanel';
import PropertiesPanel from '../components/label-designer/PropertiesPanel';
import DraggableElement from '../components/label-designer/DraggableElement';
import PreviewModal from '../components/label-designer/PreviewModal';
import { LABEL_SHAPES } from '../components/label-designer/labelShapes';
import api from '../lib/api';
import toast from 'react-hot-toast';

export default function BarcodeDesigner() {
    const [elements, setElements] = useState([]);
    const [selectedElementId, setSelectedElementId] = useState(null);
    const [canvasProps, setCanvasProps] = useState({
        name: 'New Template',
        widthMm: 50,
        heightMm: 25,
        heightMm: 25,
        printerDpi: 203,
        shape: 'rectangular'
    });
    const [templates, setTemplates] = useState([]);
    const [previewModalOpen, setPreviewModalOpen] = useState(false);
    const [previewZpl, setPreviewZpl] = useState('');
    const [scale, setScale] = useState(1);
    const [viewMode, setViewMode] = useState('DESIGN'); // DESIGN or RAW
    const [rawZpl, setRawZpl] = useState('');

    // Load templates on mount
    useEffect(() => {
        fetchTemplates();
    }, []);

    const fetchTemplates = async () => {
        try {
            const res = await api.get('/label-templates');
            setTemplates(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load templates');
        }
    };

    const handleLoadTemplate = (template) => {
        if (!confirm('Unsaved changes will be lost. Load template?')) return;

        setCanvasProps({
            name: template.name,
            widthMm: template.widthMm,
            heightMm: template.heightMm,
            printerDpi: template.printerDpi,
            shape: 'rectangular',
        });

        if (template.zplCode) {
            setViewMode('RAW');
            setRawZpl(template.zplCode);
        } else {
            setViewMode('DESIGN');
            setElements(template.elements.map(el => ({
                ...el,
                id: Date.now() + Math.random(),
            })));
        }
        toast.success('Template Loaded');
    };

    const handleDeleteTemplate = async (id) => {
        if (!confirm('Are you sure you want to delete this template?')) return;
        try {
            await api.delete(`/label-templates/${id}`);
            toast.success('Template deleted');
            fetchTemplates();
        } catch (err) {
            toast.error('Failed to delete template');
        }
    };

    const handleZoomIn = () => setScale(prev => Math.min(prev + 0.1, 3));
    const handleZoomOut = () => setScale(prev => Math.max(prev - 0.1, 0.5));

    const handleAddElement = (tool) => {
        const newElement = {
            id: Date.now(),
            ...tool,
            xPosition: 5,
            yPosition: 5,
        };
        setElements([...elements, newElement]);
        setSelectedElementId(newElement.id);
    };

    const handleUpdateElement = (id, updates) => {
        setElements(elements.map(el => el.id === id ? { ...el, ...updates } : el));
    };

    const handleDeleteElement = () => {
        if (selectedElementId) {
            setElements(elements.filter(el => el.id !== selectedElementId));
            setSelectedElementId(null);
        }
    };

    const handleSave = async () => {
        try {
            const payload = {
                ...canvasProps,
                elements: viewMode === 'DESIGN' ? elements : [],
                zplCode: viewMode === 'RAW' ? rawZpl : null
            };

            await api.post('/label-templates', payload);
            toast.success('Template Saved Successfully');
            fetchTemplates();
        } catch (err) {
            toast.error('Failed to save template');
            console.error(err);
        }
    };

    const handlePreview = async () => {
        try {
            const payload = {
                ...canvasProps,
                elements: viewMode === 'DESIGN' ? elements : [],
                zplCode: viewMode === 'RAW' ? rawZpl : null
            };

            const res = await api.post('/label-templates/preview-custom', payload);
            setPreviewZpl(res.data.zpl);
            setPreviewModalOpen(true);
        } catch (err) {
            console.error(err);
            toast.error('Failed to generate preview');
        }
    };

    const selectedElement = elements.find(el => el.id === selectedElementId);

    // Scale for display (mm to px)
    const MM_TO_PX = 4;

    const handleAutoDetect = () => {
        if (!rawZpl) return toast.error('Please paste ZPL code first');

        let widthDots = null;
        let heightDots = null;
        let dpi = canvasProps.printerDpi || 203;

        // Try to find ^PW (Print Width)
        const pwMatch = rawZpl.match(/\^PW(\d+)/);
        if (pwMatch) widthDots = parseInt(pwMatch[1]);

        // Try to find ^LL (Label Length)
        const llMatch = rawZpl.match(/\^LL(\d+)/);
        if (llMatch) heightDots = parseInt(llMatch[1]);

        if (!widthDots && !heightDots) {
            return toast.error('Could not find ^PW or ^LL commands in ZPL');
        }

        const dpmm = dpi / 25.4;
        const newProps = { ...canvasProps };

        if (widthDots) {
            newProps.widthMm = Math.round(widthDots / dpmm);
        }
        if (heightDots) {
            newProps.heightMm = Math.round(heightDots / dpmm);
        }

        setCanvasProps(newProps);
        toast.success(`Updated Size: ${newProps.widthMm}mm x ${newProps.heightMm}mm`);
    };

    return (

        <div className="h-[calc(100vh-64px)] flex flex-row bg-slate-50">
            {/* Sidebar: Saved Templates */}
            <div className="w-64 bg-white border-r border-slate-200 flex flex-col z-10">
                <div className="p-4 border-b border-slate-100 bg-slate-50">
                    <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Saved Templates</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {templates.length === 0 && (
                        <div className="text-center p-4 text-xs text-slate-400">No templates saved</div>
                    )}
                    {templates.map(t => (
                        <div key={t.id} className="group flex flex-col bg-white border border-slate-200 rounded-lg p-3 hover:border-primary transition-all shadow-sm">
                            <div className="flex justify-between items-start mb-2">
                                <span className="font-bold text-slate-700 text-sm truncate">{t.name}</span>
                                <button
                                    onClick={(e) => { e.stopPropagation(); handleDeleteTemplate(t.id); }}
                                    className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                    title="Delete"
                                >
                                    &times;
                                </button>
                            </div>
                            <div className="text-[10px] text-slate-500 mb-2">
                                {t.widthMm}x{t.heightMm}mm • {t.printerDpi} DPI
                                {t.zplCode && <span className="ml-1 px-1 py-0.5 bg-slate-100 rounded text-slate-600 font-mono">RAW</span>}
                            </div>
                            <button
                                onClick={() => handleLoadTemplate(t)}
                                className="w-full py-1.5 bg-slate-50 hover:bg-primary hover:text-white text-primary text-xs font-bold rounded border border-primary/20 hover:border-transparent transition-all"
                            >
                                Load
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
                {/* Header Toolbar */}
                <div className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between shadow-sm z-20">
                    <div className="flex items-center gap-4">
                        <h1 className="text-lg font-black text-slate-800 tracking-tight">Label Designer</h1>
                        <input
                            type="text"
                            className="text-sm font-bold border-none focus:ring-0 text-slate-600 bg-transparent placeholder-slate-400"
                            value={canvasProps.name}
                            onChange={e => setCanvasProps({ ...canvasProps, name: e.target.value })}
                            placeholder="Template Name"
                        />
                        {/* View Mode Toggle */}
                        <div className="flex bg-slate-100 p-1 rounded-lg">
                            <button
                                onClick={() => setViewMode('DESIGN')}
                                className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${viewMode === 'DESIGN' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Visual Designer
                            </button>
                            <button
                                onClick={() => setViewMode('RAW')}
                                className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${viewMode === 'RAW' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Raw ZPL
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {viewMode === 'DESIGN' && (
                            <div className="flex items-center bg-slate-100 rounded-lg p-1 mr-2">
                                <button onClick={handleZoomOut} className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-white rounded-md transition-colors font-bold">-</button>
                                <span className="text-xs font-bold text-slate-500 w-12 text-center">{Math.round(scale * 100)}%</span>
                                <button onClick={handleZoomIn} className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-white rounded-md transition-colors font-bold">+</button>
                            </div>
                        )}
                        <button onClick={handlePreview} className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-sm transition-all">Preview ZPL</button>
                        <button onClick={handleSave} className="px-4 py-1.5 bg-primary hover:bg-primary/90 text-white font-bold rounded-lg text-sm shadow-md shadow-primary/20 transition-all">Save Template</button>
                    </div>
                </div>

                {/* Main Workspace */}
                <div className="flex-1 flex overflow-hidden">
                    {viewMode === 'RAW' ? (
                        <div className="flex-1 flex bg-slate-100">
                            {/* ZPL Editor */}
                            <div className="flex-1 p-6">
                                <div className="w-full h-full bg-white rounded-xl shadow-lg border border-slate-200 p-4 flex flex-col">
                                    <h3 className="text-sm font-bold text-slate-700 mb-2">Paste Raw ZPL Code</h3>
                                    <textarea
                                        className="flex-1 w-full font-mono text-sm bg-slate-50 border border-slate-300 rounded-lg p-4 focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                                        value={rawZpl}
                                        onChange={(e) => setRawZpl(e.target.value)}
                                        placeholder="^XA..."
                                    />
                                </div>
                            </div>

                            {/* Right Sidebar: ZPL Configuration */}
                            <div className="w-80 bg-white border-l border-slate-200 flex flex-col z-10 p-4 overflow-y-auto">
                                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-4 border-b pb-2">ZPL Settings</h3>

                                <div className="space-y-4">
                                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
                                        <h4 className="text-xs font-bold text-blue-700 mb-1">Preview Dimensions</h4>
                                        <p className="text-xs text-blue-600 mb-3">
                                            For the preview to be accurate, these dimensions must match your ZPL code (^PW and ^LL).
                                        </p>
                                        <button
                                            onClick={handleAutoDetect}
                                            className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded shadow-sm transition-colors mb-2"
                                        >
                                            Auto-Detect from Code
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 block mb-1">Width (mm)</label>
                                            <input
                                                type="number"
                                                className="w-full text-sm border-slate-300 rounded-md focus:ring-primary focus:border-primary font-bold text-slate-700"
                                                value={canvasProps.widthMm}
                                                onChange={e => setCanvasProps({ ...canvasProps, widthMm: parseFloat(e.target.value) || 0 })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 block mb-1">Height (mm)</label>
                                            <input
                                                type="number"
                                                className="w-full text-sm border-slate-300 rounded-md focus:ring-primary focus:border-primary font-bold text-slate-700"
                                                value={canvasProps.heightMm}
                                                onChange={e => setCanvasProps({ ...canvasProps, heightMm: parseFloat(e.target.value) || 0 })}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-slate-500 block mb-1">Printer DPI</label>
                                        <select
                                            className="w-full text-sm border-slate-300 rounded-md focus:ring-primary focus:border-primary font-bold text-slate-700"
                                            value={canvasProps.printerDpi}
                                            onChange={e => setCanvasProps({ ...canvasProps, printerDpi: parseInt(e.target.value) })}
                                        >
                                            <option value={203}>203 DPI (8 dots/mm)</option>
                                            <option value={300}>300 DPI (12 dots/mm)</option>
                                            <option value={600}>600 DPI (24 dots/mm)</option>
                                        </select>
                                    </div>

                                    <div className="pt-4 border-t border-slate-100">
                                        <h4 className="text-xs font-bold text-slate-500 mb-2">Calculated Dots</h4>
                                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                                            <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                                <span className="block text-slate-400 font-mono">^PW</span>
                                                <span className="font-bold">{Math.round(canvasProps.widthMm * (canvasProps.printerDpi / 25.4))}</span>
                                            </div>
                                            <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                                <span className="block text-slate-400 font-mono">^LL</span>
                                                <span className="font-bold">{Math.round(canvasProps.heightMm * (canvasProps.printerDpi / 25.4))}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                        </div>
                    ) : (
                        <>
                            {/* Left: Toolbox */}
                            <ToolboxPanel onAddElement={handleAddElement} />

                            {/* Center: Canvas Area */}
                            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-10 relative">
                                {/* The Canvas */}
                                <div
                                    className="bg-white shadow-xl relative transition-transform duration-200 ease-out origin-center"
                                    style={{
                                        width: `${canvasProps.widthMm * MM_TO_PX}px`,
                                        height: `${canvasProps.heightMm * MM_TO_PX}px`,
                                        transform: `scale(${scale})`
                                    }}
                                    onClick={() => setSelectedElementId(null)}
                                >
                                    {/* Grid Lines (Optional) */}
                                    <div className="absolute inset-0 pointer-events-none opacity-20"
                                        style={{
                                            backgroundImage: `linear-gradient(#ccc 1px, transparent 1px), linear-gradient(90deg, #ccc 1px, transparent 1px)`,
                                            backgroundSize: `${MM_TO_PX}px ${MM_TO_PX}px`
                                        }}
                                    />

                                    {/* Label Shape Mask */}
                                    {(() => {
                                        const currentShape = LABEL_SHAPES.find(s => s.id === canvasProps.shape) || LABEL_SHAPES[0];
                                        return currentShape.mask ? currentShape.mask(canvasProps.widthMm, canvasProps.heightMm) : null;
                                    })()}

                                    {elements.map(el => (
                                        <DraggableElement
                                            key={el.id}
                                            element={el}
                                            isSelected={selectedElementId === el.id}
                                            onSelect={setSelectedElementId}
                                            onChange={handleUpdateElement}
                                            scale={scale} // Pass zoom scale if needed
                                        />
                                    ))}
                                </div>
                            </div>

                            <PropertiesPanel
                                selectedElement={selectedElement}
                                onChange={handleUpdateElement}
                                onDelete={handleDeleteElement}
                                canvasProps={canvasProps}
                                onCanvasChange={(key, val) => setCanvasProps({ ...canvasProps, [key]: val })}
                            />
                        </>
                    )}
                </div>
                <PreviewModal
                    isOpen={previewModalOpen}
                    onClose={() => setPreviewModalOpen(false)}
                    zpl={previewZpl}
                    width={canvasProps.widthMm}
                    height={canvasProps.heightMm}
                    shape={canvasProps.shape}
                    dpmm={canvasProps.printerDpi === 300 ? 12 : 8}
                />
            </div>
        </div>
    );
}
