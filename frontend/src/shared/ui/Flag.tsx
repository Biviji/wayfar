/*
 * Small rectangular country flags (24×18 viewBox), drawn inline so they need no network.
 * Flag colours are content (the flags themselves), not theme colours, so they live here as data.
 */
const FLAGS = {
  TR: (
    <>
      <rect width="24" height="18" fill="#E30A17" />
      <circle cx="9" cy="9" r="4.5" fill="#FFFFFF" />
      <circle cx="10.2" cy="9" r="3.6" fill="#E30A17" />
      <polygon
        points="14.40,6.90 14.92,8.29 16.40,8.35 15.24,9.27 15.63,10.70 14.40,9.88 13.17,10.70 13.56,9.27 12.40,8.35 13.88,8.29"
        fill="#FFFFFF"
      />
    </>
  ),
  GE: (
    <>
      <rect width="24" height="18" fill="#FFFFFF" />
      <rect x="10.3" width="3.4" height="18" fill="#E8112D" />
      <rect y="7.3" width="24" height="3.4" fill="#E8112D" />
    </>
  ),
  ID: (
    <>
      <rect width="24" height="9.05" fill="#E70011" />
      <rect y="9" width="24" height="9.05" fill="#FFFFFF" />
    </>
  ),
  IN: (
    <>
      <rect width="24" height="6.05" fill="#FF9933" />
      <rect y="6" width="24" height="6.05" fill="#FFFFFF" />
      <rect y="12" width="24" height="6.05" fill="#138808" />
      <circle cx="12" cy="9" r="2.2" fill="none" stroke="#000080" strokeWidth="0.7" />
    </>
  ),
  FR: (
    <>
      <rect width="8.05" height="18" fill="#0055A4" />
      <rect x="8" width="8.05" height="18" fill="#FFFFFF" />
      <rect x="16" width="8.05" height="18" fill="#EF4135" />
    </>
  ),
  JP: (
    <>
      <rect width="24" height="18" fill="#FFFFFF" />
      <circle cx="12" cy="9" r="5" fill="#BC002D" />
    </>
  ),
} as const;

export type FlagCode = keyof typeof FLAGS;

interface FlagProps {
  code: FlagCode;
  width?: number;
}

export function Flag({ code, width = 24 }: FlagProps) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={(width * 18) / 24}
      viewBox="0 0 24 18"
      className="shrink-0 rounded-[3px] shadow-[0_0_0_1px_rgba(27,31,36,0.12)]"
    >
      {FLAGS[code]}
    </svg>
  );
}
