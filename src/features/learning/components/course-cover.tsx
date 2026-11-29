import { cn } from "@/lib/utils";

/**
 * Abstract architectural cover art, generated from a seed so every course has a
 * consistent image without shipping stock photography. Echoes the monolith artwork.
 */
export function CourseCover({ seed, className, title }: { seed: number; className?: string; title?: string }) {
  const variant = seed % 3;
  const a = 20 + (seed % 40);
  const b = 55 + ((seed * 7) % 35);
  const id = `cc-${seed}`;
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" className={cn("block bg-navy", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`${id}-d`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f1c2e" />
          <stop offset="1" stopColor="#0b4a47" />
        </linearGradient>
        <linearGradient id={`${id}-l`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2f4f5" />
          <stop offset="1" stopColor="#b9c1c8" />
        </linearGradient>
      </defs>
      {variant === 0 ? (
        <>
          <rect width="160" height="100" fill={`url(#${id}-d)`} />
          <polygon points={`${a},100 ${b + 40},0 160,0 160,100`} fill="#123a3a" opacity="0.85" />
          <polygon points={`${b},100 ${b + 52},0 ${b + 56},0 ${b + 4},100`} fill="#2fc3d5" opacity="0.9" />
          <polygon points={`0,${a + 30} ${a + 30},100 0,100`} fill="#0a2c2b" />
        </>
      ) : variant === 1 ? (
        <>
          <rect width="160" height="100" fill={`url(#${id}-l)`} />
          <polygon points={`${a + 20},0 ${b + 30},0 ${b + 10},100 ${a},100`} fill="#d6dbdf" />
          <polygon points={`${b + 30},0 160,0 160,100 ${b + 10},100`} fill="#8b96a3" opacity="0.75" />
          <polygon points={`0,0 ${a + 20},0 ${a},100 0,100`} fill="#eef0f2" />
        </>
      ) : (
        <>
          <rect width="160" height="100" fill="#0f1c2e" />
          {Array.from({ length: 7 }, (_, i) => (
            <line key={i} x1={-20 + i * 26} y1="100" x2={60 + i * 26} y2="0" stroke={i === 3 ? "#2fc3d5" : "#00a7a0"} strokeOpacity={i === 3 ? 0.95 : 0.28} strokeWidth={i === 3 ? 2 : 1} />
          ))}
          <polygon points={`${b},0 160,0 160,100 ${a + 40},100`} fill="#16263a" opacity="0.65" />
        </>
      )}
    </svg>
  );
}
