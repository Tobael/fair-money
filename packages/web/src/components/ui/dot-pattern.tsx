import { useId } from 'react';

// Lightweight take on Magic UI's Dot Pattern. One SVG tile covers any panel size.
export function DotPattern() {
    const id = useId();
    return (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full rounded-2xl text-limewash/30 [mask-image:linear-gradient(115deg,transparent_12%,black)]">
            <defs>
                <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
                    <circle cx="8" cy="8" r="1" fill="currentColor" />
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
    );
}
