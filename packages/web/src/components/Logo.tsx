import type { SVGProps } from 'react';

export function BrandLogo(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            {...props}
        >
            <circle cx="16" cy="16" r="16" fill="url(#logo-gradient)" />
            <path
                d="M16 6V26M8 12L6 16L8 20M24 12L26 16L24 20M13 14H19V18H13V14Z"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <defs>
                <linearGradient
                    id="logo-gradient"
                    x1="0"
                    y1="0"
                    x2="32"
                    y2="32"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop stopColor="#004502" />
                    <stop offset="1" stopColor="#9B7E46" />
                </linearGradient>
            </defs>
        </svg>
    );
}
