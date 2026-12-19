export type LinkHandler = (url: string) => void;

/** Platform boundary for browser navigation and invitation reception in the installed web app. */
export interface LinkReceiver {
    getInitialUrl(): Promise<string | null>;
    subscribe(handler: LinkHandler): () => void;
}

/** Extract an invite reference, preserving a v2 fragment decryption key when present. */
export function inviteTokenFromUrl(input: string): string | null {
    try {
        const url = new URL(input);
        const fragmentKey = new URLSearchParams(url.hash.slice(1)).get('key');
        const queryToken = url.searchParams.get('token');
        if (queryToken && (url.pathname === '/join' || url.pathname === '/invite')) {
            return fragmentKey && !queryToken.includes('#') ? `${queryToken}#key=${encodeURIComponent(fragmentKey)}` : queryToken;
        }

        const match = url.pathname.match(/^\/(?:invite|join)\/([^/]+)\/?$/);
        if (!match?.[1]) return null;
        const token = decodeURIComponent(match[1]);
        return fragmentKey ? `${token}#key=${encodeURIComponent(fragmentKey)}` : token;
    } catch {
        return null;
    }
}
