import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AlbumTreeResponse, DriveFolderNode, DrivePhoto } from '../types/album';
import { countAllFolders, flattenFolderPhotos, isImageFilename } from './driveParser';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// Strictly in-memory token cache (never stored in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthClear?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onAuthClear?.();
    }
  });
};

export const signInWithGoogleDrive = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google Drive access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const signOutGoogleDrive = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

interface GoogleDriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  thumbnailLink?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

async function fetchFolderMetadata(
  folderId: string,
  accessToken: string
): Promise<{ id: string; name: string }> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    folderId
  )}?fields=id,name,mimeType&supportsAllDrives=true`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Drive API returned ${res.status}`);
  }
  const data = (await res.json()) as { id: string; name: string };
  return { id: data.id, name: data.name || 'Wedding Album' };
}

async function listDriveFolderChildren(
  folderId: string,
  accessToken: string
): Promise<GoogleDriveApiFile[]> {
  const items: GoogleDriveApiFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields:
        'nextPageToken,files(id,name,mimeType,modifiedTime,size,thumbnailLink,imageMediaMetadata(width,height))',
      pageSize: '1000',
      orderBy: 'folder,name_natural',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!res.ok) {
      throw new Error(`Drive API returned ${res.status}`);
    }
    const data = (await res.json()) as {
      nextPageToken?: string;
      files?: GoogleDriveApiFile[];
    };
    if (data.files) {
      items.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return items;
}

function formatDriveDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export async function fetchAuthenticatedDriveTree(
  rootFolderId: string,
  accessToken: string
): Promise<AlbumTreeResponse> {
  const rootMeta = await fetchFolderMetadata(rootFolderId, accessToken);
  let orderIndex = 0;

  async function walk(
    folderId: string,
    folderName: string,
    parentPath: string[],
    modifiedLabel: string,
    depth = 0
  ): Promise<DriveFolderNode> {
    const currentPath = [...parentPath, folderName];
    const children = await listDriveFolderChildren(folderId, accessToken);

    const folderEntries = children.filter(
      (f) => f.mimeType === 'application/vnd.google-apps.folder'
    );
    const imageEntries = children.filter(
      (f) => f.mimeType.startsWith('image/') || isImageFilename(f.name)
    );

    const photos: DrivePhoto[] = imageEntries.map((file) => {
      const thumb = file.thumbnailLink
        ? file.thumbnailLink.replace(/=s\d+$/, '=w600')
        : `https://lh3.googleusercontent.com/d/${encodeURIComponent(file.id)}=w600`;
      const preview = file.thumbnailLink
        ? file.thumbnailLink.replace(/=s\d+$/, '=s1600')
        : `https://lh3.googleusercontent.com/d/${encodeURIComponent(file.id)}=s1600`;

      const photo: DrivePhoto = {
        id: file.id,
        name: file.name,
        folderId,
        folderName,
        folderPath: currentPath,
        modifiedLabel: formatDriveDate(file.modifiedTime) || modifiedLabel,
        thumbUrl: thumb,
        previewUrl: preview,
        downloadUrl: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          file.id
        )}?alt=media`,
        sizeBytes: file.size ? Number(file.size) : undefined,
        width: file.imageMediaMetadata?.width,
        height: file.imageMediaMetadata?.height,
        orderIndex,
      };
      orderIndex += 1;
      return photo;
    });

    const subfolders: DriveFolderNode[] =
      depth < 4
        ? await Promise.all(
            folderEntries.map((sub) =>
              walk(
                sub.id,
                sub.name,
                currentPath,
                formatDriveDate(sub.modifiedTime),
                depth + 1
              )
            )
          )
        : [];

    const totalPhotoCount =
      photos.length + subfolders.reduce((sum, s) => sum + s.totalPhotoCount, 0);

    return {
      id: folderId,
      name: folderName,
      path: currentPath,
      modifiedLabel,
      photos,
      subfolders,
      totalPhotoCount,
    };
  }

  const root = await walk(rootMeta.id, rootMeta.name, [], '', 0);
  const allPhotos = flattenFolderPhotos(root);

  return {
    root,
    sourceUrl: `https://drive.google.com/drive/folders/${rootFolderId}?usp=sharing`,
    totalPhotos: allPhotos.length,
    totalFolders: countAllFolders(root),
    sourceMode: 'google-oauth',
    fetchedAt: new Date().toISOString(),
  };
}

export async function triggerPhotoDownload(
  photo: DrivePhoto,
  accessToken: string | null
): Promise<void> {
  if (accessToken && photo.downloadUrl.includes('googleapis.com/drive/v3')) {
    const res = await fetch(photo.downloadUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new Error('Authenticated download failed');
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = photo.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 3000);
    return;
  }

  const proxyUrl = `/api/drive/download/${encodeURIComponent(
    photo.id
  )}?name=${encodeURIComponent(photo.name)}`;
  const link = document.createElement('a');
  link.href = proxyUrl;
  link.download = photo.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
