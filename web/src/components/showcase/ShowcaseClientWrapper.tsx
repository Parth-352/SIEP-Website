"use client";

import dynamic from 'next/dynamic';
import ErrorBoundary from '@/components/ErrorBoundary';

const ShowcaseExperience = dynamic(
  () => import('@/components/showcase/ShowcaseExperience'),
  {
    ssr: false,
    loading: () => (
      <main className="relative w-full min-h-screen bg-[#f5f8fc] text-[#0e131f] pt-16 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#0e131f]/10 bg-white/88 backdrop-blur-md p-6 text-center shadow-sm">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#f97316] mb-2">
            SIEP Season 7.0 · 3D Studio
          </p>
          <h1 className="text-2xl font-black uppercase tracking-tight text-[#0e131f]">
            Smart Scrambler Showcase
          </h1>
          <p className="text-xs text-[#0e131f]/65 mt-2 font-mono">
            Initializing interactive CAD assembly…
          </p>
        </div>
      </main>
    ),
  }
);

export default function ShowcaseClientWrapper() {
  return (
    <ErrorBoundary
      fallback={
        <main className="relative w-full min-h-screen bg-[#f5f8fc] text-[#0e131f] pt-16 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#0e131f]/12 bg-white p-6 text-center shadow-sm">
            <p className="font-mono text-xs uppercase tracking-widest text-[#f97316] font-bold">
              3D Studio Recovery
            </p>
            <p className="text-sm text-[#0e131f] mt-2">
              Unable to initialize WebGL studio on this device.
            </p>
          </div>
        </main>
      }
    >
      <ShowcaseExperience />
    </ErrorBoundary>
  );
}
