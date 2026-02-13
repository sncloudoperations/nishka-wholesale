import React from 'react';
import { LABEL_SHAPES } from './labelShapes';

const PropertiesPanel = ({ selectedElement, onChange, onDelete, canvasProps, onCanvasChange }) => {

    if (!selectedElement) {
        return (
            <div className="w-72 bg-white border-l border-slate-200 h-full p-4 flex flex-col">
                <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-4">Canvas Settings</h3>
                <div className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Label Shape</label>
                        <select
                            value={canvasProps.shape || 'rectangular'}
                            onChange={e => onCanvasChange('shape', e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold bg-white"
                        >
                            {LABEL_SHAPES.map(shape => (
                                <option key={shape.id} value={shape.id}>{shape.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Label Width (mm)</label>
                        <input type="number" value={canvasProps.widthMm} onChange={e => onCanvasChange('widthMm', e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold" />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Label Height (mm)</label>
                        <input type="number" value={canvasProps.heightMm} onChange={e => onCanvasChange('heightMm', e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-bold" />
                    </div>
                </div>
                <div className="flex-1 flex items-center justify-center text-slate-300 text-sm font-medium mt-10">
                    Select an element to edit properties
                </div>
            </div>
        );
    }

    return (
        <div className="w-72 bg-white border-l border-slate-200 h-full flex flex-col overflow-y-auto">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-sm font-bold text-slate-800">Properties</h3>
                <button onClick={onDelete} className="text-xs text-red-500 font-bold hover:bg-red-50 px-2 py-1 rounded">
                    Delete
                </button>
            </div>

            <div className="p-4 space-y-4">
                {/* Position */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">X (mm)</label>
                        <input type="number" value={selectedElement.xPosition} onChange={e => onChange(selectedElement.id, { xPosition: parseFloat(e.target.value) })}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm" />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Y (mm)</label>
                        <input type="number" value={selectedElement.yPosition} onChange={e => onChange(selectedElement.id, { yPosition: parseFloat(e.target.value) })}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm" />
                    </div>
                </div>

                {/* Dimensions */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Width (mm)</label>
                        <input type="number" value={selectedElement.width || ''} onChange={e => onChange(selectedElement.id, { width: parseFloat(e.target.value) })}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm" />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Height (mm)</label>
                        <input type="number" value={selectedElement.height || ''} onChange={e => onChange(selectedElement.id, { height: parseFloat(e.target.value) })}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm" />
                    </div>
                </div>

                {/* Text Content */}
                {selectedElement.type === 'TEXT' && (
                    <>
                        {!selectedElement.fieldName && (
                            <div>
                                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Static Text</label>
                                <input type="text" value={selectedElement.staticText || ''} onChange={e => onChange(selectedElement.id, { staticText: e.target.value })}
                                    className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm" />
                            </div>
                        )}
                        {selectedElement.fieldName && (
                            <div>
                                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Mapped Field</label>
                                <div className="px-2 py-1.5 bg-slate-100 rounded text-sm text-slate-600 font-mono">
                                    {selectedElement.fieldName}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Font Size</label>
                                <input type="number" value={selectedElement.fontSize} onChange={e => onChange(selectedElement.id, { fontSize: parseInt(e.target.value) })}
                                    className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm" />
                            </div>
                            <div className="flex items-end pb-2">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="checkbox" checked={selectedElement.isBold} onChange={e => onChange(selectedElement.id, { isBold: e.target.checked })}
                                        className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary" />
                                    <span className="text-sm font-bold text-slate-700">Bold</span>
                                </label>
                            </div>
                        </div>
                    </>
                )}

                {/* Rotation */}
                <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Rotation</label>
                    <select value={selectedElement.rotation} onChange={e => onChange(selectedElement.id, { rotation: parseInt(e.target.value) })}
                        className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm font-medium">
                        <option value={0}>0 Degrees</option>
                        <option value={90}>90 Degrees</option>
                        <option value={180}>180 Degrees</option>
                        <option value={270}>270 Degrees</option>
                    </select>
                </div>
            </div>
        </div>
    );
};

export default PropertiesPanel;
