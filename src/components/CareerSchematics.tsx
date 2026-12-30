import React from 'react';

export const FullStackSchematic: React.FC<{ className?: string }> = ({ className = 'w-full h-36' }) => (
  <svg viewBox="0 0 360 150" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="fs-bg" x1="0" y1="0" x2="360" y2="150" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0C172B" />
        <stop offset="100%" stopColor="#08101E" />
      </linearGradient>
      <linearGradient id="fs-line" x1="40" y1="75" x2="320" y2="75" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#22D3EE" />
      </linearGradient>
    </defs>
    <rect width="360" height="150" rx="8" fill="url(#fs-bg)" />
    <g stroke="#1E293B" strokeWidth="1">
      <line x1="0" y1="30" x2="360" y2="30" />
      <line x1="0" y1="75" x2="360" y2="75" />
      <line x1="0" y1="120" x2="360" y2="120" />
      <line x1="90" y1="0" x2="90" y2="150" />
      <line x1="180" y1="0" x2="180" y2="150" />
      <line x1="270" y1="0" x2="270" y2="150" />
    </g>
    {/* 3 layered architectural tiers */}
    <path d="M98 75H142M218 75H262" stroke="url(#fs-line)" strokeWidth="1.75" strokeDasharray="4 3" />
    <rect x="28" y="42" width="70" height="66" rx="6" fill="#0F1C34" stroke="#3B82F6" strokeWidth="1.25" />
    <rect x="40" y="54" width="46" height="8" rx="2" fill="#1D4ED8" fillOpacity="0.6" />
    <rect x="40" y="68" width="32" height="5" rx="1.5" fill="#64748B" />
    <rect x="40" y="79" width="42" height="5" rx="1.5" fill="#475569" />
    <rect x="40" y="90" width="24" height="5" rx="1.5" fill="#38BDF8" fillOpacity="0.7" />

    <rect x="142" y="34" width="76" height="82" rx="6" fill="#11213D" stroke="#22D3EE" strokeWidth="1.25" />
    <circle cx="180" cy="64" r="14" stroke="#38BDF8" strokeWidth="1.5" />
    <circle cx="180" cy="64" r="5" fill="#22D3EE" />
    <rect x="156" y="88" width="48" height="6" rx="2" fill="#1E3A5F" />
    <rect x="162" y="99" width="36" height="4" rx="1.5" fill="#38BDF8" fillOpacity="0.6" />

    <rect x="262" y="42" width="70" height="66" rx="6" fill="#0F1C34" stroke="#6366F1" strokeWidth="1.25" />
    <ellipse cx="297" cy="58" rx="18" ry="6" stroke="#818CF8" strokeWidth="1.25" />
    <path d="M279 58V88C279 91.3 287.1 94 297 94C306.9 94 315 91.3 315 88V58" stroke="#818CF8" strokeWidth="1.25" />
    <path d="M279 73C279 76.3 287.1 79 297 79C306.9 79 315 76.3 315 73" stroke="#6366F1" strokeWidth="1" />
  </svg>
);

export const AiMlSchematic: React.FC<{ className?: string }> = ({ className = 'w-full h-36' }) => (
  <svg viewBox="0 0 360 150" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="ai-bg" x1="0" y1="0" x2="360" y2="150" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#09192A" />
        <stop offset="100%" stopColor="#08101E" />
      </linearGradient>
    </defs>
    <rect width="360" height="150" rx="8" fill="url(#ai-bg)" />
    {/* Neural graph connections */}
    <g stroke="#22D3EE" strokeOpacity="0.28" strokeWidth="1">
      {[40, 75, 110].map((y1) =>
        [30, 60, 90, 120].map((y2) => <line key={`l1-${y1}-${y2}`} x1="65" y1={y1} x2="155" y2={y2} />)
      )}
      {[30, 60, 90, 120].map((y1) =>
        [45, 75, 105].map((y2) => <line key={`l2-${y1}-${y2}`} x1="155" y1={y1} x2="245" y2={y2} />)
      )}
      {[45, 75, 105].map((y1) => (
        <line key={`l3-${y1}`} x1="245" y1={y1} x2="310" y2="75" stroke="#818CF8" strokeOpacity="0.45" />
      ))}
    </g>
    {/* Nodes */}
    {[40, 75, 110].map((y) => (
      <circle key={`n1-${y}`} cx="65" cy={y} r="6.5" fill="#0B192C" stroke="#3B82F6" strokeWidth="1.5" />
    ))}
    {[30, 60, 90, 120].map((y) => (
      <circle key={`n2-${y}`} cx="155" cy={y} r="7" fill="#0E223A" stroke="#22D3EE" strokeWidth="1.5" />
    ))}
    {[45, 75, 105].map((y) => (
      <circle key={`n3-${y}`} cx="245" cy={y} r="7" fill="#121F3B" stroke="#818CF8" strokeWidth="1.5" />
    ))}
    <circle cx="310" cy="75" r="10" fill="#162A4A" stroke="#22D3EE" strokeWidth="1.75" />
    <circle cx="310" cy="75" r="3.5" fill="#22D3EE" />
  </svg>
);

export const EmbeddedSchematic: React.FC<{ className?: string }> = ({ className = 'w-full h-36' }) => (
  <svg viewBox="0 0 360 150" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="emb-bg" x1="0" y1="0" x2="360" y2="150" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0E1428" />
        <stop offset="100%" stopColor="#080E1B" />
      </linearGradient>
    </defs>
    <rect width="360" height="150" rx="8" fill="url(#emb-bg)" />
    {/* PCB traces */}
    <g stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="1.5">
      <path d="M40 48H110L128 60H146" />
      <path d="M40 75H146" stroke="#22D3EE" strokeOpacity="0.7" />
      <path d="M40 102H110L128 90H146" />
      <path d="M214 60H242L260 46H320" />
      <path d="M214 75H320" stroke="#818CF8" strokeOpacity="0.7" />
      <path d="M214 90H242L260 104H320" />
    </g>
    {/* Pads */}
    {[48, 75, 102].map((y) => (
      <circle key={`lp-${y}`} cx="40" cy={y} r="3.5" fill="#060B14" stroke="#38BDF8" strokeWidth="1.5" />
    ))}
    {[46, 75, 104].map((y) => (
      <circle key={`rp-${y}`} cx="320" cy={y} r="3.5" fill="#060B14" stroke="#818CF8" strokeWidth="1.5" />
    ))}
    {/* MCU package */}
    <rect x="146" y="41" width="68" height="68" rx="6" fill="#0C1526" stroke="#6366F1" strokeWidth="1.5" />
    <rect x="160" y="55" width="40" height="40" rx="3" fill="#13223D" stroke="#22D3EE" strokeWidth="1" />
    <circle cx="168" cy="63" r="2.5" fill="#22D3EE" />
    {/* Top & bottom IC pins */}
    {[158, 170, 182, 194, 202].map((x) => (
      <React.Fragment key={`pin-${x}`}>
        <line x1={x} y1="32" x2={x} y2="41" stroke="#64748B" strokeWidth="2" />
        <line x1={x} y1="109" x2={x} y2="118" stroke="#64748B" strokeWidth="2" />
      </React.Fragment>
    ))}
  </svg>
);

export const CareerVisual: React.FC<{ iconKey: string; className?: string }> = ({ iconKey, className }) => {
  if (iconKey === 'aiml') return <AiMlSchematic className={className} />;
  if (iconKey === 'embedded') return <EmbeddedSchematic className={className} />;
  return <FullStackSchematic className={className} />;
};
