import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Folder, Images } from 'lucide-react';
import type { DriveFolderNode } from '../types/album';
import { formatDisplayFolderName } from '../utils/driveParser';

interface FolderSidebarProps {
  rootFolder: DriveFolderNode;
  activeFolderId: string;
  onSelectFolder: (folderId: string) => void;
}

export const FolderSidebar: React.FC<FolderSidebarProps> = ({
  rootFolder,
  activeFolderId,
  onSelectFolder,
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>([rootFolder.id]);
    for (const sub of rootFolder.subfolders) {
      initial.add(sub.id);
    }
    return initial;
  });

  const toggleExpand = (folderId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  // Flatten all folders for quick mobile ribbon
  const flatMobileItems: Array<{ id: string; label: string; count: number; depth: number }> = [
    {
      id: rootFolder.id,
      label: 'All Photos',
      count: rootFolder.totalPhotoCount,
      depth: 0,
    },
  ];
  for (const folder of rootFolder.subfolders) {
    flatMobileItems.push({
      id: folder.id,
      label: formatDisplayFolderName(folder.name),
      count: folder.totalPhotoCount,
      depth: 0,
    });
    for (const sub of folder.subfolders) {
      flatMobileItems.push({
        id: sub.id,
        label: `${formatDisplayFolderName(folder.name)} / ${sub.name}`,
        count: sub.totalPhotoCount,
        depth: 1,
      });
    }
  }

  return (
    <>
      {/* Mobile / Tablet Horizontal Folder Rail */}
      <div className="mb-5 lg:hidden">
        <div
          aria-label="Wedding folders"
          className="flex items-center gap-2 overflow-x-auto pb-2"
        >
          {flatMobileItems.map((item) => {
            const active = activeFolderId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectFolder(item.id)}
                className={`whitespace-nowrap shrink-0 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? 'border-[#B76E79] bg-[#F6ECEE] text-[#9D5661]'
                    : 'border-[#D8DBE2] bg-white text-[#1E1D20] hover:border-[#B76E79]'
                }`}
              >
                <span>{item.label}</span>
                <span className="ml-1.5 text-[#68666D] tabular-nums">
                  {item.count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Sticky Folder & Subfolder Tree */}
      <aside
        aria-label="Album folders and subfolders"
        className="hidden lg:block lg:w-80 lg:shrink-0"
      >
        <div className="sticky top-20 rounded-xl border border-[#D8DBE2] bg-white p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[#ECEEF2] pb-3">
            <h2 className="font-display text-xl font-medium text-[#1E1D20]">
              Folders
            </h2>
            <span className="text-xs text-[#68666D] tabular-nums">
              {rootFolder.totalPhotoCount.toLocaleString()} total
            </span>
          </div>

          <nav aria-label="Folder tree" className="space-y-1">
            {/* Root All Photos */}
            <button
              type="button"
              aria-pressed={activeFolderId === rootFolder.id}
              onClick={() => onSelectFolder(rootFolder.id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-150 ${
                activeFolderId === rootFolder.id
                  ? 'bg-[#F6ECEE] font-medium text-[#9D5661]'
                  : 'text-[#1E1D20] hover:bg-[#FAF8F7]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Images
                  className={`h-4 w-4 shrink-0 ${
                    activeFolderId === rootFolder.id
                      ? 'text-[#B76E79]'
                      : 'text-[#68666D]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">All Photos</span>
              </span>
              <span className="ml-2 text-xs text-[#68666D] tabular-nums shrink-0">
                {rootFolder.totalPhotoCount.toLocaleString()}
              </span>
            </button>

            {/* Folders and nested subfolders */}
            {rootFolder.subfolders.map((folder) => {
              const hasChildren = folder.subfolders.length > 0;
              const isExpanded = expandedIds.has(folder.id);
              const isFolderActive = activeFolderId === folder.id;

              return (
                <div key={folder.id} className="pt-0.5">
                  <div className="flex items-center gap-1">
                    {hasChildren ? (
                      <button
                        type="button"
                        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${folder.name}`}
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpand(folder.id)}
                        className="flex h-8 w-6 shrink-0 items-center justify-center rounded text-[#68666D] hover:bg-[#FAF8F7] hover:text-[#1E1D20]"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      <span className="w-6 shrink-0" aria-hidden="true" />
                    )}

                    <button
                      type="button"
                      aria-pressed={isFolderActive}
                      onClick={() => onSelectFolder(folder.id)}
                      className={`flex flex-1 items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm min-w-0 transition-colors duration-150 ${
                        isFolderActive
                          ? 'bg-[#F6ECEE] font-medium text-[#9D5661]'
                          : 'text-[#1E1D20] hover:bg-[#FAF8F7]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Folder
                          className={`h-4 w-4 shrink-0 ${
                            isFolderActive ? 'text-[#B76E79]' : 'text-[#8A9099]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {formatDisplayFolderName(folder.name)}
                        </span>
                      </span>
                      <span className="ml-2 text-xs text-[#68666D] tabular-nums shrink-0">
                        {folder.totalPhotoCount.toLocaleString()}
                      </span>
                    </button>
                  </div>

                  {/* Nested Subfolders */}
                  {hasChildren && isExpanded && (
                    <div className="ml-6 mt-1 space-y-0.5 border-l border-[#ECEEF2] pl-2.5">
                      {folder.subfolders.map((sub) => {
                        const isSubActive = activeFolderId === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            aria-pressed={isSubActive}
                            onClick={() => onSelectFolder(sub.id)}
                            className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors duration-150 ${
                              isSubActive
                                ? 'bg-[#F6ECEE] font-medium text-[#9D5661]'
                                : 'text-[#68666D] hover:bg-[#FAF8F7] hover:text-[#1E1D20]'
                            }`}
                          >
                            <span className="truncate">{sub.name}</span>
                            <span className="ml-2 text-xs tabular-nums shrink-0">
                              {sub.totalPhotoCount.toLocaleString()}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
};
