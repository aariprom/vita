const API_URL = 'http://localhost:3000';

export async function sendPrompt(prompt: string): Promise<{ response?: string, error?: string }> {
    try {
        const res = await fetch(`${API_URL}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ prompt }),
        });

        if (!res.ok) {
            const errorText = await res.text();
            return { error: `Server Error: ${res.status} ${errorText}` };
        }

        return await res.json();
    } catch (err: any) {
        return { error: `Network Error: ${err.message}` };
    }
}
