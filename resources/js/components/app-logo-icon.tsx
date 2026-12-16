import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            viewBox="64 64 384 384"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            {...props}
        >
            <path
                d="M 241.64 214 A 86 86 0 0 0 72 234 V 278 A 86 86 0 0 0 244 278 V 248 H 160 V 284 H 203.61 A 46 46 0 0 1 112 278 V 234 A 46 46 0 0 1 199.42 214 Z"
                fill="currentColor"
            />
            <path
                d="M 441.64 214 A 86 86 0 0 0 272 234 V 278 A 86 86 0 0 0 441.64 298 H 399.42 A 46 46 0 0 1 312 278 V 234 A 46 46 0 0 1 399.42 214 Z"
                fill="currentColor"
            />
            <circle cx="368" cy="256" r="28" fill="#FBBF24" />
        </svg>
    );
}
