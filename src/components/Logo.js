// src/components/Logo.js
import React from 'react';

export default function Logo({ className = 'h-9 w-9' }) {
    return (
        <div className="inline-flex items-center gap-2.5 select-none">
            <svg
                className={className}
                viewBox="0 0 40 40"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
            >
                <rect width="40" height="40" rx="11" className="fill-emerald-800 dark:fill-emerald-600" />
                <path
                    d="M11 15.5C11 14.1193 12.1193 13 13.5 13H26.5C27.8807 13 29 14.1193 29 15.5V25.5C29 26.8807 27.8807 28 26.5 28H13.5C12.1193 28 11 26.8807 11 25.5V15.5Z"
                    className="stroke-white"
                    strokeWidth="2"
                />
                <path
                    d="M22 20.5C22 19.3954 22.8954 18.5 24 18.5H29V22.5H24C22.8954 22.5 22 21.6046 22 20.5Z"
                    className="fill-amber-300"
                />
                <path d="M14 13V11.5C14 10.6716 14.6716 10 15.5 10H24.5C25.3284 10 26 10.6716 26 11.5V13" className="stroke-emerald-200" strokeWidth="1.8" />
            </svg>
            <span className="text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
                Dompet<span className="text-emerald-700 dark:text-emerald-400">Hub</span>
            </span>
        </div>
    );
}
