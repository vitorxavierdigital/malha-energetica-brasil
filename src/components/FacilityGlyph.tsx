import React from 'react';
import { FacilityType } from '../types/network';

interface FacilityGlyphProps {
  type: FacilityType;
  className?: string;
  size?: number;
}

export const FacilityGlyph: React.FC<FacilityGlyphProps> = ({
  type,
  className = '',
  size = 16,
}) => {
  switch (type) {
    case 'refinaria':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 21h18" />
          <path d="M5 21V9l4 2V9l4 2V5h4v16" />
          <path d="M17 5V3" />
          <path d="M9 17h2" />
          <path d="M9 14h2" />
        </svg>
      );
    case 'ponto_entrega':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v4" />
          <path d="M12 18v4" />
          <path d="M2 12h4" />
          <path d="M18 12h4" />
        </svg>
      );
    case 'processamento_gas':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M9 3h6" />
          <path d="M10 3v5l-5 9a2.4 2.4 0 0 0 2.1 3.6h9.8A2.4 2.4 0 0 0 19 17l-5-9V3" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case 'termeletrica':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case 'estacao_compressao':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 12h16" />
          <path d="M8 7l5 5-5 5" />
          <path d="M14 7l5 5-5 5" />
        </svg>
      );
    case 'terminal_exportacao':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="5" r="2.5" />
          <path d="M12 7.5V21" />
          <path d="M5 13a7 7 0 0 0 14 0" />
          <path d="M8 10h8" />
        </svg>
      );
    case 'plataforma_offshore':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M2 20c2-1 4-1 6 0s4 1 6 0 4-1 6 0" />
          <path d="M6 17l2-7h8l2 7" />
          <path d="M5 10h14" />
          <path d="M10 10V4l2-2 2 2v6" />
          <path d="M16 7l3-3" />
        </svg>
      );
    case 'ponto_internacional':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        </svg>
      );
  }
};
