import { Step } from '../api';
import { Terminal, Activity, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface StepListProps {
    steps: Step[];
}

export function StepList({ steps }: StepListProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    // Group tool_call and tool_output into logical steps
    // We use a simple logic: tool_output merges into the preceding tool_call
    const groupedSteps = steps.reduce((acc: any[], step) => {
        if (step.type === 'tool_output') {
            const lastStep = acc[acc.length - 1];
            if (lastStep && lastStep.type === 'tool_call' && !lastStep.output) {
                lastStep.output = step;
                return acc;
            }
        }
        acc.push({ ...step });
        return acc;
    }, []);

    if (!steps || steps.length === 0) return null;

    return (
        <div className="mb-4 text-xs font-mono rounded-lg overflow-hidden border border-white/10 bg-black/20">
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between p-2 bg-white/5 hover:bg-white/10 transition-colors text-blue-300/80 cursor-pointer"
            >
                <div className="flex items-center gap-2">
                    <Activity size={14} />
                    <span className="font-semibold tracking-wide">THOUGHT PROCESS & TOOLS ({groupedSteps.length})</span>
                </div>
                {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="p-3 space-y-3 bg-black/40 border-t border-white/5">
                            {groupedSteps.map((step, sIdx) => (
                                <div key={sIdx} className="pl-3 border-l-2 border-white/10 relative">
                                    {/* Timeline Dot: Centered on 2px border (Left 1px - Radius 3px = -2px) */}
                                    <div className="absolute -left-[2px] top-1.5 w-1.5 h-1.5 rounded-full bg-white/20"></div>

                                    {step.type === 'thought' && (
                                        <div className="text-gray-400 italic">
                                            <span className="opacity-50 select-none mr-2">thought:</span>
                                            <span>{step.content}</span>
                                        </div>
                                    )}

                                    {step.type === 'tool_call' && step.tools && (
                                        <div className="text-blue-300 mt-1">
                                            <div className="flex items-center gap-2 opacity-80 mb-1">
                                                <Terminal size={12} />
                                                <span className="uppercase text-[10px] tracking-wider font-semibold">Executing Tools</span>
                                            </div>
                                            {step.tools.map((t: any, Ti: number) => (
                                                <div key={Ti} className="pl-4 py-1 bg-blue-500/5 rounded border border-blue-500/10 mb-1">
                                                    <span className="text-cyan-400 font-bold">{t.tool}</span>
                                                    <span className="text-gray-500 ml-2">({JSON.stringify(t.args)})</span>
                                                </div>
                                            ))}

                                            {/* Merged Tool Output */}
                                            {step.output && (
                                                <div className="text-emerald-300/80 flex items-center gap-2 mt-2 pl-4">
                                                    <div className="flex items-center gap-1.5 bg-emerald-500/10 px-2 py-0.5 rounded text-[10px] border border-emerald-500/20">
                                                        <Activity size={10} />
                                                        <span>Completed in {step.output.durationMs}ms</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
