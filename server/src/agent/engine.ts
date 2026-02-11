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

export async function handleChat(prompt: string) {
    try {
        await logConversation('user', prompt);

        const model = getModel();

        // Initialize chat session if it doesn't exist
        if (!globalChatSession) {
            globalChatSession = model.startChat();
        }

        const systemInstruction = `You are Vita, an intelligent OS agent. 
${TOOLS_DEF}
If the user asks about system status, check it first.
If a tool fails, try a different approach.
IMPORTANT: If you use a tool, output ONLY the JSON object or Array. Do not add extra text.`;

        // Only prepend system instruction if the history is empty (new session)
        let msgToSend = prompt;
        const history = await globalChatSession.getHistory();
        if (history.length === 0) {
            msgToSend = `${systemInstruction}\n\nUser: ${prompt}`;
        }

        // 1. Send User Prompt
        let result = await globalChatSession.sendMessage(msgToSend);
        let responseText = result.response.text();
        await logConversation('model', responseText);

        // 2. Loop for Tool Execution (Max 5 turns)
        let turns = 0;
        while (turns < 5) {
            try {
                // simple json extraction
                const cleanText = responseText.trim();
                const firstBrace = cleanText.indexOf('{');
                const firstBracket = cleanText.indexOf('[');
                const lastBrace = cleanText.lastIndexOf('}');
                const lastBracket = cleanText.lastIndexOf(']');

                let potentialJson = "";

                // Determine if it's an object or array
                if (firstBracket !== -1 && lastBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
                    potentialJson = cleanText.substring(firstBracket, lastBracket + 1);
                } else if (firstBrace !== -1 && lastBrace !== -1) {
                    potentialJson = cleanText.substring(firstBrace, lastBrace + 1);
                } else {
                    break; // No JSON found
                }

                let toolCalls: any[] = [];
                const parsed = JSON.parse(potentialJson);

                if (Array.isArray(parsed)) {
                    toolCalls = parsed;
                } else if (parsed.tool) {
                    toolCalls = [parsed];
                }

                if (toolCalls.length > 0) {
                    console.log(`Executing ${toolCalls.length} tool(s)`);
                    const toolResults = await Promise.all(toolCalls.map(async (toolCall) => {
                        console.log(`Executing manual tool: ${toolCall.tool}`);
                        let output: any = "";

                        try {
                            if (toolCall.tool === "get_system_stats") {
                                output = await getSystemStats();
                            } else if (toolCall.tool === "execute_command") {
                                output = await executeCommand(toolCall.args?.command || "");
                            } else if (toolCall.tool === "get_bluetooth_devices") {
                                output = await getBluetoothDevices();
                            } else if (toolCall.tool === "take_screenshot") {
                                output = await takeScreenshot();
                            } else if (toolCall.tool === "launch_app") {
                                output = await launchApp(toolCall.args?.appName || "", toolCall.args?.args || "");
                            } else {
                                output = { error: `Unknown tool: ${toolCall.tool}` };
                            }
                        } catch (err: any) {
                            output = { error: `Tool execution failed: ${err.message}` };
                        }

                        return {
                            tool: toolCall.tool,
                            output: output
                        };
                    }));

                    // Send result back
                    const toolResultMsg = `Tool Outputs:\n${JSON.stringify(toolResults, null, 2)}`;
                    await logConversation('tool_output', toolResultMsg);

                    result = await globalChatSession.sendMessage(toolResultMsg);
                    responseText = result.response.text();
                    await logConversation('model', responseText);

                    turns++;
                } else {
                    break; // JSON but not a tool call we know
                }

            } catch (e) {
                // Not JSON or parse error, treat as final text
                break;
            }
        }

        return { response: responseText };

    } catch (error: any) {
        console.error("GenAI Error:", error);
        return { error: `Failed to communicate with Google GenAI: ${error.message}` };
    }
}
