import React from "react";

export function Logo({ size = 44 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="shieldGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1E3D" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* Shield Base */}
      <path
        d="M32 5L10 14.5V30.5C10 44.5 19.4 56.2 32 60C44.6 56.2 54 44.5 54 30.5V14.5L32 5Z"
        fill="url(#shieldGrad)"
        stroke="#93C5FD"
        strokeWidth="2.5"
      />
      {/* Microphone Capsule */}
      <rect x="27" y="18" width="10" height="17" rx="5" fill="#FFFFFF" />
      {/* Microphone Stand Arc */}
      <path
        d="M22 31C22 36.5 26.5 41 32 41C37.5 41 42 36.5 42 31"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M32 41V47M26.5 47H37.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      {/* Subtle AI Sparkle Node */}
      <path
        d="M46 15L47.5 18.5L51 20L47.5 21.5L46 25L44.5 21.5L41 20L44.5 18.5L46 15Z"
        fill="#34D399"
      />
    </svg>
  );
}
