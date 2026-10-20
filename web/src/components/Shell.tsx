import type { ReactNode } from 'react';

/** Page frame: the teal gradient background with a centred white card, as in the original design. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-gradient-to-r from-teal-400 via-teal-600 to-cyan-400 px-4 py-12">
      <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-lg bg-white shadow-2xl">
        {children}
      </div>
    </main>
  );
}
