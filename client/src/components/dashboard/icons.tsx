import type { ReactNode } from "react";

type IconProps = { className?: string };

export function IconGrid({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M4 4h7v7H4V4Z" stroke="currentColor" strokeWidth="2" />
      <path d="M13 4h7v7h-7V4Z" stroke="currentColor" strokeWidth="2" />
      <path d="M4 13h7v7H4v-7Z" stroke="currentColor" strokeWidth="2" />
      <path d="M13 13h7v7h-7v-7Z" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function IconBook({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 19H6a2 2 0 0 0-2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconWallet({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M3 7h18v12H3V7Z" stroke="currentColor" strokeWidth="2" />
      <path d="M17 11h4v4h-4a2 2 0 0 1 0-4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M3 7l2-3h14l2 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconUser({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M20 21a8 8 0 1 0-16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function IconSettings({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M19.4 15a8.4 8.4 0 0 0 .1-1 8.4 8.4 0 0 0-.1-1l2-1.5-2-3.5-2.3.7a7.8 7.8 0 0 0-1.7-1L14.7 3h-5.4L8.6 6.2a7.8 7.8 0 0 0-1.7 1L4.6 6.5l-2 3.5L4.6 11a8.4 8.4 0 0 0-.1 1 8.4 8.4 0 0 0 .1 1l-2 1.5 2 3.5 2.3-.7a7.8 7.8 0 0 0 1.7 1L9.3 21h5.4l.7-3.2a7.8 7.8 0 0 0 1.7-1l2.3.7 2-3.5-2-1.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconChart({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M4 19V5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 19h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 15l3-4 3 2 4-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
