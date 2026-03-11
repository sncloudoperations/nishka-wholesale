import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import { IoSend, IoSparkles, IoSparklesOutline, IoTrashOutline } from 'react-icons/io5';
import { FiChevronLeft, FiMessageSquare } from 'react-icons/fi';
import { getServerUrl } from '@/lib/api';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import ReactMarkdown from 'react-markdown';
import { useRouter } from 'next/router';

export default function AIChat() {
    const router = useRouter();
    const { theme } = useTheme();
    const [messages, setMessages] = useState([
        { role: 'assistant', text: 'Hello! I am your Jewellery ERP Assistant. I have been trained on your application modules. Ask me anything about Sales, Purchases, or Inventory!' }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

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
            setMessages(prev => [...prev, { role: 'assistant', text: res.data.response, image: res.data.image }]);
        } catch (error) {
            setMessages(prev => [...prev, { role: 'assistant', text: 'Sorry, I encountered an error. Please check your connection or try again later.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    const clearChat = () => {
        if (confirm('Are you sure you want to clear the conversation history?')) {
            setMessages([{ role: 'assistant', text: 'Chat cleared. How can I help you now?' }]);
        }
    };

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col">
            <Head>
                <title>AI Assistant | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="h-16 bg-white border-b border-gray-200 sticky top-0 z-10 flex items-center justify-between px-6 shadow-sm">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-slate-600"
                    >
                        <FiChevronLeft size={24} />
                    </button>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || '#4f46e5'})` }}>
                            <IoSparkles className="text-xl" />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-slate-800 leading-none">AI Intelligence</h1>
                            <p className="text-[10px] text-green-500 font-bold uppercase tracking-widest mt-1">Smart Assistant Active</p>
                        </div>
                    </div>
                </div>

                <button
                    onClick={clearChat}
                    className="flex items-center gap-2 px-4 py-2 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all font-semibold text-xs"
                >
                    <IoTrashOutline size={18} />
                    <span>Clear Chat</span>
                </button>
            </div>

            {/* Chat Container */}
            <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6 overflow-y-auto mb-24">
                {messages.map((msg, i) => (
                    <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                        <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center shadow-sm ${msg.role === 'user' ? 'text-white' : 'bg-white border border-gray-100 text-primary'}`}
                            style={msg.role === 'user' ? { backgroundColor: theme.primaryColor } : {}}>
                            {msg.role === 'user' ? 'U' : <IoSparklesOutline />}
                        </div>

                        <div className={`max-w-[85%] p-4 rounded-3xl text-sm shadow-md ${msg.role === 'user'
                            ? 'text-white rounded-tr-none'
                            : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none'
                            }`}
                            style={msg.role === 'user' ? { backgroundColor: theme.primaryColor } : {}}
                        >
                            <div className={`prose max-w-none ${msg.role === 'user' ? 'prose-invert' : 'prose-slate'}`}>
                                <ReactMarkdown
                                    components={{
                                        p: ({ node, ...props }) => <p className="mb-2 last:mb-0" {...props} />,
                                        ul: ({ node, ...props }) => <ul className="list-disc pl-4 mb-2" {...props} />,
                                        ol: ({ node, ...props }) => <ol className="list-decimal pl-4 mb-2" {...props} />,
                                        code: ({ node, inline, ...props }) =>
                                            inline
                                                ? <code className="bg-gray-100 px-1 rounded text-red-500" {...props} />
                                                : <div className="bg-gray-900 text-gray-100 p-4 rounded-xl my-2 overflow-x-auto"><code {...props} /></div>,
                                        img: (props) => <img className="rounded-xl shadow-lg my-4 max-h-[400px] object-contain" {...props} />
                                    }}
                                >
                                    {msg.text}
                                </ReactMarkdown>
                            </div>
                            {msg.image && (
                                <div className="mt-4 overflow-hidden rounded-2xl shadow-xl border border-gray-100 bg-gray-50 group">
                                    <img
                                        src={`${getServerUrl()}${msg.image}`}
                                        alt="Module Guide"
                                        className="w-full h-auto object-contain cursor-pointer group-hover:scale-[1.01] transition-all duration-300"
                                        onClick={() => window.open(`${getServerUrl()}${msg.image}`, '_blank')}
                                    />
                                    <div className="p-3 bg-white text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center border-t border-gray-50">
                                        Reference Screenshot: {msg.image.split('/').pop()}
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                ))}

                {isLoading && (
                    <div className="flex gap-4">
                        <div className="w-8 h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center text-primary shadow-sm">
                            <IoSparklesOutline className="animate-spin" />
                        </div>
                        <div className="bg-white border border-gray-100 p-4 rounded-2xl rounded-tl-none shadow-sm flex gap-2">
                            <div className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-slate-300 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                            <div className="w-2 h-2 bg-slate-300 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-gray-200 p-4 md:p-6 pb-6 md:pb-8">
                <form onSubmit={handleSend} className="max-w-4xl mx-auto flex gap-4">
                    <div className="flex-1 relative group">
                        <FiMessageSquare className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={20} />
                        <input
                            type="text"
                            placeholder="Type your question here (e.g., 'How do I add a new customer in POS?')"
                            className="w-full pl-12 pr-4 py-4 bg-gray-100 border-none rounded-2xl text-slate-800 focus:bg-white focus:ring-2 focus:ring-primary/20 transition-all shadow-inner"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={!input.trim() || isLoading}
                        className="px-8 bg-primary hover:bg-primary-dark text-white rounded-2xl font-bold shadow-lg shadow-primary/20 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50 disabled:scale-100"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <span>Send</span>
                        <IoSend />
                    </button>
                </form>
            </div>
        </div>
    );
}

AIChat.getLayout = (page) => page;
