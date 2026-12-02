"use client";

import dynamic from 'next/dynamic';
import ErrorBoundary from '@/components/ErrorBoundary';

const HomeTestExperience = dynamic(
  () => import('@/components/home-test/HomeTestExperience'),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[100dvh] w-full studio-grid-light flex items-center justify-center font-mono text-xs uppercase tracking-[0.25em] text-grey">
        Initializing 3D Digital Twin...
      </div>
    ),
  }
);

export default function HomeTestPage() {
  return (
    <ErrorBoundary
      fallback={
        <main className="min-h-[100dvh] w-full studio-grid-light flex items-center justify-center p-6 font-sans">
          <div className="max-w-md rounded-2xl border border-jet-black/15 bg-white p-6 text-center shadow-sm">
            <p className="font-mono text-xs uppercase tracking-widest text-orange font-bold mb-2">
              3D Test Bench Error
            </p>
            <p className="text-sm text-grey">
              Could not initialize the WebGL exploded bike preview.
            </p>
          </div>
        </main>
      }
    >
      <HomeTestExperience />
    </ErrorBoundary>
  );
}
