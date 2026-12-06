import React from "react";

export function HexaShieldLogo({
  size = 28,
  showWordmark = true,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z"
          fill="#181F25"
          stroke="#29323A"
          strokeWidth="1.5"
        />
        <path
          d="M18 9L25.5 13.3V22.7L18 27L10.5 22.7V13.3L18 9Z"
          stroke="#F1F4F6"
          strokeOpacity="0.72"
          strokeWidth="1.5"
        />
        <circle cx="18" cy="18" r="2.2" fill="#9AA5AE" />
      </svg>
      {showWordmark && (
        <span className="text-[17px] font-medium tracking-[-0.01em] leading-none text-[#F1F4F6]">
          HexaShield
        </span>
      )}
    </span>
  );
}
