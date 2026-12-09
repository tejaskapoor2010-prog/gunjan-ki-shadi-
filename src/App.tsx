import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { RefreshCw } from 'lucide-react';
import { DriveSourceModal } from './components/DriveSourceModal';
import { FolderSidebar } from './components/FolderSidebar';
import { HeroSection } from './components/HeroSection';
import { LightboxModal } from './components/LightboxModal';
import { PhotoGrid } from './components/PhotoGrid';
import { TopNav } from './components/TopNav';
import type { AlbumTreeResponse, DrivePhoto } from './types/album';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_URL,
  extractDriveFolderId,
  findFolderNodeById,
  flattenFolderPhotos,
} from './utils/driveParser';
import {
  fetchAuthenticatedDriveTree,
  getAccessToken,
  initGoogleAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  triggerPhotoDownload,
} from './utils/googleAuth';

export default function App() {
  const [albumData, setAlbumData] = useState<AlbumTreeResponse | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string>(
    DEFAULT_DRIVE_FOLDER_ID
  );
  const [currentFolderUrl, setCurrentFolderUrl] =
    useState<string>(DEFAULT_DRIVE_URL);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState<boolean>(false);

  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState<boolean>(false);

  const [lightboxPhoto, setLightboxPhoto] = useState<DrivePhoto | null>(null);
  const [lightboxList, setLightboxList] = useState<DrivePhoto[]>([]);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const loadFolder = useCallback(
    async (urlOrId: string, tokenOverride?: string | null, forceRefresh = false) => {
      const folderId = extractDriveFolderId(urlOrId) || DEFAULT_DRIVE_FOLDER_ID;
      setIsLoading(true);
      setErrorMessage(null);
      setRequiresAuth(false);

      try {
        const token =
          tokenOverride !== undefined ? tokenOverride : getAccessToken();

        if (token) {
          const authTree = await fetchAuthenticatedDriveTree(folderId, token);
          setAlbumData(authTree);
          setActiveFolderId(authTree.root.id);
          setCurrentFolderUrl(authTree.sourceUrl);
          return;
        }

        const params = new URLSearchParams({ folder: folderId });
        if (forceRefresh) {
          params.set('refresh', '1');
        }
        const res = await fetch(`/api/drive/public/tree?${params.toString()}`);
        const payload = await res.json();

        if (!res.ok) {
          if (payload?.requiresAuth) {
            setRequiresAuth(true);
          }
          throw new Error(
            payload?.error || 'Could not load photographs from this Google Drive link.'
          );
        }

        const data = payload as AlbumTreeResponse;
        setAlbumData(data);
        setActiveFolderId(data.root.id);
        setCurrentFolderUrl(data.sourceUrl);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to load the wedding album right now.';
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    loadFolder(DEFAULT_DRIVE_URL);
  }, [loadFolder]);

  const handleGoogleSignIn = async () => {
    const result = await signInWithGoogleDrive();
    setUser(result.user);
    setAccessToken(result.accessToken);
    await loadFolder(currentFolderUrl, result.accessToken);
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleDrive();
    setUser(null);
    setAccessToken(null);
    await loadFolder(currentFolderUrl, null);
  };

  const handleDownloadPhoto = async (photo: DrivePhoto) => {
    setDownloadNotice(`Downloading ${photo.name}...`);
    try {
      await triggerPhotoDownload(photo, accessToken);
      setDownloadNotice(`Saved ${photo.name}`);
      setTimeout(() => setDownloadNotice(null), 2600);
    } catch {
      setDownloadNotice(`Could not download ${photo.name}`);
      setTimeout(() => setDownloadNotice(null), 3000);
    }
  };

  const handleDownloadMultiple = async (photos: DrivePhoto[]) => {
    setDownloadNotice(`Starting download for ${photos.length} photos...`);
    for (let i = 0; i < photos.length; i += 1) {
      await triggerPhotoDownload(photos[i], accessToken);
      if (i < photos.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }
    setDownloadNotice(`Downloaded ${photos.length} photos`);
    setTimeout(() => setDownloadNotice(null), 2800);
  };

  const activeFolderNode = useMemo(() => {
    if (!albumData) return null;
    return findFolderNodeById(albumData.root, activeFolderId) || albumData.root;
  }, [albumData, activeFolderId]);

  const activePhotos = useMemo(() => {
    if (!activeFolderNode) return [];
    return flattenFolderPhotos(activeFolderNode);
  }, [activeFolderNode]);

  return (
    <div className="min-h-screen bg-[#FAF8F7] text-[#1E1D20]">
      <TopNav
        isSignedIn={Boolean(user && accessToken)}
        userEmail={user?.email}
        onOpenDriveModal={() => setIsDriveModalOpen(true)}
      />

      <main>
        <HeroSection
          rootFolder={albumData?.root ?? null}
          totalPhotos={albumData?.totalPhotos ?? 0}
          totalFolders={albumData?.totalFolders ?? 0}
          isLoading={isLoading && !albumData}
          onSelectFolder={(folderId) => setActiveFolderId(folderId)}
          onOpenDriveModal={() => setIsDriveModalOpen(true)}
        />

        {/* Gallery Section */}
        <section
          id="gallery"
          aria-label="Wedding photography gallery"
          className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:py-14"
        >
          {isLoading && !albumData ? (
            <div className="flex flex-col gap-6 lg:flex-row">
              <div className="hidden lg:block lg:w-72 lg:shrink-0">
                <div className="h-96 animate-pulse rounded-xl border border-[#D8DBE2] bg-white" />
              </div>
              <div className="flex-1 space-y-6">
                <div className="h-24 animate-pulse rounded-xl border border-[#D8DBE2] bg-white" />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                  {Array.from({ length: 15 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="aspect-[4/3] animate-pulse rounded-lg bg-[#ECEEF2]"
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : errorMessage && !albumData ? (
            <div className="mx-auto max-w-xl rounded-xl border border-[#D8DBE2] bg-white p-8 text-center">
              <h2 className="font-display text-2xl font-medium text-[#1E1D20]">
                {requiresAuth
                  ? 'Sign In to Open Private Folder'
                  : 'Unable to Load Google Drive Album'}
              </h2>
              <p className="mt-2 text-sm text-[#68666D]">{errorMessage}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {requiresAuth && (
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="gsi-material-button"
                  >
                    <div className="gsi-material-button-content-wrapper">
                      <span className="gsi-material-button-contents">
                        Sign in with Google
                      </span>
                    </div>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => loadFolder(currentFolderUrl, accessToken, true)}
                  className="inline-flex items-center gap-2 rounded-md border border-[#D8DBE2] bg-white px-4 py-2.5 text-xs font-medium text-[#1E1D20] hover:border-[#B76E79]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Try Again</span>
                </button>
              </div>
            </div>
          ) : albumData && activeFolderNode ? (
            <div className="flex flex-col gap-7 lg:flex-row lg:items-start">
              <FolderSidebar
                rootFolder={albumData.root}
                activeFolderId={activeFolderNode.id}
                onSelectFolder={(folderId) => setActiveFolderId(folderId)}
              />

              <PhotoGrid
                rootFolder={albumData.root}
                activeFolder={activeFolderNode}
                allActivePhotos={activePhotos}
                onSelectFolder={(folderId) => setActiveFolderId(folderId)}
                onOpenLightbox={(photo, orderedList) => {
                  setLightboxPhoto(photo);
                  setLightboxList(orderedList);
                }}
                onDownloadPhoto={handleDownloadPhoto}
                onDownloadMultiple={handleDownloadMultiple}
              />
            </div>
          ) : null}
        </section>

        {/* Details & Archive Summary */}
        <section
          id="details"
          className="border-t border-[#D8DBE2] bg-white"
        >
          <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center">
            <div className="max-w-lg">
              <h2 className="font-display text-2xl font-medium text-[#1E1D20]">
                About This Keepsake Archive
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#68666D]">
                Every ceremony folder and camera subfolder is indexed directly from
                the shared Google Drive album so family and guests can browse
                effortlessly and save full-resolution photographs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-[#68666D]">
              <button
                type="button"
                onClick={() => loadFolder(currentFolderUrl, accessToken, true)}
                className="inline-flex items-center gap-1.5 font-medium text-[#1E1D20] underline decoration-[#D8DBE2] underline-offset-4 hover:text-[#9D5661] hover:decoration-[#B76E79]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Refresh Drive Folders</span>
              </button>
              <a
                href={currentFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#9D5661] underline decoration-[#E8C4C4] underline-offset-4 hover:text-[#1E1D20]"
              >
                Open in Google Drive
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D8DBE2] bg-[#FAF8F7]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-[#68666D] sm:px-8">
          <span className="font-display text-base text-[#1E1D20]">
            Gunjan Ki Shadi
          </span>
          <span>Rose Gold &amp; Silver Collection · Google Drive Gallery</span>
        </div>
      </footer>

      <LightboxModal
        photo={lightboxPhoto}
        photosList={lightboxList}
        onClose={() => setLightboxPhoto(null)}
        onNavigate={(nextPhoto) => setLightboxPhoto(nextPhoto)}
        onDownload={handleDownloadPhoto}
      />

      <DriveSourceModal
        isOpen={isDriveModalOpen}
        currentUrl={currentFolderUrl}
        isSignedIn={Boolean(user && accessToken)}
        userEmail={user?.email ?? null}
        isLoading={isLoading}
        onClose={() => setIsDriveModalOpen(false)}
        onLoadFolderUrl={(url) => loadFolder(url, accessToken, false)}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
      />

      {/* Subtle Download Status Notice */}
      {downloadNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-[#B76E79] bg-[#1E1D20] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {downloadNotice}
        </div>
      )}
    </div>
  );
}
