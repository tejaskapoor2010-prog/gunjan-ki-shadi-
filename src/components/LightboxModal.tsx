import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  X,
} from 'lucide-react';
import type { DrivePhoto } from '../types/album';
import { formatDisplayFolderName } from '../utils/driveParser';

interface LightboxModalProps {
  photo: DrivePhoto | null;
  photosList: DrivePhoto[];
  onClose: () => void;
  onNavigate: (photo: DrivePhoto) => void;
  onDownload: (photo: DrivePhoto) => Promise<void>;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  photo,
  photosList,
  onClose,
  onNavigate,
  onDownload,
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);

  const currentIndex = photo
    ? photosList.findIndex((p) => p.id === photo.id)
    : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < photosList.length - 1;

  useEffect(() => {
    setPreviewLoaded(false);
    setDownloaded(false);
  }, [photo?.id]);

  useEffect(() => {
    if (!photo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        onNavigate(photosList[currentIndex - 1]);
      } else if (e.key === 'ArrowRight' && hasNext) {
        onNavigate(photosList[currentIndex + 1]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [photo, currentIndex, hasPrev, hasNext, photosList, onClose, onNavigate]);

  if (!photo) return null;

  const handleDownloadClick = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await onDownload(photo);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2500);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${photo.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#121113]/96 text-white backdrop-blur-sm"
    >
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white">{photo.name}</p>
          <p className="truncate text-xs text-[#C0C5CE]">
            {photo.folderPath.slice(1).map(formatDisplayFolderName).join(' · ') ||
              photo.folderName}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Toggle photo details"
            aria-pressed={showInfo}
            onClick={() => setShowInfo((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
              showInfo
                ? 'border-[#B76E79] bg-[#B76E79]/25 text-white'
                : 'border-white/20 bg-white/5 text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            <Info className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Details</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadClick}
            disabled={isDownloading}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#B76E79] px-4 text-xs font-medium text-white transition-colors hover:bg-[#9D5661] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{isDownloading ? 'Saving...' : 'Download Picture'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-label="Close photo viewer"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/20 bg-white/5 text-white transition-colors hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8">
        {/* Previous Button */}
        {hasPrev && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => onNavigate(photosList[currentIndex - 1])}
            className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition-colors hover:border-[#B76E79] hover:bg-black/80 sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        {/* Photo Preview */}
        <div className="relative flex max-h-full max-w-full items-center justify-center">
          {!previewLoaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#C0C5CE]/30 border-t-[#B76E79]" />
            </div>
          )}
          <img
            src={photo.previewUrl}
            alt={photo.name}
            referrerPolicy="no-referrer"
            onLoad={() => setPreviewLoaded(true)}
            className={`max-h-[78vh] max-w-[90vw] rounded-sm object-contain shadow-2xl transition-opacity duration-200 ${
              previewLoaded ? 'opacity-100' : 'opacity-40'
            }`}
          />
        </div>

        {/* Next Button */}
        {hasNext && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => onNavigate(photosList[currentIndex + 1])}
            className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition-colors hover:border-[#B76E79] hover:bg-black/80 sm:right-6"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        {/* Info Drawer */}
        {showInfo && (
          <aside
            aria-label="Photograph details"
            className="absolute bottom-4 right-4 z-20 w-72 rounded-xl border border-white/15 bg-[#1B1A1D]/95 p-4 text-xs shadow-xl backdrop-blur-md"
          >
            <h4 className="font-display text-lg font-medium text-white">
              Photo Details
            </h4>
            <dl className="mt-3 space-y-2.5 text-[#C0C5CE]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#8A9099]">Filename</dt>
                <dd className="truncate font-medium text-white">{photo.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#8A9099]">Folder</dt>
                <dd className="truncate text-right text-white">
                  {formatDisplayFolderName(photo.folderName)}
                </dd>
              </div>
              {photo.modifiedLabel && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#8A9099]">Date</dt>
                  <dd className="text-white tabular-nums">{photo.modifiedLabel}</dd>
                </div>
              )}
              {photo.width && photo.height && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#8A9099]">Dimensions</dt>
                  <dd className="text-white tabular-nums">
                    {photo.width} × {photo.height}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-[#8A9099]">Position</dt>
                <dd className="text-white tabular-nums">
                  {currentIndex + 1} of {photosList.length.toLocaleString()}
                </dd>
              </div>
            </dl>
          </aside>
        )}
      </div>
    </div>
  );
};
