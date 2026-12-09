import React from 'react';

interface TopNavProps {
  isSignedIn: boolean;
  userEmail?: string | null;
  onOpenDriveModal: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  isSignedIn,
  userEmail,
  onOpenDriveModal,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#D8DBE2] bg-[#FAF8F7]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-5 py-3.5 sm:px-8">
        {/* Zone 1: Single-line wordmark */}
        <a
          href="#overview"
          className="font-display text-2xl font-medium tracking-tight text-[#1E1D20] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79] rounded-sm"
        >
          Gunjan Ki Shadi
        </a>

        {/* Zone 2: 4 single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#68666D]"
        >
          <a
            href="#overview"
            className="whitespace-nowrap shrink-0 py-1 transition-colors duration-150 hover:text-[#1E1D20] hover:underline hover:decoration-[#B76E79] hover:underline-offset-4"
          >
            Overview
          </a>
          <a
            href="#collections"
            className="whitespace-nowrap shrink-0 py-1 transition-colors duration-150 hover:text-[#1E1D20] hover:underline hover:decoration-[#B76E79] hover:underline-offset-4"
          >
            Collections
          </a>
          <a
            href="#gallery"
            className="whitespace-nowrap shrink-0 py-1 transition-colors duration-150 hover:text-[#1E1D20] hover:underline hover:decoration-[#B76E79] hover:underline-offset-4"
          >
            Gallery
          </a>
          <a
            href="#details"
            className="whitespace-nowrap shrink-0 py-1 transition-colors duration-150 hover:text-[#1E1D20] hover:underline hover:decoration-[#B76E79] hover:underline-offset-4"
          >
            Details
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenDriveModal}
            className="whitespace-nowrap shrink-0 rounded-md border border-[#B76E79] bg-[#B76E79] px-4 py-2 text-xs font-medium tracking-wide text-white transition-colors duration-150 hover:bg-[#9D5661] hover:border-[#9D5661] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79] focus-visible:ring-offset-2"
          >
            {isSignedIn && userEmail ? 'Google Connected' : 'Connect Drive'}
          </button>
        </div>
      </div>
    </header>
  );
};
