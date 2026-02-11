import { GoogleGenerativeAI } from '@google/generative-ai';
import { getSystemStats } from './tools/system_stats.js';
import { executeCommand } from './tools/os_query.js';
import { getBluetoothDevices } from './tools/bluetooth.js';
import { takeScreenshot } from './tools/visual.js';
import { launchApp } from './tools/launcher.js';

import fs from 'fs/promises';
import path from 'path';

// Define tools for the system prompt
// Module-level variable to persist chat history
let globalChatSession: any = null;

const TOOLS_DEF = `
You have access to the following tools. 
To maximize efficiency, you SHOULD execute multiple independent tools in parallel by returning a JSON Array.

FORMAT:
Single Tool: { "tool": "tool_name", "args": { ... } }
Multiple Tools (Batch): [ { "tool": "tool_name", "args": { ... } }, { "tool": "tool_name", "args": { ... } } ]

Available Tools:
- get_system_stats: Get current system resource usage (CPU, RAM, OS info). Args: {}
- execute_command: Execute a shell command. Args: { "command": "string" }
- get_bluetooth_devices: Get list of paired bluetooth devices. Args: {}
- take_screenshot: Capture primary display. Args: {}
- launch_app: Launch a GUI app background detached. Args: { "appName": "string", "args": "string" }
`;

async function logConversation(role: string, content: string) {
    try {
        const logDir = path.join(process.cwd(), 'logs');
        await fs.mkdir(logDir, { recursive: true });
        const logFile = path.join(logDir, 'llm_history.log');
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] [${role.toUpperCase()}]\n${content}\n${'-'.repeat(80)}\n`;
        await fs.appendFile(logFile, logEntry);
    } catch (err) {
        console.error("Failed to write to log file:", err);
    }
}

function getModel() {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey || apiKey === 'your_google_api_key_here') {
        throw new Error("GOOGLE_API_KEY is not set in .env");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    return genAI.getGenerativeModel({
        model: process.env.LLM_MODEL || "gemma-3-12b-it",
    });
}

export function resetSession() {
    globalChatSession = null;
    return "Session reset, history cleared.";
}

export async function handleChat(prompt: string, onProgress?: (event: any) => void) {
    const startTime = Date.now();
    const steps: any[] = [];

    const dispatch = (event: any) => {
        if (onProgress) onProgress(event);
        // keep internal state just in case, or for final return
        if (event.type === 'thought' || event.type === 'tool_call' || event.type === 'tool_output') {
            steps.push(event);
        }
    };

    try {
        await logConversation('user', prompt);
        const model = getModel();

        if (!globalChatSession) {
            globalChatSession = model.startChat();
        }

        const systemInstruction = `You are Vita, an intelligent OS agent. 
${TOOLS_DEF}
If the user asks about system status, check it first.
If a tool fails, try a different approach.
IMPORTANT: If you use a tool, output ONLY the JSON object or Array. Do not add extra text.`;

        let msgToSend = prompt;
        const history = await globalChatSession.getHistory();
        if (history.length === 0) {
            msgToSend = `${systemInstruction}\n\nUser: ${prompt}`;
        }

        let turns = 0;
        let finalResponseText = "";

        // Initial thought/response generation
        // We use a loop to handle the turn-based nature of tool interactions
        while (turns < 5) {
            let accumulatedText = "";

            // Use sendMessageStream for real-time token output
            // Note: For tool calls, the model might output JSON. We need to parse this.
            // Streaming JSON is tricky, so for V1 of streaming, we might buffer the response 
            // BUT, to show "Thinking...", we can stream.

            const result = await globalChatSession.sendMessageStream(msgToSend);

            for await (const chunk of result.stream) {
                try {
                    const chunkText = chunk.text();
                    accumulatedText += chunkText;
                } catch (e) {
                    // Sometimes chunk.text() fails if there's no text (e.g. safety filter or function call)
                    // We can check chunk.candidates? 
                    // For now, just ignore empty chunks to prevent crash
                    if (chunk.candidates && chunk.candidates[0]?.finishReason) {
                        console.warn(`Stream chunk finished with reason: ${chunk.candidates[0].finishReason}`);
                        if (chunk.candidates[0].finishReason !== 'STOP') {
                            accumulatedText += ` [${chunk.candidates[0].finishReason}]`;
                        }
                    }
                }
            }

            const responseText = accumulatedText;
            await logConversation('model', responseText);

            // heuristic: if it contains "tool", it's likely a tool call. 
            // if it is just text, it is a response.

            // Try Parsing JSON
            const cleanText = responseText.trim();
            const firstBrace = cleanText.indexOf('{');
            const firstBracket = cleanText.indexOf('[');
            const lastBrace = cleanText.lastIndexOf('}');
            const lastBracket = cleanText.lastIndexOf(']');

            let potentialJson = "";
            if (firstBracket !== -1 && lastBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
                potentialJson = cleanText.substring(firstBracket, lastBracket + 1);
            } else if (firstBrace !== -1 && lastBrace !== -1) {
                potentialJson = cleanText.substring(firstBrace, lastBrace + 1);
            }

            let toolCalls: any[] = [];
            let isTool = false;

            if (potentialJson) {
                try {
                    const parsed = JSON.parse(potentialJson);
                    if (Array.isArray(parsed)) toolCalls = parsed;
                    else if (parsed.tool) toolCalls = [parsed];

                    if (toolCalls.length > 0) isTool = true;
                } catch (e) {
                    // failed to parse, assume text
                }
            }

            if (!isTool) {
                // It's a final response or just a thought
                dispatch({
                    type: 'thought',
                    content: responseText,
                    timestamp: new Date().toISOString()
                });
                finalResponseText = responseText;
                break; // End of turn loop
            }

            // Valid Tool Call
            console.log(`Executing ${toolCalls.length} tool(s)`);
            dispatch({
                type: 'tool_call',
                tools: toolCalls,
                timestamp: new Date().toISOString()
            });

            const toolStart = Date.now();
            const toolResults = await Promise.all(toolCalls.map(async (toolCall) => {
                let output: any = "";
                try {
                    if (toolCall.tool === "get_system_stats") output = await getSystemStats();
                    else if (toolCall.tool === "execute_command") output = await executeCommand(toolCall.args?.command || "");
                    else if (toolCall.tool === "get_bluetooth_devices") output = await getBluetoothDevices();
                    else if (toolCall.tool === "take_screenshot") output = await takeScreenshot();
                    else if (toolCall.tool === "launch_app") output = await launchApp(toolCall.args?.appName || "", toolCall.args?.args || "");
                    else output = { error: `Unknown tool: ${toolCall.tool}` };
                } catch (err: any) {
                    output = { error: `Tool execution failed: ${err.message}` };
                }
                return { tool: toolCall.tool, output: output };
            }));
            const toolEnd = Date.now();

            dispatch({
                type: 'tool_output',
                outputs: toolResults,
                durationMs: toolEnd - toolStart,
                timestamp: new Date().toISOString()
            });

            const toolResultMsg = `Tool Outputs:\n${JSON.stringify(toolResults, null, 2)}`;
            await logConversation('tool_output', toolResultMsg);

            // Prepare next message for the model (the tool output)
            msgToSend = toolResultMsg;
            turns++;
        }

        dispatch({
            type: 'final_response',
            content: finalResponseText,
            stats: { totalDurationMs: Date.now() - startTime }
        });

        return {
            response: finalResponseText,
            steps: steps,
            stats: { totalDurationMs: Date.now() - startTime }
        };

    } catch (error: any) {
        console.error("GenAI Error:", error);
        dispatch({ type: 'error', error: error.message });
        return { error: `Failed to communicate with Google GenAI: ${error.message}` };
    }
}
