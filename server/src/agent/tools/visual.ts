import { execa } from 'execa';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

export async function takeScreenshot() {
    const tmpDir = os.tmpdir();
    const fileName = `screenshot_${Date.now()}.png`;
    const filePath = path.join(tmpDir, fileName);

    try {
        const display = process.env.DISPLAY || ':0';

        // Try ffmpeg with x11grab
        await execa('ffmpeg', [
            '-f', 'x11grab',
            '-i', display,
            '-frames:v', '1',
            '-y',
            filePath
        ]);

        const imgBuffer = await fs.readFile(filePath);
        const base64Image = imgBuffer.toString('base64');

        // Cleanup
        await fs.unlink(filePath);

        return JSON.stringify({
            message: "Screenshot captured successfully via ffmpeg.",
            image_data: `data:image/png;base64,${base64Image}`
        });
    } catch (error: any) {
        console.error("Screenshot failed:", error);

        // Try to verify if ffmpeg is installed
        try {
            await execa('ffmpeg', ['-version']);
        } catch {
            return JSON.stringify({ error: "Screenshot failed. 'ffmpeg' is not installed or not in PATH." });
        }

        return JSON.stringify({
            error: `Failed to capture screenshot: ${error.message || error}`,
        });
    }
}
