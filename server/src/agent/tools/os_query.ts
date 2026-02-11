import { execa } from 'execa';

export async function executeCommand(command: string) {
    try {
        // Basic safety check - preventing obviously destructive commands for now
        // In a real agent, we'd need a robust sandbox or approval system.
        const forbidden = ['rm -rf', 'mkfs', 'dd'];
        if (forbidden.some(cmd => command.includes(cmd))) {
            return "Command blocked for safety reasons.";
        }

        const { stdout, stderr } = await execa(command, { shell: true, timeout: 5000 });

        if (stderr) {
            return `Output: ${stdout}\nErrors: ${stderr}`;
        }
        return stdout;
    } catch (error: any) {
        return `Execution failed: ${error.message}`;
    }
}
