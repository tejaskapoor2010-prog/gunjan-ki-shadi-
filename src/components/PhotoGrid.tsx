import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Download,
  FolderOpen,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  Search,
  X,
} from 'lucide-react';
import type {
  DriveFolderNode,
  DrivePhoto,
  GridDensity,
  SortOrder,
} from '../types/album';
import {
  filterAndSortPhotos,
  formatDisplayFolderName,
  groupPhotosBySection,
} from '../utils/driveParser';

const PAGE_BATCH_SIZE = 60;

interface PhotoTileProps {
  photo: DrivePhoto;
  density: GridDensity;
  isSelected: boolean;
  selectionMode: boolean;
  onOpen: (photo: DrivePhoto) => void;
  onToggleSelect: (photoId: string) => void;
  onDownload: (photo: DrivePhoto) => void;
}

const PhotoTile: React.FC<PhotoTileProps> = ({
  photo,
  density,
  isSelected,
  selectionMode,
  onOpen,
  onToggleSelect,
  onDownload,
}) => {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  return (
    <div
      data-testid="photo-tile"
      className={`group relative overflow-hidden rounded-lg bg-[#ECEEF2] transition-all duration-150 ${
        density === 'compact' ? 'aspect-square' : 'aspect-[4/3]'
      } ${
        isSelected
          ? 'ring-2 ring-[#B76E79] ring-offset-2 ring-offset-[#FAF8F7]'
          : 'ring-1 ring-[#D8DBE2]/80'
      }`}
    >
      {/* Main Clickable Image Area (Native Button) */}
      <button
        type="button"
        aria-label={`Open ${photo.name}`}
        onClick={() => {
          if (selectionMode) {
            onToggleSelect(photo.id);
          } else {
            onOpen(photo);
          }
        }}
        className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B76E79]"
      >
        {!imgError ? (
          <img
            src={photo.thumbUrl}
            alt={`${photo.name} from ${photo.folderName}`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover object-[50%_20%] transition-transform duration-200 ease-out group-hover:scale-[1.03] ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F6ECEE] to-[#ECEEF2] p-3 text-center">
            <ImageIcon className="h-6 w-6 text-[#9D5661]" aria-hidden="true" />
            <span className="mt-2 max-w-full truncate text-xs font-medium text-[#1E1D20]">
              {photo.name}
            </span>
          </div>
        )}

        {/* Bottom Scrim on Hover */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/25 to-transparent opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100" />
      </button>

      {/* Top-Left Selection Checkbox Button */}
      <button
        type="button"
        aria-label={`${isSelected ? 'Deselect' : 'Select'} ${photo.name}`}
        aria-pressed={isSelected}
        onClick={(e) => {
          e.stopPropagation();
          onToggleSelect(photo.id);
        }}
        className={`absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79] ${
          isSelected
            ? 'border-[#B76E79] bg-[#B76E79] text-white opacity-100'
            : selectionMode
            ? 'border-white/90 bg-black/40 text-white opacity-100 hover:bg-black/65'
            : 'border-white/90 bg-black/40 text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-black/65'
        }`}
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {/* Bottom Filename & Direct Download Button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
        <span className="truncate text-[11px] font-medium text-white drop-shadow-sm">
          {photo.name}
        </span>
        <button
          type="button"
          aria-label={`Download ${photo.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onDownload(photo);
          }}
          className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/95 text-[#1E1D20] shadow-sm transition-colors duration-150 hover:bg-[#B76E79] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B76E79]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

interface PhotoGridProps {
  rootFolder: DriveFolderNode;
  activeFolder: DriveFolderNode;
  allActivePhotos: DrivePhoto[];
  onSelectFolder: (folderId: string) => void;
  onOpenLightbox: (photo: DrivePhoto, orderedList: DrivePhoto[]) => void;
  onDownloadPhoto: (photo: DrivePhoto) => Promise<void>;
  onDownloadMultiple: (photos: DrivePhoto[]) => Promise<void>;
}

export const PhotoGrid: React.FC<PhotoGridProps> = ({
  rootFolder,
  activeFolder,
  allActivePhotos,
  onSelectFolder,
  onOpenLightbox,
  onDownloadPhoto,
  onDownloadMultiple,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('original');
  const [density, setDensity] = useState<GridDensity>('comfortable');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH_SIZE);
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Reset pagination when folder or search changes
  useEffect(() => {
    setVisibleLimit(PAGE_BATCH_SIZE);
  }, [activeFolder.id, searchQuery, sortOrder]);

  const filteredPhotos = useMemo(
    () => filterAndSortPhotos(allActivePhotos, searchQuery, sortOrder),
    [allActivePhotos, searchQuery, sortOrder]
  );

  const visiblePhotos = useMemo(
    () => filteredPhotos.slice(0, visibleLimit),
    [filteredPhotos, visibleLimit]
  );

  const sections = useMemo(
    () => groupPhotosBySection(visiblePhotos, rootFolder, activeFolder.id),
    [visiblePhotos, rootFolder, activeFolder.id]
  );

  const remainingCount = Math.max(0, filteredPhotos.length - visiblePhotos.length);

  // Automatic Google Photos-style incremental scroll loading
  useEffect(() => {
    if (remainingCount === 0) return;
    const target = loadMoreRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE);
        }
      },
      { rootMargin: '400px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [remainingCount, visibleLimit]);

  const toggleSelectPhoto = (photoId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) {
        next.delete(photoId);
      } else {
        next.add(photoId);
      }
      return next;
    });
  };

  const selectedPhotos = useMemo(
    () => filteredPhotos.filter((p) => selectedIds.has(p.id)),
    [filteredPhotos, selectedIds]
  );

  const handleBatchDownload = async () => {
    if (selectedPhotos.length === 0 || isBatchDownloading) return;
    setIsBatchDownloading(true);
    try {
      await onDownloadMultiple(selectedPhotos);
    } finally {
      setIsBatchDownloading(false);
    }
  };

  const breadcrumbSegments = activeFolder.path;

  return (
    <div className="min-w-0 flex-1">
      {/* Workspace Header + Breadcrumb */}
      <div className="mb-5 flex flex-col gap-4 border-b border-[#D8DBE2] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <nav aria-label="Folder breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#68666D]">
              <button
                type="button"
                onClick={() => onSelectFolder(rootFolder.id)}
                className="transition-colors hover:text-[#9D5661]"
              >
                All Photos
              </button>
              {breadcrumbSegments.slice(1).map((segment, idx) => {
                const isLast = idx === breadcrumbSegments.slice(1).length - 1;
                // Find matching parent folder if intermediate
                const matchingParent = rootFolder.subfolders.find(
                  (f) => f.name === segment
                );
                return (
                  <React.Fragment key={`${segment}-${idx}`}>
                    <span aria-hidden="true">/</span>
                    {!isLast && matchingParent ? (
                      <button
                        type="button"
                        onClick={() => onSelectFolder(matchingParent.id)}
                        className="transition-colors hover:text-[#9D5661]"
                      >
                        {formatDisplayFolderName(segment)}
                      </button>
                    ) : (
                      <span className="font-medium text-[#1E1D20]">
                        {formatDisplayFolderName(segment)}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>

            <h2 className="mt-1 font-display text-2xl font-medium tracking-tight text-[#1E1D20] sm:text-3xl">
              {activeFolder.id === rootFolder.id
                ? 'Complete Wedding Gallery'
                : formatDisplayFolderName(activeFolder.name)}
            </h2>
          </div>

          <div className="text-xs text-[#68666D] tabular-nums">
            {filteredPhotos.length.toLocaleString()}{' '}
            {filteredPhotos.length === 1 ? 'photograph' : 'photographs'}
          </div>
        </div>

        {/* Subfolder Quick Cards when viewing a folder that has subfolders */}
        {activeFolder.subfolders.length > 0 && activeFolder.id !== rootFolder.id && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#68666D] mr-1">Subfolders:</span>
            {activeFolder.subfolders.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectFolder(sub.id)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DBE2] bg-white px-3 py-1.5 text-xs font-medium text-[#1E1D20] transition-colors hover:border-[#B76E79] hover:text-[#9D5661] whitespace-nowrap shrink-0"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#B76E79]" aria-hidden="true" />
                <span>{sub.name}</span>
                <span className="text-[#68666D] tabular-nums">
                  {sub.totalPhotoCount.toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Toolbar: Search, Sort, Grid Density, Multi-Select */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68666D]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search filename or folder..."
              aria-label="Search filename or folder"
              className="w-full rounded-md border border-[#D8DBE2] bg-white py-2 pl-9 pr-8 text-sm text-[#1E1D20] placeholder:text-[#8A9099] focus:border-[#B76E79] focus:outline-none focus:ring-1 focus:ring-[#B76E79]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#68666D] hover:text-[#1E1D20]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sort-order-select" className="sr-only">
              Sort photographs
            </label>
            <select
              id="sort-order-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="rounded-md border border-[#D8DBE2] bg-white px-3 py-2 text-xs font-medium text-[#1E1D20] focus:border-[#B76E79] focus:outline-none"
            >
              <option value="original">Sort: Album Order</option>
              <option value="name-asc">Sort: Filename A–Z</option>
              <option value="name-desc">Sort: Filename Z–A</option>
            </select>

            <div
              role="group"
              aria-label="Grid density"
              className="inline-flex items-center rounded-md border border-[#D8DBE2] bg-white p-0.5"
            >
              <button
                type="button"
                aria-label="Comfortable grid"
                aria-pressed={density === 'comfortable'}
                onClick={() => setDensity('comfortable')}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  density === 'comfortable'
                    ? 'bg-[#F6ECEE] text-[#9D5661]'
                    : 'text-[#68666D] hover:text-[#1E1D20]'
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Compact Google Photos grid"
                aria-pressed={density === 'compact'}
                onClick={() => setDensity('compact')}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  density === 'compact'
                    ? 'bg-[#F6ECEE] text-[#9D5661]'
                    : 'text-[#68666D] hover:text-[#1E1D20]'
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              aria-pressed={selectionMode}
              onClick={() => {
                setSelectionMode((prev) => !prev);
                if (selectionMode) {
                  setSelectedIds(new Set());
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectionMode
                  ? 'border-[#B76E79] bg-[#F6ECEE] text-[#9D5661]'
                  : 'border-[#D8DBE2] bg-white text-[#1E1D20] hover:border-[#B76E79]'
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{selectionMode ? 'Done Selecting' : 'Select Photos'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Select Floating Bar */}
      {selectedPhotos.length > 0 && (
        <div
          role="region"
          aria-label="Selected photos actions"
          className="sticky top-16 z-20 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#B76E79] bg-white px-4 py-3 shadow-sm"
        >
          <span className="text-sm font-medium text-[#1E1D20] tabular-nums">
            {selectedPhotos.length} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-md border border-[#D8DBE2] px-3 py-1.5 text-xs font-medium text-[#68666D] hover:text-[#1E1D20] whitespace-nowrap shrink-0"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={isBatchDownloading}
              onClick={handleBatchDownload}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#B76E79] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#9D5661] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isBatchDownloading
                  ? 'Downloading...'
                  : `Download (${selectedPhotos.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Photo Sections (Google Photos Grouping) */}
      {sections.length === 0 ? (
        <div className="rounded-xl border border-[#D8DBE2] bg-white px-6 py-16 text-center">
          <p className="font-display text-2xl font-medium text-[#1E1D20]">
            No matching photographs
          </p>
          <p className="mt-2 text-sm text-[#68666D]">
            {searchQuery
              ? `No images matched "${searchQuery}" in this folder.`
              : 'This folder does not contain image files yet.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 rounded-md border border-[#D8DBE2] bg-white px-4 py-2 text-xs font-medium text-[#1E1D20] hover:border-[#B76E79]"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-9">
          {sections.map((section) => (
            <section key={section.id} aria-label={section.title}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h3 className="font-display text-xl font-medium text-[#1E1D20]">
                    {formatDisplayFolderName(section.title)}
                  </h3>
                  {section.subtitle && (
                    <span className="text-xs text-[#68666D]">
                      {section.subtitle}
                    </span>
                  )}
                </div>
                <span className="text-xs text-[#68666D] tabular-nums">
                  {section.photos.length.toLocaleString()} shown
                </span>
              </div>

              <div
                className={
                  density === 'compact'
                    ? 'grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-7'
                    : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
                }
              >
                {section.photos.map((photo) => (
                  <PhotoTile
                    key={photo.id}
                    photo={photo}
                    density={density}
                    isSelected={selectedIds.has(photo.id)}
                    selectionMode={selectionMode}
                    onOpen={(p) => onOpenLightbox(p, filteredPhotos)}
                    onToggleSelect={toggleSelectPhoto}
                    onDownload={onDownloadPhoto}
                  />
                ))}
              </div>
            </section>
          ))}

          {/* Load More Control + Scroll Sentinel */}
          {remainingCount > 0 && (
            <div ref={loadMoreRef} className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
                className="rounded-md border border-[#D8DBE2] bg-white px-6 py-2.5 text-sm font-medium text-[#1E1D20] transition-colors hover:border-[#B76E79] hover:text-[#9D5661]"
              >
                Show more photos ({remainingCount.toLocaleString()} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
