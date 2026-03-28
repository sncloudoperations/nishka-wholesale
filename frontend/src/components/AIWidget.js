import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { IoSend, IoClose, IoSparkles, IoSparklesOutline } from 'react-icons/io5';
import { FiMinimize2, FiMaximize2 } from 'react-icons/fi';
import { getServerUrl } from '@/lib/api';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import ReactMarkdown from 'react-markdown';

const AIWidget = ({ isOpen, onClose }) => {
    const [isMinimized, setIsMinimized] = useState(false);
    const [messages, setMessages] = useState([
        { role: 'assistant', text: 'Hello! I am your Jewellery ERP Assistant. How can I help you today?' }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedImage, setSelectedImage] = useState(null);
    const messagesEndRef = useRef(null);
    const { theme } = useTheme();

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        if (isOpen && !isMinimized) {
            scrollToBottom();
        }
    }, [messages, isOpen, isMinimized]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setIsLoading(true);

        try {
            const history = messages.map(m => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.text }]
            }));

            const res = await api.post('/ai/chat', { message: userMsg, history });
            setMessages(prev => [...prev, {
                role: 'assistant',
                text: res.data.response,
                images: res.data.images || (res.data.image ? [res.data.image] : [])
            }]);
        } catch (error) {
            setMessages(prev => [...prev, { role: 'assistant', text: 'Sorry, I encountered an error. Please try again later.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed bottom-20 right-6 z-[100] pointer-events-none">
            <AnimatePresence>
                {isOpen && !isMinimized && (
                    <motion.div
                        initial={{ y: 20, opacity: 0, scale: 0.95 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: 20, opacity: 0, scale: 0.95 }}
                        className="pointer-events-auto w-80 md:w-96 h-[500px] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-100"
                    >
                        {/* Header */}
                        <div
                            className="p-4 flex items-center justify-between text-white"
                            style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || '#4f46e5'})` }}
                        >
                            <div className="flex items-center gap-2">
                                <IoSparklesOutline className="text-xl" />
                                <div>
                                    <h3 className="text-sm font-bold leading-none">AI Assistant</h3>
                                    <span className="text-[10px] opacity-80 uppercase tracking-widest font-bold">Online</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button onClick={() => setIsMinimized(true)} className="p-1 hover:bg-white/10 rounded">
                                    <FiMinimize2 />
                                </button>
                                <button onClick={onClose} className="p-1 hover:bg-white/10 rounded">
                                    <IoClose className="text-xl" />
                                </button>
                            </div>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
                            {messages.map((msg, i) => (
                                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[85%] p-3 rounded-2xl text-sm shadow-sm ${msg.role === 'user'
                                        ? 'text-white rounded-tr-none'
                                        : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none'
                                        }`}
                                        style={msg.role === 'user' ? { backgroundColor: theme.primaryColor } : {}}
                                    >
                                        <div className="prose prose-sm max-w-none">
                                            <ReactMarkdown
                                                components={{
                                                    p: ({ node, ...props }) => <p className="mb-0" {...props} />,
                                                    a: ({ node, ...props }) => <a className="text-blue-500 underline" {...props} />,
                                                    img: ({ node, ...props }) => {
                                                        return <img className="rounded-lg mt-2 mb-2 shadow-md w-full" loading="lazy" {...props} />
                                                    }
                                                }}
                                            >
                                                {msg.text}
                                            </ReactMarkdown>
                                        </div>

                                        {/* Screenshot Gallery */}
                                        {msg.role === 'assistant' && msg.images && msg.images.length > 0 && (
                                            <div className="mt-3">
                                                <div className="flex items-center gap-1.5 mb-1.5 text-[9px] text-slate-400 font-bold uppercase tracking-widest">
                                                    <IoSparklesOutline className="text-primary" />
                                                    <span>Module Gallery</span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    {msg.images.map((img, idx) => (
                                                        <div
                                                            key={idx}
                                                            className="relative aspect-video rounded-lg overflow-hidden shadow-sm border border-gray-100 group cursor-pointer"
                                                            onClick={() => setSelectedImage(`${getServerUrl()}${img}`)}
                                                        >
                                                            <img
                                                                src={`${getServerUrl()}${img}`}
                                                                alt={`Screenshot ${idx + 1}`}
                                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                                loading="lazy"
                                                                onError={(e) => {
                                                                    e.target.onerror = null;
                                                                    e.target.src = 'https://placeholder.com/600x400?text=No+Preview';
                                                                }}
                                                            />
                                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                            {isLoading && (
                                <div className="flex justify-start">
                                    <div className="bg-white border border-gray-100 p-3 rounded-2xl rounded-tl-none flex gap-1">
                                        <span className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce"></span>
                                        <span className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                                        <span className="w-1.5 h-1.5 bg-gray-300 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Image Modal for Widget */}
                        <AnimatePresence>
                            {selectedImage && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="fixed inset-0 z-[110] bg-black/95 flex items-center justify-center p-4 pointer-events-auto"
                                    onClick={() => setSelectedImage(null)}
                                >
                                    <motion.img
                                        initial={{ scale: 0.9, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        src={selectedImage}
                                        className="max-w-full max-h-[80vh] rounded-xl shadow-2xl object-contain"
                                        onClick={(e) => e.stopPropagation()}
                                    />
                                    <button
                                        className="absolute top-4 right-4 text-white text-3xl font-light"
                                        onClick={() => setSelectedImage(null)}
                                    >
                                        &times;
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Input */}
                        <form onSubmit={handleSend} className="p-3 bg-white border-t border-gray-100 flex gap-2">
                            <input
                                type="text"
                                placeholder="Ask about POS, Sales..."
                                className="flex-1 px-4 py-2 bg-gray-100 rounded-full text-sm focus:outline-none focus:ring-2 focus:bg-white transition-all ring-offset-0 focus:ring-[var(--tw-ring-color)]"
                                style={{ '--tw-ring-color': `${theme.primaryColor}33` }}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                            />
                            <button
                                type="submit"
                                disabled={!input.trim() || isLoading}
                                className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-md active:scale-90 transition-all disabled:opacity-50 disabled:scale-100"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                <IoSend className="text-sm translate-x-0.5" />
                            </button>
                        </form>
                    </motion.div>
                )}

                {isOpen && isMinimized && (
                    <motion.button
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 20, opacity: 0 }}
                        onClick={() => setIsMinimized(false)}
                        className="pointer-events-auto h-12 px-4 rounded-full shadow-lg flex items-center gap-2 text-white font-bold text-sm"
                        style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || '#4f46e5'})` }}
                    >
                        <IoSparklesOutline />
                        AI Assistant
                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shadow-[0_0_8px_rgba(74,222,128,0.8)]"></div>
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
};

export default AIWidget;
