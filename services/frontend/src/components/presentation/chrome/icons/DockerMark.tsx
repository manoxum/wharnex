/** Outline Docker mark, aligned to the same optical box as the navigation icons. */
export function DockerMark({ size = 20 }: { size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round">
    <path d="M2 12h14c1.8 0 3-.5 3.8-1.8L19.4 8c1.5.2 2.4 1 2.8 2.3-.6 2-2.1 3.1-4.2 3.4-1.1 4-4 6.3-8.5 6.3C5.3 20 2.4 17.2 2 12Z"/>
    <path d="M4 11V8h3v3M8 11V8h3v3M12 11V8h3v3M8 7V4h3v3M12 7V4h3v3M12 3V1h3v2"/>
    <circle cx="5.5" cy="14.5" r=".5" fill="currentColor" stroke="none"/>
  </svg>
}
