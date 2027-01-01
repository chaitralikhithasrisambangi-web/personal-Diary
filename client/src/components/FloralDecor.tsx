export function BotanicalSprig({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 16C28 16 40 16 60 16C80 16 92 16 112 16"
        stroke="#C7AE98"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M44 16C42 10 35 7 31 9C32 14 38 16 44 16Z"
        fill="#D8C8B8"
        stroke="#765747"
        strokeWidth="0.9"
      />
      <path
        d="M44 16C42 22 35 25 31 23C32 18 38 16 44 16Z"
        fill="#D8C8B8"
        stroke="#765747"
        strokeWidth="0.9"
      />
      <path
        d="M76 16C78 10 85 7 89 9C88 14 82 16 76 16Z"
        fill="#D8C8B8"
        stroke="#765747"
        strokeWidth="0.9"
      />
      <path
        d="M76 16C78 22 85 25 89 23C88 18 82 16 76 16Z"
        fill="#D8C8B8"
        stroke="#765747"
        strokeWidth="0.9"
      />
      <circle cx="60" cy="16" r="4" fill="#FFFDF9" stroke="#765747" strokeWidth="1.1" />
      <circle cx="60" cy="16" r="1.4" fill="#765747" />
    </svg>
  );
}

export function VintageDivider({ label }: { label?: string }) {
  return (
    <div className="journal-divider my-6">
      {label ? (
        <span className="font-hand text-xl tracking-wide text-[#765747]">{label}</span>
      ) : (
        <span className="text-sm text-[#765747]" aria-hidden="true">
          ♡
        </span>
      )}
    </div>
  );
}
