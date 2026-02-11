const API_URL = '/api';

export interface Step {
    type: 'thought' | 'tool_call' | 'tool_output';
    content?: string;
    tools?: any[];
    outputs?: any[];
    durationMs?: number;
    timestamp: string;
}

export interface ChatResponse {
    response?: string;
    steps?: Step[];
    stats?: { totalDurationMs: number };
    error?: string;
}

// NDJSON Stream Reader
export async function sendPrompt(prompt: string, onEvent: (event: any) => void): Promise<void> {
    try {
        const res = await fetch(`${API_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt }),
        });

        if (!res.ok) {
            const errorText = await res.text();
            onEvent({ type: 'error', error: `Server Error: ${res.status} ${errorText}` });
            return;
        }

        if (!res.body) {
            onEvent({ type: 'error', error: "No response body" });
            return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');

            // Process all complete lines
            buffer = lines.pop() || ''; // Keep the last incomplete line in buffer

            for (const line of lines) {
                if (line.trim()) {
                    try {
                        const event = JSON.parse(line);
                        onEvent(event);
                    } catch (e) {
                        console.error('Failed to parse NDJSON line:', line, e);
                    }
                }
            }
        }
    } catch (err: any) {
        onEvent({ type: 'error', error: `Network Error: ${err.message}` });
    }
}

export async function fetchModels(): Promise<string[]> {
    try {
        const res = await fetch(`${API_URL}/models`);
        const data = await res.json();
        return data.models || [];
    } catch (e) {
        return [];
    }
}

export async function getSettings() {
    try {
        const res = await fetch(`${API_URL}/settings`);
        return await res.json();
    } catch (e) {
        return { apiKey: '', model: '' };
    }
}

export async function updateSettings(apiKey?: string, model?: string) {
    const res = await fetch(`${API_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, model }),
    });
    return res.json();
}

export async function restartServer(type: 'session' | 'process') {
    const res = await fetch(`${API_URL}/restart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
    });
    return res.json();
}
