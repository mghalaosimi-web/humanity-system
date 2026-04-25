"use client";

import type { NavIconName } from "@/config/navigation";

export default function NavIcon({
  name,
  className = "h-5 w-5",
}: {
  name: NavIconName;
  className?: string;
}) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
    className,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5 10.5V20h14v-9.5" />
          <path d="M9.5 20v-5h5v5" />
        </svg>
      );
    case "users":
      return (
        <svg {...common}>
          <path d="M16 19a4 4 0 0 0-8 0" />
          <circle cx="12" cy="9" r="3.5" />
          <path d="M5 19a3.5 3.5 0 0 1 2.2-3.25" />
          <path d="M19 19a3.5 3.5 0 0 0-2.2-3.25" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 3 5 6v5c0 4.5 2.5 7.8 7 10 4.5-2.2 7-5.5 7-10V6l-7-3Z" />
          <path d="m9.5 12 1.7 1.7 3.8-4.2" />
        </svg>
      );
    case "logs":
      return (
        <svg {...common}>
          <path d="M6 6h12" />
          <path d="M6 12h12" />
          <path d="M6 18h12" />
          <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "prisoner":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="4" />
          <path d="M9 4v16" />
          <path d="M15 4v16" />
          <circle cx="12" cy="11" r="2.5" />
        </svg>
      );
    case "cases":
      return (
        <svg {...common}>
          <path d="M12 21c4.5-3.2 7-6.2 7-10.3A4.2 4.2 0 0 0 12 7a4.2 4.2 0 0 0-7 3.7C5 14.8 7.5 17.8 12 21Z" />
          <path d="M12 9.5v4.5" />
          <path d="M9.75 12h4.5" />
        </svg>
      );
    case "stethoscope":
      return (
        <svg {...common}>
          <path d="M7 4v5a5 5 0 0 0 10 0V4" />
          <path d="M17 14a3.5 3.5 0 1 1-7 0" />
          <path d="M17 14h2a2 2 0 1 1 0 4h-1" />
          <circle cx="18" cy="18" r="2" />
        </svg>
      );
    case "pharmacy":
      return (
        <svg {...common}>
          <path d="m9 4 6 16" />
          <path d="m15 4-6 16" />
          <path d="M6 9h12" />
          <path d="M6 15h12" />
        </svg>
      );
    case "boxes":
      return (
        <svg {...common}>
          <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M12 12 4 7.5" />
          <path d="M12 12v9" />
          <path d="m20 7.5-8 4.5" />
        </svg>
      );
    case "finance":
      return (
        <svg {...common}>
          <path d="M4 20h16" />
          <path d="M7 16v-5" />
          <path d="M12 16V8" />
          <path d="M17 16V5" />
        </svg>
      );
    case "reports":
      return (
        <svg {...common}>
          <path d="M7 4h7l4 4v12H7z" />
          <path d="M14 4v4h4" />
          <path d="M10 13h5" />
          <path d="M10 17h5" />
          <path d="M10 9h2" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <path d="M12 8.5A3.5 3.5 0 1 1 8.5 12 3.5 3.5 0 0 1 12 8.5Z" />
          <path d="m19.4 15-.8 1.8-2.1.2a6.9 6.9 0 0 1-1.2 1.2l.2 2.1-1.8.8-1.4-1.6a6.9 6.9 0 0 1-1.7 0L9.2 21l-1.8-.8.2-2.1A6.9 6.9 0 0 1 6.4 17l-2.1-.2L3.5 15 5 13.6a6.9 6.9 0 0 1 0-1.7L3.5 10l.8-1.8 2.1-.2A6.9 6.9 0 0 1 7.6 6.8l-.2-2.1L9.2 4l1.4 1.6a6.9 6.9 0 0 1 1.7 0L13.8 4l1.8.8-.2 2.1A6.9 6.9 0 0 1 16.6 8l2.1.2.8 1.8-1.6 1.4a6.9 6.9 0 0 1 0 1.7Z" />
        </svg>
      );
    case "assistant":
      return (
        <svg {...common}>
          <path d="M12 3a7 7 0 0 0-7 7v2.5A2.5 2.5 0 0 0 7.5 15H9v2a3 3 0 0 0 3 3h4" />
          <path d="M19 10a7 7 0 1 0-14 0" />
          <circle cx="9" cy="11" r="1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="11" r="1" fill="currentColor" stroke="none" />
          <path d="M10 15c.7.6 1.4 1 2 1s1.3-.4 2-1" />
        </svg>
      );
    default:
      return null;
  }
}
