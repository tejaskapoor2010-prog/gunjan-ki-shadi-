export type SortOrder = 'original' | 'name-asc' | 'name-desc';

export type GridDensity = 'comfortable' | 'compact';

export interface DrivePhoto {
  id: string;
  name: string;
  folderId: string;
  folderName: string;
  folderPath: string[];
  modifiedLabel: string;
  thumbUrl: string;
  previewUrl: string;
  downloadUrl: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  orderIndex: number;
}

export interface DriveFolderNode {
  id: string;
  name: string;
  path: string[];
  modifiedLabel: string;
  photos: DrivePhoto[];
  subfolders: DriveFolderNode[];
  totalPhotoCount: number;
}

export interface AlbumTreeResponse {
  root: DriveFolderNode;
  sourceUrl: string;
  totalPhotos: number;
  totalFolders: number;
  sourceMode: 'public-drive' | 'google-oauth';
  fetchedAt: string;
}

export interface PhotoSection {
  id: string;
  title: string;
  subtitle: string;
  folderId: string;
  photos: DrivePhoto[];
}
