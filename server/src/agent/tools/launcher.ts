import { execa } from 'execa';

export async function launchApp(appName: string, args: string = "") {
    try {
        // Basic sanitization
        if (appName.includes(';') || appName.includes('&') || appName.includes('|')) {
            return "Error: Invalid application name. usage: launch_app('firefox', 'https://google.com')";
        }

        // Prepare arguments
        const argList = args ? args.split(' ') : [];

        console.log(`Launching: ${appName} ${argList.join(' ')}`);

        // Check if command exists first
        try {
            await execa('which', [appName]);
        } catch {
            return `Error: Application '${appName}' not found in PATH.`;
        }

        // Spawn detached process
        const subprocess = execa(appName, argList, {
            detached: true,
            stdio: 'ignore', // Don't wait for output
            cleanup: false   // Don't kill when parent exits
        });

        subprocess.unref(); // Allow parent to exit independently
        return `Launched ${appName} successfully (background).`;
    } catch (error: any) {
        return `Failed to launch ${appName}: ${error.message}`;
    }
}
