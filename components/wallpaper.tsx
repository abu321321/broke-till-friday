/** The view behind the glass: Penang Bridge and the hills, by day or by night. Colours come from the theme. */
const TOWERS = [560, 900];
const LAMPS = Array.from({ length: 30 }, (_, i) => 25 + i * 48);

export default function Wallpaper() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-top)" />
          <stop offset="0.6" stopColor="var(--sky-mid)" />
          <stop offset="1" stopColor="var(--sky-low)" />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sea-far)" />
          <stop offset="1" stopColor="var(--sea-near)" />
        </linearGradient>
      </defs>
      <rect width="1440" height="600" fill="url(#sky)" />
      <circle cx="1130" cy="250" r="78" fill="var(--sun)" />
      <path d="M0 470 C120 380 230 350 340 400 S560 500 700 450 S960 340 1110 400 S1340 480 1440 410 V610 H0Z" fill="var(--hill-far)" />
      <path d="M0 540 C150 470 280 480 420 530 S760 580 930 530 S1260 480 1440 545 V610 H0Z" fill="var(--hill-near)" />
      <rect y="596" width="1440" height="304" fill="url(#sea)" />
      <g stroke="var(--bridge)" fill="none">
        {TOWERS.map((x) => (
          <g key={x}>
            <path d={`M${x} 690 V420`} strokeWidth="12" />
            {[40, 80, 120, 160].map((d) => (
              <path key={d} d={`M${x - d} 622 L${x} ${440 + (160 - d) * 0.5} L${x + d} 622`} strokeWidth="2.5" />
            ))}
          </g>
        ))}
        <path d="M0 626 H1440" strokeWidth="11" />
        <path d="M100 630 V680 M240 630 V680 M380 630 V680 M1080 630 V680 M1220 630 V680 M1360 630 V680" strokeWidth="9" />
      </g>
      <g fill="var(--lamp)">
        {LAMPS.map((x) => (
          <circle key={x} cx={x} cy="614" r="3.5" />
        ))}
      </g>
    </svg>
  );
}
