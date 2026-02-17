import React, { useState, useRef, useEffect } from 'react';
import { Rnd } from 'react-rnd';
import { FaTimes, FaPalette } from 'react-icons/fa';

const StickyNote = ({ note, onUpdate, onDelete }) => {
    const [content, setContent] = useState(note.content || '');
    const [position, setPosition] = useState({ x: note.x, y: note.y });
    const [size, setSize] = useState({ width: note.width, height: note.height });
    const [color, setColor] = useState(note.color || '#feff9c');
    const [showColorPicker, setShowColorPicker] = useState(false);
    const debounceRef = useRef(null);

    const colors = [
        '#feff9c', // Yellow
        '#ff7eb9', // Pink
        '#7afcff', // Blue
        '#fff740', // Deep Yellow
        '#98ff98', // Green
        '#e1d5e7', // Purple
    ];

    // Sync state if props change (unlikely for own editing but good practice)
    useEffect(() => {
        setContent(note.content || '');
        setPosition({ x: note.x, y: note.y });
        setSize({ width: note.width, height: note.height });
        setColor(note.color || '#feff9c');
    }, [note.id]); // Only re-sync if ID changes to avoid loops

    const handleChange = (newContent) => {
        setContent(newContent);
        // Debounce save
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            onUpdate(note.id, { content: newContent });
        }, 1000);
    };

    const handleDragStop = (e, d) => {
        setPosition({ x: d.x, y: d.y });
        onUpdate(note.id, { x: d.x, y: d.y });
    };

    const handleResizeStop = (e, direction, ref, delta, position) => {
        setSize({
            width: ref.style.width,
            height: ref.style.height,
        });
        setPosition(position);
        onUpdate(note.id, {
            width: parseInt(ref.style.width),
            height: parseInt(ref.style.height),
            x: position.x,
            y: position.y,
        });
    };

    const handleColorChange = (newColor) => {
        setColor(newColor);
        setShowColorPicker(false);
        onUpdate(note.id, { color: newColor });
    };

    return (
        <Rnd
            size={{ width: size.width, height: size.height }}
            position={{ x: position.x, y: position.y }}
            onDragStop={handleDragStop}
            onResizeStop={handleResizeStop}
            minWidth={150}
            minHeight={150}
            bounds="window"
            dragHandleClassName="note-header"
            className="pointer-events-auto"
            style={{ zIndex: 9999 }} // Ensure it's on top
        >
            <div
                className="flex flex-col h-full shadow-lg rounded-sm overflow-hidden transition-colors duration-300"
                style={{ backgroundColor: color }}
            >
                {/* Header */}
                <div className="note-header h-8 flex justify-between items-center px-2 cursor-move border-b border-black/10 bg-black/5 hover:bg-black/10 transition">
                    <div className="relative">
                        <button
                            onClick={() => setShowColorPicker(!showColorPicker)}
                            className="text-gray-700 hover:text-black p-1 rounded-full hover:bg-black/10 transition"
                        >
                            <FaPalette size={12} />
                        </button>

                        {showColorPicker && (
                            <div className="absolute top-full left-0 mt-1 bg-white shadow-xl rounded p-2 flex gap-1 z-50 border">
                                {colors.map(c => (
                                    <button
                                        key={c}
                                        className="w-5 h-5 rounded-full border border-gray-300 hover:scale-110 transition"
                                        style={{ backgroundColor: c }}
                                        onClick={() => handleColorChange(c)}
                                    />
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => onDelete(note.id)}
                        className="text-gray-700 hover:text-red-500 p-1 rounded-full hover:bg-black/10 transition"
                    >
                        <FaTimes size={12} />
                    </button>
                </div>

                {/* Content */}
                <textarea
                    className="flex-1 w-full p-3 bg-transparent border-none resize-none focus:outline-none text-gray-800 placeholder-gray-500/50"
                    value={content}
                    onChange={(e) => handleChange(e.target.value)}
                    placeholder="Type your note here..."
                    style={{ fontFamily: '"Comic Sans MS", "Chalkboard SE", "Marker Felt", sans-serif' }}
                />
            </div>
        </Rnd>
    );
};

export default StickyNote;
