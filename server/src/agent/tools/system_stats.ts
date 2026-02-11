import si from 'systeminformation';

export async function getSystemStats() {
    try {
        const [cpu, mem, os] = await Promise.all([
            si.currentLoad(),
            si.mem(),
            si.osInfo(),
        ]);

        return JSON.stringify({
            cpu: {
                load: cpu.currentLoad.toFixed(2) + '%',
                cores: cpu.cpus.length,
            },
            memory: {
                total: (mem.total / 1024 / 1024 / 1024).toFixed(2) + ' GB',
                used: (mem.active / 1024 / 1024 / 1024).toFixed(2) + ' GB',
                free: (mem.available / 1024 / 1024 / 1024).toFixed(2) + ' GB',
            },
            os: {
                platform: os.platform,
                distro: os.distro,
                release: os.release,
                arch: os.arch,
            },
        });
    } catch (error) {
        return JSON.stringify({ error: "Failed to retrieve system stats" });
    }
}
