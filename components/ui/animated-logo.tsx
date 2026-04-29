"use client";

import { useTheme } from "@/components/theme/theme-provider";

export function AnimatedLogo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const { animationsEnabled } = useTheme();

  return (
    <div
      className={`mg-brand flex items-center gap-3 ${className} ${
        !animationsEnabled ? "animate-none" : ""
      }`}
      dir="ltr"
    >
      {/* Hexagon Icon */}
      <div className={`brand-hex relative flex shrink-0 items-center justify-center ${compact ? 'h-8 w-8' : 'h-10 w-10'} ${!animationsEnabled ? "animate-none" : ""}`}>
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 h-full w-full drop-shadow-[0_0_8px_rgba(245,185,66,0.5)]"
        >
          <defs>
            <linearGradient id="hex-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5B942" />
              <stop offset="100%" stopColor="#FFD700" />
            </linearGradient>
            <linearGradient id="hex-border" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F5B942" />
              <stop offset="100%" stopColor="#D4AF37" />
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>
          <polygon
            points="50,5 95,27.5 95,72.5 50,95 5,72.5 5,27.5"
            fill="url(#hex-grad)"
            fillOpacity="0.15"
            stroke="url(#hex-border)"
            strokeWidth="4"
            filter="url(#glow)"
          />
        </svg>
        <span className={`relative z-10 font-bold text-transparent bg-clip-text bg-gradient-to-br from-[#F5B942] to-[#FFD700] ${compact ? 'text-sm' : 'text-xl'}`} style={{ fontFamily: "Arial, sans-serif" }}>
          M
        </span>
      </div>

      {/* Text */}
      {!compact && (
        <div className="flex flex-col justify-center">
          <span
            className="mg-brand-title text-xl font-bold tracking-widest text-[#F5B942] drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]"
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            M.GH.AL
          </span>
          <span className="text-[10px] font-medium text-[var(--text-muted)] tracking-wide mt-[-2px] whitespace-nowrap">
            نظام إدارة المؤسسة الإنسانية
          </span>
        </div>
      )}
    </div>
  );
}
