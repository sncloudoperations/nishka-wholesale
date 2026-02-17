import React, { useState, useEffect } from 'react';
import StickyNote from './StickyNote';
import { FaStickyNote } from 'react-icons/fa';
import axios from 'axios';
// import { toast } from 'react-hot-toast'; // Optional: for notifications

const NotesContainer = () => {
    const [notes, setNotes] = useState([]);
    const [isVisible, setIsVisible] = useState(false);
    const [loading, setLoading] = useState(false);

    // Helper to get token
    const getAuthHeader = () => {
        const token = localStorage.getItem('token');
        return token ? { Authorization: `Bearer ${token}` } : {};
    };

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

    useEffect(() => {
        if (isVisible) {
            fetchNotes();
        }
    }, [isVisible]);

    const fetchNotes = async () => {
        setLoading(true);
        try {
            const response = await axios.get(`${API_URL}/notes`, {
                headers: getAuthHeader()
            });
            setNotes(response.data);
        } catch (error) {
            console.error("Error fetching notes:", error);
        } finally {
            setLoading(false);
        }
    };

    const addNote = async () => {
        try {
            const response = await axios.post(`${API_URL}/notes`, {}, {
                headers: getAuthHeader()
            });
            setNotes([response.data, ...notes]);
            if (!isVisible) setIsVisible(true);
        } catch (error) {
            console.error("Error creating note:", error);
        }
    };

    const updateNote = async (id, updates) => {
        // Optimistic update
        setNotes(prev => prev.map(note => note.id === id ? { ...note, ...updates } : note));

        try {
            await axios.put(`${API_URL}/notes/${id}`, updates, {
                headers: getAuthHeader()
            });
        } catch (error) {
            console.error("Error updating note:", error);
            // Revert if needed (not implementing revert for simplicity here)
        }
    };

    const deleteNote = async (id) => {
        if (!window.confirm("Are you sure you want to delete this note?")) return;

        try {
            await axios.delete(`${API_URL}/notes/${id}`, {
                headers: getAuthHeader()
            });
            setNotes(notes.filter(n => n.id !== id));
        } catch (error) {
            console.error("Error deleting note:", error);
        }
    };

    return (
        <>
            {/* Floating Toggle Button */}
            <div className="fixed bottom-6 right-6 z-[10000] flex flex-col gap-3 items-end">
                {isVisible && (
                    <button
                        onClick={addNote}
                        className="bg-yellow-400 text-yellow-900 p-3 rounded-full shadow-lg hover:bg-yellow-300 transition-transform hover:scale-110 flex items-center justify-center"
                        title="Add New Note"
                    >
                        <span className="text-xl font-bold">+</span>
                    </button>
                )}

                <button
                    onClick={() => setIsVisible(!isVisible)}
                    className={`p-3 rounded-full shadow-lg transition-transform hover:scale-110 flex items-center justify-center ${isVisible ? 'bg-gray-800 text-white' : 'bg-yellow-400 text-yellow-900'
                        }`}
                    title={isVisible ? "Hide Notes" : "Show Notes"}
                >
                    <FaStickyNote size={24} />
                </button>
            </div>

            {/* Notes Layer */}
            {isVisible && (
                <div className="fixed inset-0 pointer-events-none z-[9998]">
                    <div className="w-full h-full relative">
                        {loading && notes.length === 0 && (
                            <div className="absolute top-10 right-20 bg-white p-2 rounded shadow pointer-events-auto">
                                Loading notes...
                            </div>
                        )}

                        {notes.map(note => (
                            <StickyNote
                                key={note.id}
                                note={note}
                                onUpdate={updateNote}
                                onDelete={deleteNote}
                            />
                        ))}
                    </div>
                </div>
            )}
        </>
    );
};

export default NotesContainer;
