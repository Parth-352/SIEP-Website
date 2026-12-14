import Link from 'next/link';
import ShowcaseClientWrapper from '@/components/showcase/ShowcaseClientWrapper';

export default function Home() {
  return (
    <>
      <ShowcaseClientWrapper />
      <footer className="relative z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md text-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 py-6 pb-20 sm:pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-extrabold text-slate-900">
              Riders Bay SIEP Portal · Smart Scrambler E-Bike
            </p>
            <p className="text-slate-500">
              SNJB&apos;s KBJ College of Engineering, Chandwad · SIEP Season 7.0 Engineering &amp; Team Operations
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/about" className="hover:text-orange-600 transition-colors">
              About
            </Link>
            <Link href="/competition" className="hover:text-orange-600 transition-colors">
              Competition
            </Link>
            <Link href="/contact" className="hover:text-orange-600 transition-colors">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-orange-600 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/login" className="text-orange-600 hover:underline">
              Team Portal
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
