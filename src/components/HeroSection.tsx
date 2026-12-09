import React from 'react';
import { ArrowDownRight, FolderOpen } from 'lucide-react';
import type { DriveFolderNode } from '../types/album';
import { formatDisplayFolderName } from '../utils/driveParser';

const HERO_IMAGE = '/assets/aistudio/_S0A6843_c9ab30fa.JPG';
const CHAPTER_COVERS = [
  '/assets/aistudio/AI5A7196_63268f58.JPG',
  '/assets/aistudio/AI5A2387_9f94f5b9.JPG',
  '/assets/aistudio/255A4535_fb3e9892.JPG',
  '/assets/aistudio/_S0A6871__1__8f260e74.JPG',
];

function pickChapterCover(
  folderName: string,
  index: number
): { src: string; objectPosition: string } {
  const lower = folderName.toLowerCase();
  if (lower.includes('haldi')) {
    return {
      src: '/assets/aistudio/255A4535_fb3e9892.JPG',
      objectPosition: 'object-[50%_20%]',
    };
  }
  if (lower.includes('mehendi') || lower.includes('mehndi')) {
    return {
      src: '/assets/aistudio/AI5A2387_9f94f5b9.JPG',
      objectPosition: 'object-center',
    };
  }
  if (lower.includes('sagan') || lower.includes('sangeet') || lower.includes('engagement')) {
    return {
      src: '/assets/aistudio/AI5A7196_63268f58.JPG',
      objectPosition: 'object-[50%_38%]',
    };
  }
  if (
    lower.includes('wedding') ||
    lower.includes('shadi') ||
    lower.includes('shaadi') ||
    lower.includes('reception') ||
    lower.includes('ceremony')
  ) {
    return {
      src: '/assets/aistudio/_S0A6871__1__8f260e74.JPG',
      objectPosition: 'object-[50%_18%]',
    };
  }
  return {
    src: CHAPTER_COVERS[index % CHAPTER_COVERS.length],
    objectPosition: 'object-[50%_25%]',
  };
}

interface HeroSectionProps {
  rootFolder: DriveFolderNode | null;
  totalPhotos: number;
  totalFolders: number;
  isLoading: boolean;
  onSelectFolder: (folderId: string) => void;
  onOpenDriveModal: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  rootFolder,
  totalPhotos,
  totalFolders,
  isLoading,
  onSelectFolder,
  onOpenDriveModal,
}) => {
  const chapters = rootFolder?.subfolders.slice(0, 4) ?? [];

  const scrollToGallery = () => {
    const el = document.getElementById('gallery');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="overview" className="border-b border-[#D8DBE2] bg-[#FAF8F7]">
      {/* Split-Screen Editorial Hero */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch gap-8 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-14">
        <div className="flex flex-col justify-between lg:col-span-7 lg:py-6">
          <div className="space-y-6">
            <p className="text-xs font-medium tracking-[0.14em] text-[#9D5661]">
              December 2026 <span aria-hidden="true">·</span> Wedding Archive
            </p>

            <h1 className="font-display text-4xl font-medium leading-[1.06] tracking-tight text-[#1E1D20] sm:text-5xl xl:text-[3.75rem] [text-wrap:balance]">
              Timeless Moments in Rose Gold &amp; Silver
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#68666D]">
              Every celebration chapter from your shared Google Drive collection,
              elegantly divided into ceremony folders and camera subfolders for
              effortless browsing and full-resolution keepsake downloads.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={scrollToGallery}
                className="inline-flex items-center gap-2 rounded-md bg-[#1E1D20] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#9D5661] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79] focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                <span>Browse All Photos</span>
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenDriveModal}
                className="inline-flex items-center gap-2 rounded-md border border-[#D8DBE2] bg-white px-5 py-3 text-sm font-medium text-[#1E1D20] transition-colors duration-150 hover:border-[#B76E79] hover:text-[#9D5661] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79] focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                <FolderOpen className="h-4 w-4 text-[#B76E79]" aria-hidden="true" />
                <span>Drive Link &amp; Sign-In</span>
              </button>
            </div>
          </div>

          <div className="mt-10 border-t border-[#D8DBE2] pt-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#68666D] tabular-nums">
              <span>
                {isLoading ? 'Syncing archive' : `${totalPhotos.toLocaleString()} Photos`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isLoading
                  ? 'Discovering subfolders'
                  : `${totalFolders} Folders & Subfolders`}
              </span>
              <span aria-hidden="true">·</span>
              <span>Original Resolution Downloads</span>
            </div>
          </div>
        </div>

        {/* Right Column: Matching Height Portrait Showcase Frame */}
        <div className="lg:col-span-5">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[480px] overflow-hidden rounded-xl border border-[#D8DBE2] bg-[#ECEEF2] lg:h-full lg:max-h-[580px] lg:max-w-none">
            <img
              src={HERO_IMAGE}
              alt="Wedding portrait of the bride and groom"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-[50%_12%]"
            />
            <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5" />
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column Chapter Spotlight Strip */}
      <div
        id="collections"
        className="border-t border-[#D8DBE2] bg-white/75"
      >
        <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-medium tracking-tight text-[#1E1D20] sm:text-3xl">
                Ceremony Chapters
              </h2>
              <p className="mt-1 text-sm text-[#68666D]">
                Select any chapter folder below to jump directly into its photographs.
              </p>
            </div>
            {rootFolder && (
              <button
                type="button"
                onClick={() => {
                  onSelectFolder(rootFolder.id);
                  scrollToGallery();
                }}
                className="text-sm font-medium text-[#9D5661] underline decoration-[#E8C4C4] underline-offset-4 transition-colors hover:text-[#1E1D20] whitespace-nowrap shrink-0"
              >
                View Complete Archive
              </button>
            )}
          </div>

          {isLoading && chapters.length === 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-xl border border-[#D8DBE2] bg-white p-3"
                >
                  <div className="aspect-[4/3] w-full animate-pulse rounded-lg bg-[#ECEEF2]" />
                  <div className="mt-3 h-5 w-2/3 animate-pulse rounded bg-[#ECEEF2]" />
                  <div className="mt-2 h-3.5 w-1/2 animate-pulse rounded bg-[#F2F3F5]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {chapters.map((chapter, index) => {
                const cover = pickChapterCover(chapter.name, index);
                const subfolderNames = chapter.subfolders.map((s) => s.name);
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => {
                      onSelectFolder(chapter.id);
                      scrollToGallery();
                    }}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#D8DBE2] bg-white p-3 text-left transition-all duration-200 hover:border-[#B76E79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79]"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#ECEEF2]">
                      <img
                        src={cover.src}
                        alt={formatDisplayFolderName(chapter.name)}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover ${cover.objectPosition} transition-transform duration-300 group-hover:scale-[1.03]`}
                      />
                    </div>
                    <div className="mt-3.5 flex items-baseline justify-between gap-2 px-1">
                      <h3 className="font-display text-xl font-medium text-[#1E1D20] truncate group-hover:text-[#9D5661]">
                        {formatDisplayFolderName(chapter.name)}
                      </h3>
                      <span className="text-xs font-medium text-[#9D5661] tabular-nums shrink-0">
                        {chapter.totalPhotoCount.toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 px-1 text-xs text-[#68666D] truncate">
                      {subfolderNames.length > 0
                        ? `${subfolderNames.length} Subfolders · ${subfolderNames.join(', ')}`
                        : `${chapter.totalPhotoCount.toLocaleString()} Photographs`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
