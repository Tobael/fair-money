import { BlobReader, ZipReader } from '@zip.js/zip.js';
import { parse } from 'csv-parse/browser/esm/sync';
import { readCsv } from './BrowserCsv';

export type Sheet = { name: string; rows: string[][] };

const maxBytes = 2_000_000;
const maxXmlBytes = 12_000_000;

function xml(source: string) {
    if (/<!DOCTYPE/i.test(source)) throw new Error('Unsupported document');
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Invalid XML');
    return doc;
}

function readRows(doc: Document, strings: string[]) {
    const rows: string[][] = [];
    for (const row of doc.querySelectorAll('sheetData > row')) {
        const cells: string[] = [];
        for (const cell of row.querySelectorAll('c')) {
            const ref = cell.getAttribute('r')?.match(/^([A-Z]{1,3})[1-9]\d*$/);
            if (!ref) throw new Error('Invalid cell reference');
            const column = [...ref[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
            if (column >= 110) throw new Error('Too many columns');
            const value = cell.querySelector('v')?.textContent ?? '';
            const type = cell.getAttribute('t');
            const text = type === 's' ? strings[Number(value)] : type === 'inlineStr' ? cell.querySelector('is')?.textContent : value;
            if (text === undefined || (text?.length ?? 0) > 16000) throw new Error('Invalid value');
            cells[column] = text?.trim() ?? '';
        }
        if (cells.some(Boolean)) rows.push(Array.from(cells, cell => cell ?? ''));
        if (rows.length > 1100) throw new Error('Too many rows');
    }
    return rows;
}

export async function readSpreadsheet(file: File): Promise<Sheet[]> {
    if (file.size > maxBytes) throw new Error('File too large');
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
        const source = await readCsv(file);
        const first = source.split(/\r?\n/, 1)[0];
        const rows: string[][] = parse(source, {
            delimiter: first.includes(';') ? ';' : first.includes('\t') ? '\t' : ',',
            bom: true, skip_empty_lines: true, trim: true, relax_column_count: true, max_record_size: 16000,
        });
        if (rows.length > 1100 || rows.some(row => row.length > 110)) throw new Error('Table too large');
        return [{ name: file.name, rows }];
    }
    const archive = new ZipReader(new BlobReader(file), { useWebWorkers: false });
    try {
        const entries = await archive.getEntries();
        let remaining = maxXmlBytes;
        async function read(path: string) {
            const entry = entries.find(item => item.filename === path);
            if (!entry || entry.directory || entry.encrypted || entry.uncompressedSize > remaining) throw new Error('Invalid workbook');
            const chunks: Uint8Array[] = [];
            await entry.getData(new WritableStream<Uint8Array>({
                write(chunk) {
                    remaining -= chunk.length;
                    if (remaining < 0) throw new Error('Workbook too large');
                    chunks.push(chunk);
                },
            }), { checkSignature: true });
            return xml(await new Blob(chunks as BlobPart[]).text());
        }
        const workbook = await read('xl/workbook.xml');
        const relations = await read('xl/_rels/workbook.xml.rels');
        const strings = entries.some(entry => entry.filename === 'xl/sharedStrings.xml')
            ? Array.from((await read('xl/sharedStrings.xml')).querySelectorAll('si'), item => item.textContent ?? '') : [];
        const sheets: Sheet[] = [];
        for (const sheet of workbook.querySelectorAll('sheet')) {
            const target = Array.from(relations.querySelectorAll('Relationship')).find(link =>
                link.getAttribute('Id') === sheet.getAttribute('r:id'))?.getAttribute('Target');
            if (!target || !/^(?:\/xl\/)?worksheets\/[\w.-]+\.xml$/.test(target)) continue;
            const rows = readRows(await read(target.startsWith('/') ? target.slice(1) : 'xl/' + target), strings);
            if (rows.length) sheets.push({ name: sheet.getAttribute('name') ?? '', rows });
            if (sheets.length > 20) throw new Error('Too many sheets');
        }
        if (!sheets.length) throw new Error('No worksheets');
        return sheets;
    } finally {
        await archive.close();
    }
}
