import React, { useState, useRef, useEffect } from 'react';
import { FiSearch, FiChevronDown, FiX } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

const SearchableSelect = ({ options, value, onChange, placeholder = "Select option", className = "", variant = "standard", disabled = false, fixed = false, multiple = false }) => {
    const { theme } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
    const wrapperRef = useRef(null);
    const inputRef = useRef(null);

    // Handle single or multiple values
    const selectedOption = multiple
        ? (options || []).filter(opt => (value || []).includes(opt.value))
        : (options || []).find(opt => opt.value == value);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
        // Calculate position for fixed positioning
        if (isOpen && (variant === 'grid' || fixed) && wrapperRef.current) {
            const rect = wrapperRef.current.getBoundingClientRect();
            setDropdownPosition({
                top: rect.bottom,
                left: rect.left,
                width: rect.width
            });
        }
    }, [isOpen, variant, fixed]);

    const filteredOptions = (options || []).filter(opt =>
        (opt.label || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleSelect = (val) => {
        if (multiple) {
            const currentValues = Array.isArray(value) ? value : [];
            const newValues = currentValues.includes(val)
                ? currentValues.filter(v => v !== val)
                : [...currentValues, val];
            onChange(newValues, (options || []).filter(opt => newValues.includes(opt.value)));
            // Don't close on selection for multi-select
        } else {
            const option = options.find(opt => opt.value === val);
            onChange(val, option);
            setIsOpen(false);
            setSearchTerm('');
        }
    };

    // Grid Variant Styles
    const baseStyles = "w-full h-full flex items-center justify-between cursor-pointer transition-all group";
    const standardStyles = `min-h-[38px] bg-gray-50 border rounded px-3 shadow-sm ${isOpen ? 'border-primary ring-2 ring-primary/20 bg-white' : 'border-slate-200 hover:border-slate-300'}`;
    const gridStyles = `min-h-[24px] bg-transparent px-1 focus:bg-white ${isOpen ? 'bg-white' : ''} ${className.includes('text-right') ? 'justify-end' : ''}`;
    const disabledStyles = "opacity-60 cursor-not-allowed bg-slate-50 border-slate-200";

    const containerClass = variant === 'grid' ? gridStyles : standardStyles;

    // Render logic for trigger button content
    const renderTriggerContent = () => {
        if (multiple) {
            if (!selectedOption || selectedOption.length === 0) return placeholder;
            if (selectedOption.length === 1) return selectedOption[0].label;
            return `${selectedOption.length} selected`;
        }
        return selectedOption ? selectedOption.label : (variant === 'grid' ? '' : placeholder);
    };

    return (
        <div className={`relative ${variant !== 'grid' ? className : 'h-full w-full'}`} ref={wrapperRef}>
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`${baseStyles} ${containerClass} ${disabled ? disabledStyles : ''}`}
                style={!disabled && variant !== 'grid' && isOpen ? { borderColor: theme.primaryColor, boxShadow: `0 0 0 2px ${theme.primaryColor}33` } : {}}
            >
                <span className={`text-xs truncate ${selectedOption ? 'text-slate-800 font-semibold' : 'text-slate-400 font-medium'} ${variant === 'grid' ? 'w-full' : ''} ${className.includes('text-right') ? 'text-right' : ''}`}>
                    {renderTriggerContent()}
                </span>
                {variant !== 'grid' && <FiChevronDown className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} size={16} />}
            </div>

            {isOpen && (
                <div
                    className={`${(variant === 'grid' || fixed) ? 'fixed' : 'absolute'} z-[9999] ${(variant === 'grid' || fixed) ? '' : 'top-full left-0'} w-full mt-1 bg-white border border-slate-200 shadow-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-100`}
                    style={(variant === 'grid' || fixed) ? {
                        top: `${dropdownPosition.top}px`,
                        left: `${dropdownPosition.left}px`,
                        width: `${Math.max(dropdownPosition.width, 180)}px`
                    } : {}}
                >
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
                            (() => {
                                const groups = {};
                                const ungrouped = [];

                                filteredOptions.forEach(opt => {
                                    if (opt.groupName) {
                                        if (!groups[opt.groupName]) groups[opt.groupName] = [];
                                        groups[opt.groupName].push(opt);
                                    } else {
                                        ungrouped.push(opt);
                                    }
                                });

                                const renderOption = (opt) => {
                                    const isSelected = multiple
                                        ? (value || []).some(v => v == opt.value)
                                        : value == opt.value;

                                    return (
                                        <div
                                            key={opt.value}
                                            onClick={() => handleSelect(opt.value)}
                                            className={`px-3 py-2 text-[12px] cursor-pointer transition-colors flex items-center justify-between ${isSelected ? 'bg-slate-100 font-bold' : 'hover:bg-slate-50 text-slate-700'}`}
                                            style={isSelected ? { color: theme.primaryColor } : {}}
                                        >
                                            <span className="truncate flex-1">{opt.label}</span>
                                            {multiple && isSelected && <span className="text-xs ml-2">✓</span>}
                                        </div>
                                    );
                                };

                                return (
                                    <>
                                        {Object.entries(groups).map(([groupName, groupOptions]) => (
                                            <div key={groupName} className="mb-1">
                                                <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 border-y border-slate-100/50">
                                                    {groupName}
                                                </div>
                                                {groupOptions.map(renderOption)}
                                            </div>
                                        ))}
                                        {ungrouped.map(renderOption)}
                                    </>
                                );
                            })()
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

export default SearchableSelect;
