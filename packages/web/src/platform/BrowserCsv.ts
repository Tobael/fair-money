export async function readCsv(file: File) {
    if (file.size > 2_000_000) throw new Error('CSV too large');
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
}
