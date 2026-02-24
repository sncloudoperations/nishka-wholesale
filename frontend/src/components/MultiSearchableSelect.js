import React, { useState, useRef, useEffect } from 'react';
import { FiSearch, FiChevronDown, FiX } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const MultiSearchableSelect = ({ options, value = [], onChange, placeholder = "Select options", className = "", disabled = false }) => {
    const { theme } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const wrapperRef = useRef(null);
    const inputRef = useRef(null);

    // Filter available options
    const filteredOptions = (options || []).filter(opt =>
        (opt.label || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Handle clicking outside to close
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Focus input when opening
    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    const handleSelect = (val) => {
        if (value.includes(val)) {
            // Remove if already selected
            onChange(value.filter(v => v !== val));
        } else {
            // Add if not selected
            onChange([...value, val]);
        }
        setSearchTerm('');
    };

    const removeTag = (e, val) => {
        e.stopPropagation();
        onChange(value.filter(v => v !== val));
    };

    // Get selected labels for display (if space permits or verify)
    // Actually, we render tags inside the box
    const selectedLabels = (options || []).filter(opt => value.includes(opt.value));

    return (
        <div className={`relative ${className}`} ref={wrapperRef}>
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`min-h-[38px] bg-white border rounded-lg px-2 py-1 flex items-center justify-between cursor-pointer transition-all shadow-sm ${isOpen ? 'border-primary ring-2 ring-primary/20' : 'border-slate-200 hover:border-slate-300'} ${disabled ? "opacity-60 cursor-not-allowed bg-slate-50" : ""}`}
                style={!disabled && isOpen ? { borderColor: theme.primaryColor, boxShadow: `0 0 0 2px ${theme.primaryColor}33` } : {}}
            >
                <div className="flex flex-wrap gap-1 w-full">
                    {selectedLabels.length > 0 ? (
                        selectedLabels.map(opt => (
                            <span
                                key={opt.value}
                                className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-xs font-semibold flex items-center gap-1 border border-slate-200"
                            >
                                {opt.label}
                                <button
                                    onClick={(e) => removeTag(e, opt.value)}
                                    className="hover:text-red-500 rounded-full hover:bg-slate-200 p-0.5 transition-colors"
                                >
                                    <FiX size={12} />
                                </button>
                            </span>
                        ))
                    ) : (
                        <span className="text-slate-400 text-sm px-1 font-medium">{placeholder}</span>
                    )}
                </div>
                <FiChevronDown className={`text-slate-400 shrink-0 ml-2 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} size={16} />
            </div>

            {isOpen && !disabled && (
                <div className="absolute z-[9999] top-full left-0 w-full mt-1 bg-white border border-slate-200 shadow-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                        <div className="relative">
                            <FiSearch className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input
                                ref={inputRef}
                                type="text"
                                className="w-full pl-8 pr-2 py-1.5 text-xs bg-white border border-slate-200 rounded focus:outline-none transition-all"
                                style={searchTerm ? { borderColor: theme.primaryColor, boxShadow: `0 0 0 1px ${theme.primaryColor}33` } : {}}
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto py-1">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => {
                                const isSelected = value.includes(opt.value);
                                return (
                                    <div
                                        key={opt.value}
                                        onClick={() => handleSelect(opt.value)}
                                        className={`px-3 py-2 text-[12px] cursor-pointer transition-colors flex justify-between items-center ${isSelected ? 'bg-slate-50 text-slate-900 font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
                                        style={isSelected ? { color: theme.primaryColor } : {}}
                                    >
                                        {opt.label}
                                        {isSelected && <FiCheckCircle size={14} />}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                                No results found
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// Minimal icon for check
const FiCheckCircle = ({ size, className }) => (
    <svg
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
        height={size}
        width={size}
        className={className}
        xmlns="http://www.w3.org/2000/svg"
    >
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
        <polyline points="22 4 12 14.01 9 11.01"></polyline>
    </svg>
);

export default MultiSearchableSelect;
