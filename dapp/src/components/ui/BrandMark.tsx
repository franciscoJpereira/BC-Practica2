import React from 'react';

/** Marca: la puerta-reloj de la caja fuerte. Con `busy`, las agujas giran. */
export const BrandMark: React.FC<{ className?: string; busy?: boolean }> = ({ className = 'h-10 w-10', busy }) => {
  const hand = (seconds: number): React.CSSProperties => ({
    transformOrigin: '20px 20px',
    animation: busy ? `hand-turn ${seconds}s linear infinite` : undefined,
  });
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#2747EE" />
      <circle cx="20" cy="20" r="13.5" fill="#FFB52B" />
      <circle cx="20" cy="20" r="11" fill="#FFF6E2" />
      <path d="M20 12.5V20" stroke="#111A4D" strokeWidth="2.8" strokeLinecap="round" style={hand(1.2)} />
      <path d="M20 20l5 3.2" stroke="#FF5C3D" strokeWidth="2.8" strokeLinecap="round" style={hand(6)} />
    </svg>
  );
};
