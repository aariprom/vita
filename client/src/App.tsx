import { useState, useRef, useEffect } from 'react';
import { sendPrompt, Step, fetchModels, updateSettings, restartServer, getSettings } from './api';
import { Send, Terminal, Cpu, Activity, Settings, Power, ChevronDown, Clock } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { StepList } from './components/StepList';

interface Message {
    role: 'user' | 'assistant' | 'system';
    content: string;
    steps?: Step[];
    stats?: { totalDurationMs: number };
}

function App() {
    const [messages, setMessages] = useState<Message[]>([
        { role: 'assistant', content: "Systems online. Monitoring active. How can I assist you?" }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [apiKey, setApiKey] = useState('');
    const [model, setModel] = useState('');
    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const chatEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(scrollToBottom, [messages]);

    useEffect(() => {
        fetchModels().then(setAvailableModels);
        getSettings().then(settings => {
            if (settings.apiKey) setApiKey(settings.apiKey);
            if (settings.model) setModel(settings.model);
        });
    }, []);

    const handleRestart = async (type: 'session' | 'process') => {
        if (confirm(`Are you sure you want to ${type === 'session' ? 'clear chat history' : 'restart the server'}?`)) {
            await restartServer(type);
            if (type === 'session') {
                setMessages([{ role: 'assistant', content: "Memory cleared. Starting fresh session." }]);
            } else {
                alert("Server restarting. Please wait a moment.");
                window.location.reload();
            }
        }
    };

    const handleSaveSettings = async () => {
        await updateSettings(apiKey, model);
        setShowSettings(false);
        setMessages(prev => [...prev, { role: 'system', content: `Settings updated. Model: ${model || 'Unchanged'}` }]);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMsg = input;
        setInput('');

        // Add User Message
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setLoading(true);

        // Add Placeholder Assistant Message
        setMessages(prev => [...prev, {
            role: 'assistant',
            content: '',
            steps: [],
            stats: undefined
        }]);

        // Streaming Callback
        await sendPrompt(userMsg, (event) => {
            setMessages(prev => {
                const newMessages = [...prev];
                const lastMsgIndex = newMessages.length - 1;
                const lastMsg = { ...newMessages[lastMsgIndex] };
                newMessages[lastMsgIndex] = lastMsg;

                if (lastMsg.role !== 'assistant') return prev; // Should not happen if logic is correct

                if (event.type === 'thought') {
                    // Update content with thought? No, thought is a step in our Model
                    // But legacy code put final response in content.
                    // Let's decide: "Thinking..." is a thought step.
                    const newStep: Step = {
                        type: 'thought',
                        content: event.content,
                        timestamp: event.timestamp || new Date().toISOString()
                    };
                    lastMsg.steps = [...(lastMsg.steps || []), newStep];
                }
                else if (event.type === 'tool_call') {
                    const newStep: Step = {
                        type: 'tool_call',
                        tools: event.tools,
                        timestamp: event.timestamp || new Date().toISOString()
                    };
                    lastMsg.steps = [...(lastMsg.steps || []), newStep];
                }
                else if (event.type === 'tool_output') {
                    const newStep: Step = {
                        type: 'tool_output',
                        outputs: event.outputs,
                        durationMs: event.durationMs,
                        timestamp: event.timestamp || new Date().toISOString()
                    };
                    lastMsg.steps = [...(lastMsg.steps || []), newStep];
                }
                else if (event.type === 'final_response') {
                    lastMsg.content = event.content;
                    lastMsg.stats = event.stats;
                }
                else if (event.type === 'error') {
                    lastMsg.content += `\n\n[Error: ${event.error}]`;
                }

                return newMessages;
            });
        });

        setLoading(false);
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

                <div className="mt-auto pt-6 border-t border-white/5 space-y-4">
                    <button
                        onClick={() => setShowSettings(true)}
                        className="flex items-center gap-3 text-sm font-medium text-blue-200/70 hover:text-white transition-colors w-full p-2 hover:bg-white/5 rounded-lg"
                    >
                        <Settings size={16} />
                        <span>SYSTEM SETTINGS</span>
                    </button>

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
                                        <StepList steps={msg.steps || []} />

                                        <ReactMarkdown
                                            components={{
                                                code({ node, inline, className, children, ...props }: any) {
                                                    const match = /language-(\w+)/.exec(className || '')
                                                    return !inline && match ? (
                                                        <SyntaxHighlighter
                                                            {...props}
                                                            style={vscDarkPlus}
                                                            language={match[1]}
                                                            PreTag="div"
                                                        >
                                                            {String(children).replace(/\n$/, '')}
                                                        </SyntaxHighlighter>
                                                    ) : (
                                                        <code {...props} className={className}>
                                                            {children}
                                                        </code>
                                                    )
                                                }
                                            }}
                                        >
                                            {msg.content}
                                        </ReactMarkdown>

                                        {msg.stats && (
                                            <div className="mt-4 pt-2 border-t border-white/5 text-[10px] text-gray-500 flex items-center gap-2">
                                                <Clock size={10} />
                                                <span>Total Time: {(msg.stats.totalDurationMs / 1000).toFixed(2)}s</span>
                                            </div>
                                        )}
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

            {/* Settings Modal */}
            {showSettings && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="w-full max-w-md bg-[#0a0a1a] border border-white/10 rounded-2xl shadow-2xl p-6 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-cyan-500"></div>

                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
                                <Settings size={20} className="text-cyan-400" />
                                SYSTEM CONFIGURATION
                            </h2>
                            <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-white">✕</button>
                        </div>

                        <div className="space-y-5">
                            <div>
                                <label className="block text-xs font-semibold text-blue-300/60 uppercase tracking-wider mb-2">Google API Key</label>
                                <input
                                    type="password"
                                    value={apiKey}
                                    onChange={(e) => setApiKey(e.target.value)}
                                    placeholder="Update API Key..."
                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm text-white focus:border-cyan-500/50 outline-none transition-all"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-blue-300/60 uppercase tracking-wider mb-2">LLM Model</label>
                                <div className="relative">
                                    <select
                                        value={model}
                                        onChange={(e) => setModel(e.target.value)}
                                        className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm text-white focus:border-cyan-500/50 outline-none appearance-none transition-all"
                                    >
                                        <option value="">Select a model...</option>
                                        {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                    <ChevronDown className="absolute right-3 top-3.5 text-gray-500 pointer-events-none" size={16} />
                                </div>
                            </div>

                            <div className="pt-4 border-t border-white/5 flex gap-3">
                                <button
                                    onClick={handleSaveSettings}
                                    className="flex-1 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-medium py-2.5 rounded-lg transition-all shadow-lg shadow-cyan-900/20"
                                >
                                    Save Changes
                                </button>
                            </div>

                            <div className="pt-4 border-t border-white/5 space-y-3">
                                <label className="block text-xs font-semibold text-red-400/60 uppercase tracking-wider">Danger Zone</label>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => handleRestart('session')}
                                        className="flex-1 border border-white/10 hover:bg-white/5 text-blue-200 text-xs py-2 rounded-lg transition-colors"
                                    >
                                        Reset Session
                                    </button>
                                    <button
                                        onClick={() => handleRestart('process')}
                                        className="flex-1 border border-red-500/20 hover:bg-red-500/10 text-red-300 text-xs py-2 rounded-lg transition-colors flex items-center justify-center gap-2"
                                    >
                                        <Power size={14} /> Restart Server
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
