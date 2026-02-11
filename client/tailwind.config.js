/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                'vita-bg': '#0f172a', // Slate 900
                'vita-card': '#1e293b', // Slate 800
                'vita-accent': '#38bdf8', // Sky 400
                'vita-text': '#e2e8f0', // Slate 200
                'vita-muted': '#94a3b8', // Slate 400
            },
            fontFamily: {
                mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', "Liberation Mono", "Courier New", 'monospace'],
            },
            animation: {
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
            }
        },
    },
    plugins: [],
}
