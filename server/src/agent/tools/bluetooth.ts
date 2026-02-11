import { execa } from 'execa';

export async function getBluetoothDevices() {
    try {
        // Check if bluetoothctl is available
        await execa('command -v bluetoothctl', { shell: true });

        // Get paired devices
        const { stdout } = await execa('bluetoothctl devices Paired', { shell: true });

        // Parse output: "Device XX:XX:XX:XX:XX:XX Name"
        const devices = stdout.split('\n')
            .filter(line => line.trim() !== '')
            .map(line => {
                const parts = line.split(' ');
                return {
                    mac: parts[1],
                    name: parts.slice(2).join(' '),
                };
            });

        // For each paired device, check connection status
        const detailedDevices = await Promise.all(devices.map(async (dev) => {
            try {
                const { stdout: info } = await execa(`bluetoothctl info ${dev.mac}`, { shell: true });
                const connected = info.includes('Connected: yes');
                return { ...dev, connected };
            } catch {
                return { ...dev, connected: false };
            }
        }));

        return JSON.stringify(detailedDevices);
    } catch (error) {
        // Fallback for dev environment without bluetooth hardware
        console.warn("Bluetooth tool failed or unavailable:", error);
        return JSON.stringify({ error: "Bluetooth service unavailable or not creating devices." });
    }
}
