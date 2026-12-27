import type { Line, Page, PSM, Worker } from 'tesseract.js';
import { parseReceipt, type ReceiptItem } from '../utils/receipt';
import { receiptImage } from './receiptImage';

const maxBytes = 15 * 1024 * 1024;
const maxPixels = 32_000_000;
const maxSide = 2560;

async function prepareImage(file: File) {
    if (!file.size || file.size > maxBytes || !/^image\/(?:jpeg|png|webp|heic|heif)$/i.test(file.type)) {
        throw new Error('Unsupported receipt');
    }
    const bitmap = await createImageBitmap(file);
    try {
        if (bitmap.width * bitmap.height > maxPixels) throw new Error('Image too large');
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        return receiptImage(bitmap, scale);
    } finally {
        bitmap.close();
    }
}

export async function readReceipt(file: File, signal: AbortSignal, currency: string, progress: (value: number) => void) {
    progress(3);
    const image = await prepareImage(file);
    signal.throwIfAborted();
    progress(10);
    let stage = 0;
    const { createWorker, OEM, PSM } = await import('tesseract.js');
    signal.throwIfAborted();
    const worker = await createWorker('deu+eng', OEM.LSTM_ONLY, {
        logger: ({ status, progress: fraction }) => {
            if (signal.aborted || stage === 100) return;
            if (status === 'recognizing text') progress(Math.round(stage + fraction * (stage === 25 ? 45 : stage === 70 ? 14 : 8)));
            else if (!stage) progress(10 + Math.round(fraction * 14));
        },
        workerPath: '/ocr/worker.js',
        corePath: '/ocr/core.js',
        langPath: '/ocr',
        workerBlobURL: false,
        cacheMethod: 'none',
        errorHandler: () => { /* The recognition promise reports the error to the form. */ },
    });
    const stop = () => { void worker.terminate(); };
    signal.addEventListener('abort', stop, { once: true });
    try {
        signal.throwIfAborted();
        await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
        stage = 25;
        const result = await worker.recognize(image.page, {}, { text: true, blocks: true });
        signal.throwIfAborted();
        const receipt = parseReceipt(result.data.text, currency);
        if (!image.prices) return receipt;
        stage = 70;
        const column = await worker.recognize(image.prices, {}, { text: true, blocks: true });
        signal.throwIfAborted();
        const prices = lines(column.data);
        const page = lines(result.data);
        const end = page.find(line => /(?:zu bez[aä]hlen|kartenzahlung|grand total|gesamtbetrag|amount due)/i.test(line.text));
        const total = end && prices.find(line => line.bbox.y1 >= end.bbox.y0 && /^[\dS]{1,8}[.,]\d{2}$/.test(line.text.trim()));
        const positions = prices.filter(line => !total || line.bbox.y0 < total.bbox.y0);
        if (total) {
            const { y0, y1 } = total.bbox;
            await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: '0123456789,.' });
            const check = await readPrice(worker, signal, image.original, image.start, (y0 + y1) / 2, y1 - y0);
            const value = check.match(/(\d{1,8})[.,](\d{2})/) ?? total.text.match(/(\d{1,8})[.,](\d{2})/);
            if (value) receipt.amount = value[1] + '.' + value[2];
            await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
        }
        stage = 84;
        const items = await columnItems(positions, page, image, worker, signal, PSM.SINGLE_LINE, value => {
            stage = 100;
            progress(92 + Math.round(7 * value));
        });
        if (items.length >= 3 && items.length >= (receipt.items?.length ?? 0)) receipt.items = items;
        return receipt;
    } finally {
        signal.removeEventListener('abort', stop);
        await worker.terminate();
    }
}

async function readPrice(worker: Worker, signal: AbortSignal, image: HTMLCanvasElement, start: number, center: number, height: number) {
    const crop = document.createElement('canvas');
    crop.width = Math.min(image.width - start, height * 5);
    crop.height = Math.min(image.height, Math.round(height * 1.38));
    crop.getContext('2d')?.drawImage(image, -start, -Math.round(center - crop.height / 2));
    signal.throwIfAborted();
    const result = await worker.recognize(crop);
    signal.throwIfAborted();
    return result.data.text;
}

function lines(page: Page) {
    return (page.blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines));
}

async function columnItems(
    prices: Line[], page: Line[], image: { original: HTMLCanvasElement; prices: HTMLCanvasElement; start: number },
    worker: Worker, signal: AbortSignal, mode: PSM, progress: (fraction: number) => void,
) {
    const { original, prices: pricesImage, start } = image;
    const items: ReceiptItem[] = [];
    const preview = document.createElement('canvas');
    const context = preview.getContext('2d');
    if (!context) return items;
    const rows = prices.filter(line => /\d/.test(line.text) && !/[a-z]{3}/i.test(line.text));
    if (rows.length < 3) return items;
    const heights = rows.map(row => row.bbox.y1 - row.bbox.y0).sort((a, b) => a - b);
    const height = heights[Math.floor(heights.length / 2)];
    const width = Math.min(original.width - start, height * 6);
    if (height < 5 || height > 120 || width < 10) return items;
    const centers = priceCenters(pricesImage, rows, height);
    const strip = document.createElement('canvas');
    strip.width = width + height;
    strip.height = height * 2 * centers.length;
    const crop = strip.getContext('2d');
    if (!crop) return items;
    crop.fillStyle = 'white';
    crop.fillRect(0, 0, strip.width, strip.height);
    for (const [i, center] of centers.entries()) {
        const top = Math.max(0, center - Math.round(height / 2));
        crop.drawImage(pricesImage, 0, top, width, height, height / 2, i * 2 * height + height / 2, width, height);
    }
    await worker.setParameters({ tessedit_char_whitelist: '0123456789,.-' });
    signal.throwIfAborted();
    const result = await worker.recognize(strip, {}, { blocks: true, text: true });
    signal.throwIfAborted();
    const isolated = lines(result.data);
    await worker.setParameters({ tessedit_pageseg_mode: mode });
    for (const [index, center] of centers.entries()) {
        progress(index / centers.length);
        const price = rows.find(row => Math.abs((row.bbox.y0 + row.bbox.y1) / 2 - center) < height * 0.45);
        const alternate = isolated.find(line => Math.floor((line.bbox.y0 + line.bbox.y1) / (4 * height)) === index);
        const match = price?.text.match(/(-?\s*\d{1,8})[.,:]\s*(\d{2})/);
        const fallback = alternate?.text.match(/(-?\s*\d{1,8})[.,]\s*(\d{2})/);
        let value = match ?? fallback;
        if (centers.length <= 40 && (!match || (price && price.confidence < 85) || match[1].length > 1)) {
            const check = await readPrice(worker, signal, original, start, center, height);
            value = check.match(/(-?\d{1,8})[.,](\d{2})/) ?? value;
        }
        let amount = value ? value[1].replace(/\s/g, '') + '.' + value[2] : '';
        const row = page.find(line => center >= line.bbox.y0 && center <= line.bbox.y1);
        const label = row?.text.replace(/\s{2,}.*$/s, '').trim() ?? '';
        preview.width = width;
        preview.height = height;
        context.drawImage(original, start, center - height / 2, width, height, 0, 0, width, height);
        if (amount && !amount.startsWith('-') && hasMinus(context, width, height)) amount = '-' + amount;
        items.push({ label: label.slice(0, 100), amount, preview: preview.toDataURL('image/jpeg', 0.9) });
    }
    return items;
}

// A separated minus sign is often dropped by the OCR engine.
function hasMinus(context: CanvasRenderingContext2D, width: number, height: number) {
    const data = context.getImageData(0, 0, width, height).data;
    let left = -1;
    let top = height;
    let bottom = 0;
    for (let x = 0; x < width; x++) {
        let dark = false;
        for (let y = 0; y < height; y++) {
            if (data[4 * (y * width + x)] >= 120) continue;
            dark = true;
            top = Math.min(top, y);
            bottom = y;
        }
        if (dark && left < 0) left = x;
        if (!dark && left >= 0) {
            if (x - left >= height * 0.14) {
                return x - left <= height * 0.5 && bottom - top < height * 0.2
                    && top > height * 0.2 && bottom < height * 0.8;
            }
            left = -1;
            top = height;
            bottom = 0;
        }
    }
    return false;
}

// A fold can cause the OCR engine to join two prices. Find individual baselines
// in the densest part of the column, including rows with no recognized digits.
function priceCenters(image: HTMLCanvasElement, rows: Line[], height: number) {
    const centers = rows.map(row => Math.round((row.bbox.y0 + row.bbox.y1) / 2));
    const context = image.getContext('2d');
    if (!context) return centers.slice(0, 100);
    const { width } = image;
    const data = context.getImageData(0, 0, width, image.height).data;
    const band = Math.max(1, Math.round(height * 1.5));
    const top = Math.max(0, centers[0] - height);
    const bottom = Math.min(image.height, centers[centers.length - 1] + Math.round(height * 0.55));
    const columns = new Uint32Array(width);
    for (let y = top; y < bottom; y++) {
        for (let x = 0; x < width; x++) {
            if (data[4 * (y * width + x)] < 150) columns[x]++;
        }
    }
    let peak = 0;
    for (let x = 0; x < width; x++) {
        if (x < width * 0.8 && columns[x] > columns[peak]) peak = x;
    }
    const left = Math.max(0, peak - Math.round(band / 2));
    const right = Math.min(width, left + band);
    const ink = new Uint32Array(image.height);
    for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
            if (data[4 * (y * width + x)] < 150) ink[y]++;
        }
    }
    const radius = Math.round(height * 0.32);
    const scores = Array.from({ length: bottom - top }, (_, i) => {
        const y = top + i;
        let score = 0;
        for (let j = Math.max(top, y - radius); j < Math.min(bottom, y + radius); j++) score += ink[j];
        return { y, score };
    });
    const peaks: number[] = [];
    for (const { y, score } of scores.sort((a, b) => b.score - a.score)) {
        if (score < band * radius * 0.225) break;
        if (peaks.every(other => Math.abs(y - other) > height * 0.72)) peaks.push(y);
    }
    return peaks.length >= centers.length && peaks.length <= centers.length + 10
        ? peaks.sort((a, b) => a - b).slice(0, 100) : centers.slice(0, 100);
}
