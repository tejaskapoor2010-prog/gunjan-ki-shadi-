import type {
  DriveFolderNode,
  DrivePhoto,
  PhotoSection,
  SortOrder,
} from '../types/album';

export const DEFAULT_DRIVE_FOLDER_ID = '1IBxcIuOvBT6JP3GI3ZmKhX9i6rs7DAtO';
export const DEFAULT_DRIVE_URL =
  'https://drive.google.com/drive/folders/1IBxcIuOvBT6JP3GI3ZmKhX9i6rs7DAtO?usp=sharing';

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|tiff?)$/i;

export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Match /folders/<id>
  const foldersMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (foldersMatch?.[1]) {
    return foldersMatch[1];
  }

  // Match ?id=<id> or &id=<id>
  const queryIdMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (queryIdMatch?.[1]) {
    return queryIdMatch[1];
  }

  // Match raw Google Drive folder ID
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function isImageFilename(name: string): boolean {
  return IMAGE_EXTENSION_RE.test(name.trim());
}

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

export function sanitizeDownloadFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'wedding-photo.jpg';
}

export function buildDriveImageUrls(fileId: string): {
  thumbUrl: string;
  previewUrl: string;
  downloadUrl: string;
} {
  const safeId = encodeURIComponent(fileId);
  return {
    thumbUrl: `https://lh3.googleusercontent.com/d/${safeId}=w600`,
    previewUrl: `https://lh3.googleusercontent.com/d/${safeId}=s1600`,
    downloadUrl: `/api/drive/download/${safeId}`,
  };
}

export interface ParsedFolderEntry {
  id: string;
  name: string;
  modifiedLabel: string;
  rawThumbUrl?: string;
}

export interface ParsedEmbeddedFolder {
  folderTitle: string;
  folders: ParsedFolderEntry[];
  files: ParsedFolderEntry[];
}

export function parseEmbeddedFolderHtml(html: string): ParsedEmbeddedFolder {
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : '';
  const folderTitle = rawTitle.replace(/\s*-\s*Google Drive\s*$/i, '').trim() || 'Wedding Album';

  const folders: ParsedFolderEntry[] = [];
  const files: ParsedFolderEntry[] = [];
  const seenIds = new Set<string>();

  // Split around each flip-entry block
  const parts = html.split('<div class="flip-entry"');
  for (let i = 1; i < parts.length; i += 1) {
    const chunk = parts[i];

    const folderHrefMatch = chunk.match(
      /href="https:\/\/drive\.google\.com\/drive\/folders\/([a-zA-Z0-9_-]+)/
    );
    const fileHrefMatch = chunk.match(
      /href="https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/
    );
    const titleDivMatch = chunk.match(
      /<div class="flip-entry-title">([\s\S]*?)<\/div>/
    );
    const modifiedMatch = chunk.match(
      /<div class="flip-entry-last-modified">\s*(?:<div>)?([\s\S]*?)(?:<\/div>)?\s*<\/div>/
    );
    const thumbMatch = chunk.match(
      /<div class="flip-entry-thumb"><img[^>]*src="([^"]+)"/
    );

    const name = titleDivMatch ? decodeHtmlEntities(titleDivMatch[1]).trim() : '';
    const modifiedLabel = modifiedMatch
      ? decodeHtmlEntities(modifiedMatch[1].replace(/<[^>]+>/g, '')).trim()
      : '';

    if (folderHrefMatch?.[1]) {
      const id = folderHrefMatch[1];
      if (!seenIds.has(id) && name) {
        seenIds.add(id);
        folders.push({ id, name, modifiedLabel });
      }
      continue;
    }

    if (fileHrefMatch?.[1]) {
      const id = fileHrefMatch[1];
      if (!seenIds.has(id) && name && isImageFilename(name)) {
        seenIds.add(id);
        files.push({
          id,
          name,
          modifiedLabel,
          rawThumbUrl: thumbMatch?.[1] ? decodeHtmlEntities(thumbMatch[1]) : undefined,
        });
      }
    }
  }

  return { folderTitle, folders, files };
}

export function flattenFolderPhotos(node: DriveFolderNode): DrivePhoto[] {
  const result: DrivePhoto[] = [...node.photos];
  for (const sub of node.subfolders) {
    result.push(...flattenFolderPhotos(sub));
  }
  return result;
}

export function findFolderNodeById(
  node: DriveFolderNode,
  folderId: string
): DriveFolderNode | null {
  if (node.id === folderId) return node;
  for (const sub of node.subfolders) {
    const found = findFolderNodeById(sub, folderId);
    if (found) return found;
  }
  return null;
}

export function countAllFolders(node: DriveFolderNode): number {
  let count = node.subfolders.length;
  for (const sub of node.subfolders) {
    count += countAllFolders(sub);
  }
  return count;
}

export function filterAndSortPhotos(
  photos: DrivePhoto[],
  searchQuery: string,
  sortOrder: SortOrder
): DrivePhoto[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? photos.filter(
        (photo) =>
          photo.name.toLowerCase().includes(q) ||
          photo.folderPath.some((segment) => segment.toLowerCase().includes(q))
      )
    : [...photos];

  if (sortOrder === 'name-asc') {
    filtered.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  } else if (sortOrder === 'name-desc') {
    filtered.sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));
  } else {
    filtered.sort((a, b) => a.orderIndex - b.orderIndex);
  }

  return filtered;
}

export function groupPhotosBySection(
  photos: DrivePhoto[],
  rootNode: DriveFolderNode,
  activeFolderId: string
): PhotoSection[] {
  if (photos.length === 0) return [];

  const sectionMap = new Map<string, PhotoSection>();

  for (const photo of photos) {
    const key = photo.folderId;
    const existing = sectionMap.get(key);
    if (existing) {
      existing.photos.push(photo);
    } else {
      const isRoot = activeFolderId === rootNode.id;
      const displayPath = photo.folderPath.slice(1);
      const title =
        displayPath.length > 0
          ? displayPath.join(' · ')
          : photo.folderName || rootNode.name;
      const subtitle = isRoot
        ? photo.modifiedLabel || 'Collection'
        : photo.modifiedLabel || photo.folderName;

      sectionMap.set(key, {
        id: key,
        title,
        subtitle,
        folderId: photo.folderId,
        photos: [photo],
      });
    }
  }

  return Array.from(sectionMap.values());
}

export function formatDisplayFolderName(rawName: string): string {
  // Clean spacing around dashes/dates slightly for display while preserving original clarity
  return rawName.replace(/\s+/g, ' ').trim();
}
