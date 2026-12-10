import React from 'react';

export const DefaultLogoSvg: React.FC = () => (
  <svg
    className="default-logo-svg"
    viewBox="0 0 360 132"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="La Teoría del Calor"
  >
    <defs>
      <linearGradient id="goldRing" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff099" />
        <stop offset="45%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
      <linearGradient id="blueMetal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#60a5fa" />
        <stop offset="32%" stopColor="#1d4ed8" />
        <stop offset="70%" stopColor="#0f2976" />
        <stop offset="100%" stopColor="#081442" />
      </linearGradient>
    </defs>
    <g fill="none" stroke="url(#goldRing)" strokeWidth="5.5">
      <circle cx="180" cy="64" r="54" />
      <ellipse cx="180" cy="64" rx="28" ry="54" />
      <line x1="180" y1="10" x2="180" y2="118" />
      <path d="M132 42 Q180 54 228 42" />
      <path d="M132 86 Q180 74 228 86" />
    </g>
    <text
      x="86"
      y="42"
      fontFamily="Impact, Arial Black, sans-serif"
      fontSize="28"
      fontStyle="italic"
      fill="url(#blueMetal)"
      stroke="#e2e8f0"
      strokeWidth="2"
    >
      LA
    </text>
    <text
      x="180"
      y="78"
      textAnchor="middle"
      fontFamily="Impact, Arial Black, sans-serif"
      fontSize="48"
      fontStyle="italic"
      fill="url(#blueMetal)"
      stroke="#f8fafc"
      strokeWidth="2.5"
    >
      TEORÍA
    </text>
    <text
      x="180"
      y="110"
      textAnchor="middle"
      fontFamily="Impact, Arial Black, sans-serif"
      fontSize="33"
      fontStyle="italic"
      fill="url(#blueMetal)"
      stroke="#f8fafc"
      strokeWidth="2"
    >
      DEL CALOR
    </text>
    <rect
      x="44"
      y="116"
      width="272"
      height="7"
      rx="2"
      fill="url(#goldRing)"
      stroke="#78350f"
      strokeWidth="1"
    />
  </svg>
);

export const MaxPortraitSvg: React.FC = () => (
  <svg
    viewBox="0 0 155 200"
    width="100%"
    height="100%"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Max Henríquez"
  >
    <rect width="155" height="200" fill="#132c4f" />
    <ellipse cx="77.5" cy="68" rx="31" ry="37" fill="#e5b38c" />
    <path
      d="M46 58 Q54 22 77.5 22 Q101 22 109 58 Q99 38 77.5 38 Q56 38 46 58 Z"
      fill="#1e1b18"
    />
    <circle cx="66" cy="68" r="3" fill="#111" />
    <circle cx="89" cy="68" r="3" fill="#111" />
    <path d="M67 86 Q77.5 92 88 86" stroke="#7c3f2c" strokeWidth="2.2" fill="none" />
    <polygon points="14,200 35,124 120,124 141,200" fill="#7c4d32" />
    <polygon points="60,124 95,124 77.5,160" fill="#ffffff" />
    <polygon points="72,128 83,128 86,184 77.5,194 69,184" fill="#4c1d95" />
    <rect x="0" y="160" width="155" height="16" fill="rgba(0,0,0,0.65)" />
    <text
      x="77.5"
      y="171"
      fill="#ffd54f"
      fontFamily="Arial, sans-serif"
      fontSize="10"
      fontWeight="700"
      textAnchor="middle"
    >
      MAX HENRÍQUEZ
    </text>
  </svg>
);

export const NeveraDefaultSvg: React.FC = () => (
  <svg
    viewBox="0 0 260 175"
    width="100%"
    height="165"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="La Nevera Azul de Colombina"
  >
    <rect x="20" y="34" width="220" height="118" rx="8" fill="#003bd1" stroke="#93c5fd" strokeWidth="3" />
    <polygon
      points="28,34 232,34 218,12 42,12"
      fill="#60a5fa"
      fillOpacity="0.45"
      stroke="#bfdbfe"
      strokeWidth="2"
    />
    <line x1="130" y1="12" x2="130" y2="34" stroke="#ffffff" strokeWidth="2" />
    <rect x="52" y="54" width="120" height="28" rx="14" fill="#001d6e" stroke="#ffffff" strokeWidth="2" />
    <text
      x="112"
      y="73"
      textAnchor="middle"
      fontFamily="Arial, sans-serif"
      fontSize="16"
      fontWeight="900"
      fontStyle="italic"
      fill="#ffffff"
    >
      Colombina
    </text>
    <text
      x="112"
      y="102"
      textAnchor="middle"
      fontFamily="Tahoma, sans-serif"
      fontSize="11"
      fontWeight="700"
      fill="#fde047"
    >
      LA NEVERA AZUL
    </text>
    <text
      x="112"
      y="120"
      textAnchor="middle"
      fontFamily="Tahoma, sans-serif"
      fontSize="9.5"
      fill="#dbeafe"
    >
      EXIGE AQUÍ TU HYDRAPOP
    </text>
    <rect x="44" y="152" width="14" height="10" rx="2" fill="#1e293b" />
    <rect x="202" y="152" width="14" height="10" rx="2" fill="#1e293b" />
  </svg>
);
