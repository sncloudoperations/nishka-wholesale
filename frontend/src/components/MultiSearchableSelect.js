import React, { useState, useRef, useEffect } from 'react';
import { FiSearch, FiChevronDown, FiX } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const MultiSearchableSelect = ({ options, value = [], onChange, placeholder = "Select options", className = "", disabled = false, fixed = false }) => {
    const { theme } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
    const wrapperRef = useRef(null);
    const dropdownRef = useRef(null);
    const inputRef = useRef(null);

    // Filter available options
    const filteredOptions = (options || []).filter(opt =>
        (opt.label || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const updateDropdownPosition = React.useCallback(() => {
        if (isOpen && fixed && wrapperRef.current) {
            const rect = wrapperRef.current.getBoundingClientRect();
            setDropdownPosition({
                top: rect.bottom,
                left: rect.left,
                width: rect.width
            });
        }
    }, [isOpen, fixed]);

    // Handle clicking outside to close
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && wrapperRef.current.contains(event.target)) return;
            if (dropdownRef.current && dropdownRef.current.contains(event.target)) return;
            setIsOpen(false);
        };

        if (isOpen) {
            window.addEventListener('scroll', updateDropdownPosition, true);
            window.addEventListener('resize', updateDropdownPosition);
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            window.removeEventListener('scroll', updateDropdownPosition, true);
            window.removeEventListener('resize', updateDropdownPosition);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen, updateDropdownPosition]);

    React.useLayoutEffect(() => {
        if (isOpen) {
            updateDropdownPosition();
        }
    }, [isOpen, updateDropdownPosition]);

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
                className={`min-h-[38px] bg-slate-50 border rounded-xl px-2 py-1 flex items-center justify-between cursor-pointer transition-all ${isOpen ? 'border-primary ring-2 ring-primary/10 bg-white' : 'border-slate-200 hover:border-slate-300'} ${disabled ? "opacity-60 cursor-not-allowed bg-slate-50 border-slate-200" : ""}`}
                style={!disabled && isOpen ? { borderColor: theme.primaryColor, boxShadow: `0 0 0 2px ${theme.primaryColor}1a` } : {}}
            >
                <div className="flex flex-wrap gap-1 items-center py-0.5">
                    {selectedLabels.length > 0 ? (
                        selectedLabels.map(opt => (
                            <span
                                key={opt.value}
                                className="bg-white text-slate-700 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1.5 border border-slate-200 shadow-sm"
                            >
                                {opt.label}
                                <button
                                    onClick={(e) => removeTag(e, opt.value)}
                                    className="hover:text-red-500 rounded-full transition-colors"
                                >
                                    <FiX size={10} />
                                </button>
                            </span>
                        ))
                    ) : (
                        <span className="text-slate-400 text-xs px-2 font-bold uppercase tracking-wider">{placeholder}</span>
                    )}
                </div>
                <FiChevronDown className={`text-slate-400 shrink-0 ml-2 mr-2 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} size={16} />
            </div>

            {isOpen && !disabled && (
                <div 
                    ref={dropdownRef}
                    className={`${fixed ? 'fixed' : 'absolute'} z-[9999] ${fixed ? '' : 'top-full left-0'} w-full mt-1 bg-white border border-slate-200 shadow-2xl rounded-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100`}
                    style={fixed ? {
                        top: `${dropdownPosition.top + 4}px`,
                        left: `${dropdownPosition.left}px`,
                        width: `${dropdownPosition.width}px`,
                        backgroundColor: 'white',
                        boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
                        border: '1px solid #e2e8f0',
                        opacity: 1,
                        visibility: 'visible',
                        pointerEvents: 'auto'
                    } : {
                        pointerEvents: 'auto'
                    }}
                >
                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                            <input
                                ref={inputRef}
                                type="text"
                                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary/50 transition-all font-medium"
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto py-1 custom-scrollbar">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => {
                                const isSelected = value.includes(opt.value);
                                return (
                                    <div
                                        key={opt.value}
                                        onClick={() => handleSelect(opt.value)}
                                        className={`px-3 py-2 text-xs sm:text-sm cursor-pointer transition-all flex items-center justify-between gap-3 ${isSelected
                                            ? 'font-bold'
                                            : 'hover:bg-slate-100 text-slate-700 font-medium'
                                            }`}
                                        style={isSelected ? { backgroundColor: `${theme.primaryColor}12`, color: theme.primaryColor } : {}}
                                    >
                                        <span className="truncate">{opt.label}</span>
                                        {isSelected && <FiCheckCircle size={14} style={{ color: theme.primaryColor }} />}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-3 py-10 text-center">
                                <p className="text-xs text-slate-400 font-medium tracking-wide">No results found</p>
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
