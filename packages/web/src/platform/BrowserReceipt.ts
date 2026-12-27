const maxBytes = 15 * 1024 * 1024;
const maxPixels = 32_000_000;
const maxSide = 2000;

async function prepareImage(file: File): Promise<Blob> {
    if (!file.size || file.size > maxBytes || !/^image\/(?:jpeg|png|webp|heic|heif)$/i.test(file.type)) {
        throw new Error('Unsupported receipt');
    }
    const bitmap = await createImageBitmap(file);
    try {
        if (bitmap.width * bitmap.height > maxPixels) throw new Error('Image too large');
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas unavailable');
        context.fillStyle = 'white';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Invalid image')), 'image/png');
        });
    } finally {
        bitmap.close();
    }
}

export async function readReceipt(file: File, signal: AbortSignal): Promise<string> {
    const image = await prepareImage(file);
    signal.throwIfAborted();
    const { createWorker, OEM } = await import('tesseract.js');
    signal.throwIfAborted();
    const worker = await createWorker('deu+eng', OEM.LSTM_ONLY, {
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
        const result = await worker.recognize(image);
        signal.throwIfAborted();
        return result.data.text;
    } finally {
        signal.removeEventListener('abort', stop);
        await worker.terminate();
    }
}
