import { post } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { Send, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const STARTER_PROMPTS = [
    'Analisis pengeluaran bulan ini',
    'Kategori apa yang paling boros?',
    'Tips hemat untuk siklus ini'
];

export default function AIChat({ messages, setMessages }) {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); };

    useEffect(scrollToBottom, [messages]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMsg = { role: 'user', content: input };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
            const response = await post({
                apiName: 'ExpenseTrackerAPI', path: '/chat',
                options: { headers: { Authorization: authToken }, body: { query: userMsg.content } }
            }).response;

            const data = await response.body.json();
            const aiReply = data.response || "Maaf, saya tidak dapat memproses permintaan tersebut saat ini.";

            setMessages(prev => [...prev, { role: 'assistant', content: aiReply }]);
        } catch (error) {
            setMessages(prev => [...prev, { role: 'assistant', content: "❌ Gagal terhubung ke server. Periksa koneksi Anda." }]);
        }
        setLoading(false);
    };

    return (
        <div className="bg-white dark:bg-[#161A18] rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 h-[620px] flex flex-col animate-fade-in">
            <div className="p-4 sm:p-5 border-b border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-[#0E1110]/50 rounded-t-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                        <Sparkles className="h-4 w-4" />
                    </div>
                    <div>
                        <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                            DompetHub Financial Advisor
                        </h2>
                    </div>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2.5 py-1 rounded-full">
                    AI Beta
                </span>
            </div>

            <div className="flex-grow overflow-y-auto p-4 sm:p-5 space-y-4">
                {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] p-3.5 rounded-2xl text-sm leading-relaxed ${
                            msg.role === 'user'
                                ? 'bg-emerald-800 dark:bg-emerald-600 text-white rounded-br-none'
                                : 'bg-stone-100 dark:bg-[#0E1110] text-stone-800 dark:text-stone-200 border border-stone-200/60 dark:border-stone-800 rounded-bl-none overflow-hidden'
                        }`}>
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                    p: ({ node, ...props }) => <p className="mb-2 last:mb-0" {...props} />,
                                    ul: ({ node, ...props }) => <ul className="list-disc ml-4 mb-2" {...props} />,
                                    ol: ({ node, ...props }) => <ol className="list-decimal ml-4 mb-2" {...props} />,
                                    li: ({ node, ...props }) => <li className="mb-1" {...props} />,
                                    strong: ({ node, ...props }) => <span className="font-bold" {...props} />,
                                    table: ({ node, ...props }) => (
                                        <div className="overflow-x-auto my-3 rounded-xl border border-stone-200/70 dark:border-stone-700">
                                            <table className="min-w-full text-left border-collapse" {...props} />
                                        </div>
                                    ),
                                    thead: ({ node, ...props }) => <thead className="bg-stone-200/60 dark:bg-stone-800" {...props} />,
                                    th: ({ node, ...props }) => <th className="px-3 py-2 font-bold text-stone-700 dark:text-stone-200 border-b border-stone-200/60 dark:border-stone-700" {...props} />,
                                    td: ({ node, ...props }) => <td className="px-3 py-2 border-b border-stone-200/60 dark:border-stone-800 align-top" {...props} />,
                                }}
                            >
                                {msg.content}
                            </ReactMarkdown>
                        </div>
                    </div>
                ))}

                {messages.length === 1 && !loading && (
                    <div className="flex flex-wrap gap-2 pt-2">
                        {STARTER_PROMPTS.map((prompt) => (
                            <button
                                key={prompt}
                                type="button"
                                onClick={() => setInput(prompt)}
                                className="text-xs font-medium px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                            >
                                {prompt}
                            </button>
                        ))}
                    </div>
                )}

                {loading && (
                    <div className="flex justify-start">
                        <div className="bg-stone-100 dark:bg-[#0E1110] border border-stone-200/60 dark:border-stone-800 p-3 rounded-2xl rounded-bl-none flex gap-1.5 items-center h-10">
                            <span className="w-2 h-2 bg-emerald-600 rounded-full animate-bounce" />
                            <span className="w-2 h-2 bg-emerald-600 rounded-full animate-bounce delay-75" />
                            <span className="w-2 h-2 bg-emerald-600 rounded-full animate-bounce delay-150" />
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="p-4 border-t border-stone-200/80 dark:border-stone-800 flex gap-2.5">
                <input
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    placeholder="Ask about your finances..."
                    className="flex-grow p-3 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-emerald-600 outline-none transition-all"
                    disabled={loading}
                />
                <button
                    type="submit"
                    disabled={loading}
                    aria-label="Send message"
                    className="px-4 py-3 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl disabled:opacity-50 transition-colors shadow-sm"
                >
                    <Send className="h-5 w-5" />
                </button>
            </form>
        </div>
    );
}
