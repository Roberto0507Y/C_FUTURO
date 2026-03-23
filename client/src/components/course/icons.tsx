import type { ReactNode } from "react";

export type CourseNavIcon = (props: { className?: string }) => ReactNode;

type IconProps = { className?: string };

export function IconAnnouncements({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M4 11V8a2 2 0 0 1 2-2h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 6h4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 12h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 16h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconMaterials({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M7 4h11a2 2 0 0 1 2 2v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M7 4a3 3 0 0 0-3 3v13a2 2 0 0 0 2 2h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 8h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconAssignments({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M8 6h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 18h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4.5 6.5l1 1 2-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 12.5l1 1 2-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 18.5l1 1 2-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconQuiz({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M7 3h8l4 4v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M15 3v4h4" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 11h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 15h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 19h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconGrades({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 2l2.1 6.5H21l-5.6 4 2.1 6.5L12 15.5 6.5 19 8.6 12.5 3 8.5h6.9L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function IconAttendance({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M8 3v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 3v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4.5 7.5h15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M6 5h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M8 12l2 2 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSettings({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" stroke="currentColor" strokeWidth="2" />
      <path d="M19.4 15a7.9 7.9 0 0 0 .1-1 7.9 7.9 0 0 0-.1-1l2-1.5-2-3.5-2.4 1a7.5 7.5 0 0 0-1.7-1L15 3h-6l-.3 2.5a7.5 7.5 0 0 0-1.7 1l-2.4-1-2 3.5 2 1.5a7.9 7.9 0 0 0-.1 1 7.9 7.9 0 0 0 .1 1l-2 1.5 2 3.5 2.4-1a7.5 7.5 0 0 0 1.7 1L9 21h6l.3-2.5a7.5 7.5 0 0 0 1.7-1l2.4 1 2-3.5-2-1.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function IconDiscussions({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M21 12a8 8 0 0 1-8 8H7l-4 2 1.2-3.6A8 8 0 1 1 21 12Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 11h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 15h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconBack({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconRefresh({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M20 12a8 8 0 1 1-2.3-5.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 4v6h-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function IconRoom({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M4 5h10a3 3 0 0 1 3 3v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 19h10a3 3 0 0 0 3-3v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 9h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 13h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M17 10l4-2v8l-4-2v-4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
