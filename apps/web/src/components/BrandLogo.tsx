export function BrandLogo({
  className = "h-9 w-9 shrink-0 text-hud-gold",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M18 2.5L31.4 10.25V25.75L18 33.5L4.6 25.75V10.25L18 2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="rgba(197, 155, 71, 0.08)"
      />
      <path
        d="M18 7.5L26.8 12.6V23.4L18 28.5L9.2 23.4V12.6L18 7.5Z"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M18 10.5L20.1 15.9L25.5 18L20.1 20.1L18 25.5L15.9 20.1L10.5 18L15.9 15.9L18 10.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
