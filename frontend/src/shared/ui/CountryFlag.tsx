/** Country flag (3:2) from /public/flags, by ISO-2 code. Decorative: the country name is always shown next to it. */
export function CountryFlag({ code, width = 20 }: { code: string; width?: number }) {
  const height = Math.round((width * 2) / 3);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs, no optimisation needed
    <img
      src={`/flags/${code.toUpperCase()}.svg`}
      alt=""
      aria-hidden="true"
      width={width}
      height={height}
      loading="lazy"
      style={{
        display: "block",
        width,
        height,
        flexShrink: 0,
        objectFit: "cover",
        borderRadius: width >= 28 ? 3 : 2,
        boxShadow: "0 0 0 1px rgba(27, 31, 36, 0.12)",
      }}
    />
  );
}
