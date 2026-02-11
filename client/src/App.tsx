import { useState, useRef, useEffect } from 'react';
import { sendPrompt } from './api';
import { Send, Terminal, Cpu, Activity } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Message {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

function App() {
    const [messages, setMessages] = useState<Message[]>([
        { role: 'assistant', content: "Systems online. Monitoring active. How can I assist you?" }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const chatEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(scrollToBottom, [messages]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMsg = input;
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setLoading(true);

        const { response, error } = await sendPrompt(userMsg);

        setLoading(false);
        if (error) {
            setMessages(prev => [...prev, { role: 'system', content: `Error: ${error}` }]);
        } else if (response) {
            setMessages(prev => [...prev, { role: 'assistant', content: response }]);
        }
    };

    const today = new Date();
    const buildDate = today.toDateString();

    return (
        <div className="flex h-screen bg-[#050511] text-vita-text font-sans overflow-hidden relative">
            {/* Animated Background Mesh */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-600/20 rounded-full blur-[120px] animate-pulse-slow"></div>
                <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-cyan-500/10 rounded-full blur-[120px] animate-pulse-slow delay-1000"></div>
            </div>

            {/* Sidebar: Agent State / Visuals */}
            <aside className="w-80 border-r border-white/5 bg-black/20 backdrop-blur-xl p-6 flex flex-col gap-8 hidden md:flex z-10 shadow-2xl">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-xl shadow-lg shadow-blue-500/20 text-white">
                        <Terminal size={24} strokeWidth={2.5} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-cyan-200">VITA</h1>
                        <p className="text-xs text-blue-400/80 font-medium tracking-wider">INTELLIGENT AGENT</p>
                    </div>
                </div>

                <div className="space-y-6">
                    {/* System Load Card */}
                    <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-2xl blur-lg group-hover:blur-xl transition-all opacity-50"></div>
                        <div className="relative bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 hover:border-white/20 transition-all">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-xs font-semibold text-blue-200/70 uppercase tracking-wider">System Load</span>
                                <Activity size={16} className="text-cyan-400 animate-pulse" />
                            </div>
                            <div className="h-16 flex items-end gap-1.5 justify-between">
                                {[40, 65, 30, 85, 50, 75, 45, 60, 90, 55].map((h, i) => (
                                    <div
                                        key={i}
                                        style={{ height: `${h}%`, animationDelay: `${i * 100}ms` }}
                                        className="flex-1 bg-gradient-to-t from-blue-500/50 to-cyan-400/80 rounded-t-sm shadow-[0_0_10px_rgba(56,189,248,0.3)] hover:scale-y-110 transition-transform origin-bottom"
                                    />
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Agent Status Card */}
                    <div className="bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10">
                        <div className="flex items-center gap-3 mb-3 text-blue-200/70 text-xs font-semibold uppercase tracking-wider">
                            <Cpu size={16} />
                            <span>Core Status</span>
                        </div>
                        <div className="flex items-center gap-3 bg-black/20 p-2 rounded-lg border border-white/5">
                            <span className={`relative flex h-3 w-3`}>
                                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${loading ? 'bg-amber-400' : 'bg-emerald-400'}`}></span>
                                <span className={`relative inline-flex rounded-full h-3 w-3 ${loading ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
                            </span>
                            <span className={`text-sm font-medium ${loading ? 'text-amber-200' : 'text-emerald-200'}`}>
                                {loading ? 'PROCESSING REQUEST...' : 'SYSTEMS OPERATIONAL'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="mt-auto pt-6 border-t border-white/5">
                    <div className="flex justify-between text-[10px] text-blue-300/40 font-mono">
                        <span>BUILD: {buildDate}</span>
                        <span>ARCH LINUX</span>
                    </div>
                </div>
            </aside>

            {/* Main Chat Area */}
            <main className="flex-1 flex flex-col relative z-0">
                <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scroll-smooth">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-4 duration-300`}>
                            <div className={`max-w-4xl p-5 md:p-6 rounded-2xl backdrop-blur-md shadow-xl ${msg.role === 'user'
                                ? 'bg-gradient-to-br from-blue-600/20 to-cyan-600/20 border border-blue-500/30 text-blue-50 rounded-br-none ml-12'
                                : msg.role === 'system'
                                    ? 'bg-red-500/10 border border-red-500/30 text-red-200 w-full text-center font-mono text-sm'
                                    : 'bg-white/5 border border-white/10 text-gray-100 rounded-bl-none mr-12'
                                }`}>
                                {msg.role === 'assistant' ? (
                                    <div className="prose prose-invert prose-sm md:prose-base max-w-none">
                                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                                    </div>
                                ) : (
                                    <div className="whitespace-pre-wrap text-[15px] leading-relaxed tracking-wide font-light">{msg.content}</div>
                                )}
                            </div>
                        </div>
                    ))}
                    {loading && (
                        <div className="flex justify-start">
                            <div className="bg-white/5 border border-white/10 p-5 rounded-2xl rounded-bl-none flex gap-3 items-center backdrop-blur-sm shadow-lg">
                                <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce shadow-[0_0_8px_rgba(34,211,238,0.8)]"></span>
                                <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce delay-100 shadow-[0_0_8px_rgba(59,130,246,0.8)]"></span>
                                <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-200 shadow-[0_0_8px_rgba(99,102,241,0.8)]"></span>
                            </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-6 bg-gradient-to-t from-[#050511] to-transparent">
                    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto relative flex items-center group">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 via-cyan-500/20 to-blue-500/20 rounded-xl blur transition-all opacity-0 group-focus-within:opacity-100 duration-500"></div>
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Input command..."
                            className="relative w-full bg-black/40 backdrop-blur-xl border border-white/10 rounded-xl py-5 pl-6 pr-16 text-blue-50 placeholder-blue-400/30 focus:outline-none focus:border-cyan-500/50 shadow-2xl transition-all font-mono tracking-wide"
                            disabled={loading}
                        />
                        <button
                            type="submit"
                            disabled={loading || !input.trim()}
                            className="absolute right-3 p-2.5 bg-gradient-to-br from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 text-white rounded-lg transition-all shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-105 active:scale-95"
                        >
                            <Send size={18} strokeWidth={2.5} />
                        </button>
                    </form>
                </div>
            </main>
        </div>
    );
}

export default App;
