import React, { useState, useEffect } from 'react';
import StickyNote from './StickyNote';
import { FaStickyNote } from 'react-icons/fa';
import axios from 'axios';
// import { toast } from 'react-hot-toast'; // Optional: for notifications
import { showDeleteConfirm } from '../utils/sweetAlert';

const NotesContainer = ({ isVisible, onClose }) => {
    const [notes, setNotes] = useState([]);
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
        }
    };

    const deleteNote = async (id) => {
        const result = await showDeleteConfirm('Delete Sticky Note', 'Are you sure you want to delete this note? This action cannot be undone.');
        if (result.isConfirmed) {
            try {
                await axios.delete(`${API_URL}/notes/${id}`, {
                    headers: getAuthHeader()
                });
                setNotes(notes.filter(n => n.id !== id));
            } catch (error) {
                console.error("Error deleting note:", error);
            }
        }
    };

    if (!isVisible) return null;

    return (
        <div className="fixed inset-0 pointer-events-none z-[9998]">
            <div className="w-full h-full relative">
                {/* Add Note Button (inside visible area) */}
                <div className="absolute top-20 right-6 pointer-events-auto z-[10000]">
                    <button
                        onClick={addNote}
                        className="bg-yellow-400 text-yellow-900 p-3 rounded-full shadow-lg hover:bg-yellow-300 transition-transform hover:scale-110 flex items-center justify-center"
                        title="Add New Note"
                    >
                        <span className="text-xl font-bold">+</span>
                    </button>
                </div>

                {loading && notes.length === 0 && (
                    <div className="absolute top-20 right-24 bg-white p-2 text-sm rounded shadow pointer-events-auto opacity-75">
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
    );
};

export default NotesContainer;
