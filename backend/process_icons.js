const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

// Target only dashboard.png for aggressive background cleaning
const icon = {
    src: '/Users/mohamed/.gemini/antigravity/brain/076cdd2d-9300-49c5-a989-c5153604f5bd/zellige_dashboard_grid_icon_1771892554611.png',
    name: 'dashboard.png'
};

const outputDir = '/Users/mohamed/rohwinbghit/frontend-mobile/src/Image/zellige_icons';

async function processIcon() {
    try {
        console.log(`Ultra-deep cleaning background for ${icon.name}...`);

        const original = sharp(icon.src);

        await original
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true })
            .then(({ data, info }) => {
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];

                    // AGGRESSIVE background removal: 
                    // Any pixel where ALL channels are above 210 (very light grey/white)
                    // is considered background.
                    const isBackground = r > 210 && g > 210 && b > 210;

                    if (isBackground) {
                        data[i + 3] = 0; // Pure transparency
                    } else {
                        // Standardize pattern color to deep grey for better visibility
                        const avg = (r + g + b) / 3;
                        data[i] = 160;
                        data[i + 1] = 160;
                        data[i + 2] = 160;
                        data[i + 3] = 255;
                    }
                }

                return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
                    .trim()
                    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                    .png({ compressionLevel: 9, quality: 100 })
                    .toFile(path.join(outputDir, icon.name));
            });

        console.log(`Success: ${icon.name} background is now perfectly transparent.`);
    } catch (err) {
        console.error(`Error processing ${icon.name}:`, err);
    }
}

processIcon();
