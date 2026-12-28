import type { Line, Page, PSM, Worker } from 'tesseract.js';
import { isReceiptTotal, parseReceipt, receiptPriceCutoff, type ReceiptItem } from '../utils/receipt';
import { receiptColumns, receiptImage } from './receiptImage';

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
            if (status === 'recognizing text') progress(Math.round(stage + fraction * (stage === 25 ? 35 : stage === 60 ? 10 : stage === 70 ? 14 : 8)));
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
        const page = lines(result.data);
        const header = page.find(line => /(?:artikel|items?|description|menge|summe in)/i.test(line.text));
        const end = page.find(line => isReceiptTotal(line.text) || /kartenzahlung|barzahlung|payment/i.test(line.text));
        const top = header && (!end || header.bbox.y0 < end.bbox.y0) ? header.bbox.y0 : 0;
        const bottom = end ? Math.min(image.page.height, end.bbox.y1 + (end.bbox.y1 - end.bbox.y0) * 2) : image.page.height;
        const columns = receiptColumns(image, top, bottom);
        if (!columns) return receipt;
        stage = 60;
        const column = await worker.recognize(columns.priceRegion, {}, { text: true, blocks: true });
        signal.throwIfAborted();
        const prices = lines(column.data, columns.priceOffset);
        stage = 70;
        const labels = await worker.recognize(columns.labels, {}, { text: true, blocks: true });
        signal.throwIfAborted();
        const descriptions = lines(labels.data, top);
        if (header && receipt.description && /(?:leergut|artikel|summe|menge|^[-+]?\d)/i.test(receipt.description)) {
            receipt.description = undefined;
        }
        const boundary = end ?? descriptions.find(line => isReceiptTotal(line.text));
        const total = boundary && isReceiptTotal(boundary.text) && prices.find(line =>
            line.bbox.y1 > boundary.bbox.y0 && line.bbox.y0 < boundary.bbox.y1 && /^[\dS]{1,8}[.,]\d{2}$/.test(line.text.trim()));
        const cutoff = receiptPriceCutoff(boundary?.bbox, prices);
        const positions = prices.filter(line => cutoff === undefined || line.bbox.y1 <= cutoff);
        if (total) {
            const { y0, y1 } = total.bbox;
            await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: '0123456789,.' });
            const check = await readPrice(worker, signal, columns.original, columns.start, (y0 + y1) / 2, y1 - y0);
            const printed = total.text.match(/(\d{1,8})[.,](\d{2})/);
            const payment = prices.find(line => line.bbox.y0 >= y1 && line.bbox.y0 < y1 + (y1 - y0) * 2
                && /^\d{1,8}[.,]\d{2}$/.test(line.text.trim()));
            const confirmed = payment?.text.match(/(\d{1,8})[.,](\d{2})/);
            const value = columns.priceOffset && confirmed ? confirmed : check.match(/(\d{1,8})[.,](\d{2})/) ?? printed;
            if (value) receipt.amount = value[1] + '.' + value[2];
            await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
        }
        stage = 84;
        const items = await columnItems(positions, descriptions, page, columns, cutoff, worker, signal, PSM.SINGLE_LINE, value => {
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

function lines(page: Page, offset = 0) {
    return (page.blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines))
        .map(line => ({ ...line, bbox: { ...line.bbox, y0: line.bbox.y0 + offset, y1: line.bbox.y1 + offset } }));
}

async function columnItems(
    prices: Line[], descriptions: Line[], page: Line[], image: NonNullable<ReturnType<typeof receiptColumns>>,
    end: number | undefined, worker: Worker, signal: AbortSignal, mode: PSM, progress: (fraction: number) => void,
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
    const centers = priceCenters(pricesImage, rows, height, end);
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
            const repeated = check.match(/(-?\d{1,8})[.,](\d{2})/);
            if (repeated && (!match || !image.priceOffset || match[1].length < 2)) value = repeated;
        }
        let amount = value ? value[1].replace(/\s/g, '') + '.' + value[2] : '';
        const label = itemLabel(descriptions, page, center, height);
        preview.width = width;
        preview.height = height;
        context.drawImage(original, start, center - height / 2, width, height, 0, 0, width, height);
        if (amount && !amount.startsWith('-') && hasMinus(context, width, height)
            && (amount.indexOf('.') > 1 || /[-−]/.test(price?.text ?? ''))) amount = '-' + amount;
        const uniqueLabel = label === items.at(-1)?.label ? '' : label;
        const pricePreview = preview.toDataURL('image/jpeg', 0.9);
        // Keep enough context to identify a weighed item printed above its price.
        preview.width = start - image.left;
        preview.height = height * 3;
        context.drawImage(original, image.left, center - 2 * height, preview.width, preview.height,
            0, 0, preview.width, preview.height);
        items.push({ label: uniqueLabel.slice(0, 100), amount, preview: pricePreview, source: preview.toDataURL('image/jpeg', 0.9) });
    }
    return items;
}

function itemLabel(descriptions: Line[], page: Line[], center: number, height: number) {
    const candidates = [...descriptions, ...page].flatMap(line => {
        const y = (line.bbox.y0 + line.bbox.y1) / 2;
        if (y < center - height * 1.7 || y > center + height * 0.35) return [];
        const text = line.text.trim().replace(/\s{2,}.*$/s, '').replace(/^[\W\d]+[x×%]\s*/i, '').trim();
        if (!/\p{L}{3}/u.test(text) || /\b(?:EUR|kg|pcs?|artikel|summe|bezahlen|zahlung)\b|\d\s*[x×]\s*\d+[.,]\d+/i.test(text)) return [];
        const score = line.confidence + Math.min(20, text.length) - Math.abs(y - center + height * 0.35) / height * 60;
        return [{ text, score }];
    });
    return candidates.sort((a, b) => b.score - a.score)[0]?.text ?? '';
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
                    && top > height * 0.2 && bottom < height * 0.8 && left < width * 0.45
                    && (height >= 35 || left < width * 0.36);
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
function priceCenters(image: HTMLCanvasElement, rows: Line[], height: number, end?: number) {
    const centers = rows.map(row => Math.round((row.bbox.y0 + row.bbox.y1) / 2));
    const context = image.getContext('2d');
    if (!context) return centers.slice(0, 100);
    const { width } = image;
    const data = context.getImageData(0, 0, width, image.height).data;
    const band = Math.max(1, Math.round(height * 1.5));
    const top = Math.max(0, centers[0] - height);
    const bottom = Math.min(image.height, end ?? centers[centers.length - 1] + Math.round(height * 0.55));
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
        if (score < band * radius * (height < 35 ? 0.17 : 0.225)) break;
        if (peaks.every(other => Math.abs(y - other) > height * 0.72)) peaks.push(y);
    }
    return peaks.length >= centers.length - 2 && peaks.length <= centers.length + 10
        ? peaks.sort((a, b) => a - b).slice(0, 100) : centers.slice(0, 100);
}
