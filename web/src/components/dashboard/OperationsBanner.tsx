"use client";

import React from 'react';

interface OperationsBannerProps {
  title: string;
  subtitle?: string;
  description?: string;
  compact?: boolean;
  action?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  children?: React.ReactNode;
}

export default function OperationsBanner({
  title,
  subtitle = "PROJECT OPERATIONS",
  description,
  compact = false,
  action,
  children,
}: OperationsBannerProps) {
  return (
    <div
      className={`relative overflow-hidden bg-[#111622] text-white border border-slate-800 shadow-md ${
        compact ? 'rounded-xl sm:rounded-2xl p-4 sm:px-6 sm:py-4' : 'rounded-2xl sm:rounded-3xl p-5 sm:p-8'
      }`}
    >
      {/* Background Subtle Gradient & Glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0d111a] via-[#141a26] to-[#121620] pointer-events-none" />

      {/* Stylized Glowing Golden-Orange Arc Curve matching Mockup */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden"
        preserveAspectRatio="none"
        viewBox="0 0 1000 180"
      >
        <defs>
          <linearGradient id="bannerOrangeGlow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0" />
            <stop offset="40%" stopColor="#f97316" stopOpacity="0.4" />
            <stop offset="75%" stopColor="#fb923c" stopOpacity="0.9" />
            <stop offset="95%" stopColor="#f59e0b" stopOpacity="1" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0.3" />
          </linearGradient>
          <filter id="bannerGlowBlur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        {/* Soft background glow line */}
        <path
          d="M 350 180 C 600 165, 780 115, 1000 48"
          stroke="url(#bannerOrangeGlow)"
          strokeWidth="3.5"
          fill="none"
          filter="url(#bannerGlowBlur)"
        />
        {/* Crisp core stroke */}
        <path
          d="M 350 180 C 600 165, 780 115, 1000 48"
          stroke="#fed7aa"
          strokeWidth="1.2"
          strokeOpacity="0.85"
          fill="none"
        />
        {/* Secondary subtle wave */}
        <path
          d="M 420 180 C 660 170, 830 135, 1000 70"
          stroke="#f97316"
          strokeWidth="1"
          strokeOpacity="0.3"
          fill="none"
        />
      </svg>

      {/* Content */}
      <div className="relative z-10 space-y-1.5">
        <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-slate-400 uppercase font-sans block">
              {subtitle}
            </span>
            <h1
              className={`font-extrabold tracking-tight text-white font-sans mt-0.5 truncate ${
                compact ? 'text-lg sm:text-2xl' : 'text-2xl sm:text-3xl lg:text-4xl'
              }`}
            >
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {action && (
              <button
                type="button"
                onClick={action.onClick}
                className="px-3.5 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold text-xs sm:text-sm shadow-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {action.icon}
                <span>{action.label}</span>
              </button>
            )}
            {children}
          </div>
        </div>

        {description && (
          <p
            className={`text-slate-300 font-sans max-w-2xl ${
              compact ? 'text-[11px] sm:text-xs line-clamp-2' : 'text-xs sm:text-sm'
            }`}
          >
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
