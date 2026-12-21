import type { TextSharing } from './TextSharing';

export class BrowserTextSharing implements TextSharing {
    private readonly writeText: (text: string) => Promise<void>;

    constructor(writeText: (text: string) => Promise<void> = (text) => navigator.clipboard.writeText(text)) {
        this.writeText = writeText;
    }

    async share(text: string) {
        if (typeof navigator.share !== 'function') {
            await this.copy(text);
            return 'copied';
        }
        await navigator.share({ text });
        return 'shared';
    }

    copy(text: string): Promise<void> {
        return this.writeText(text);
    }
}
