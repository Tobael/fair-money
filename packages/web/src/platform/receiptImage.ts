function canvas(width: number, height: number) {
    const element = document.createElement('canvas');
    element.width = width;
    element.height = height;
    const context = element.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw new Error('Canvas unavailable');
    return context;
}

// Local contrast removes shadows from folds without washing out faint thermal print.
export function receiptImage(bitmap: ImageBitmap, scale: number) {
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const source = canvas(width, height);
    source.drawImage(bitmap, 0, 0, width, height);
    const pixels = source.getImageData(0, 0, width, height);
    const data = pixels.data;
    const light = new Uint8Array(width * height);
    const columns = new Uint32Array(width);
    for (let i = 0; i < light.length; i++) {
        const offset = i * 4;
        light[i] = (data[offset] + 2 * data[offset + 1] + data[offset + 2]) / 4;
        if (light[i] > 145) columns[i % width]++;
    }
    let left = 0;
    let right = width;
    while (left < width && columns[left] < height * 0.6) left++;
    while (right > left && columns[right - 1] < height * 0.6) right--;
    if (right - left < width / 3) {
        left = 0;
        right = width;
    }

    const radius = Math.max(4, Math.round(Math.min(width, height) / 90));
    const sums = new Uint32Array(width);
    const ink = new Uint32Array(width);
    for (let y = -radius; y < height; y++) {
        for (let x = left; x < right; x++) {
            if (y + radius < height) sums[x] += light[(y + radius) * width + x];
            if (y > radius) sums[x] -= light[(y - radius - 1) * width + x];
        }
        if (y < 0) continue;
        const rows = Math.min(height - 1, y + radius) - Math.max(0, y - radius) + 1;
        let sum = 0;
        for (let x = left - radius; x < right; x++) {
            if (x + radius < right) sum += sums[x + radius];
            if (x - radius > left) sum -= sums[x - radius - 1];
            if (x < left) continue;
            const count = Math.min(right - 1, x + radius) - Math.max(left, x - radius) + 1;
            const offset = y * width + x;
            const gray = 255 + 3 * (light[offset] - sum / (rows * count));
            data[4 * offset] = data[4 * offset + 1] = data[4 * offset + 2] = gray;
            if (gray < 150) ink[x]++;
        }
    }
    const page = canvas(right - left, height);
    page.putImageData(pixels, -left, 0);
    // Find a vertical gutter between the item and amount columns.
    let gap = 0;
    let start = 0;
    for (let x = left + Math.floor((right - left) * 0.48); x < right - (right - left) * 0.12; x++) {
        gap = ink[x] < height * 0.012 ? gap + 1 : 0;
        if (gap > (right - left) * 0.035) start = x - Math.floor(gap / 2);
    }
    if (!start) return { page: page.canvas };
    const prices = canvas(right - start, height);
    prices.drawImage(page.canvas, left - start, 0);
    return { page: page.canvas, prices: prices.canvas, original: source.canvas, start };
}
