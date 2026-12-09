import React, { useState } from 'react';
import { FolderSync, LogOut, X } from 'lucide-react';
import { DEFAULT_DRIVE_URL, extractDriveFolderId } from '../utils/driveParser';

interface DriveSourceModalProps {
  isOpen: boolean;
  currentUrl: string;
  isSignedIn: boolean;
  userEmail: string | null;
  isLoading: boolean;
  onClose: () => void;
  onLoadFolderUrl: (urlOrId: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
}

export const DriveSourceModal: React.FC<DriveSourceModalProps> = ({
  isOpen,
  currentUrl,
  isSignedIn,
  userEmail,
  isLoading,
  onClose,
  onLoadFolderUrl,
  onGoogleSignIn,
  onGoogleSignOut,
}) => {
  const [folderInput, setFolderInput] = useState(currentUrl || DEFAULT_DRIVE_URL);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = extractDriveFolderId(folderInput);
    if (!parsed) {
      setValidationError(
        'Please paste a valid Google Drive folder link (e.g. https://drive.google.com/drive/folders/...).'
      );
      return;
    }
    setValidationError(null);
    await onLoadFolderUrl(folderInput);
    onClose();
  };

  const handleSignInClick = async () => {
    setAuthBusy(true);
    setValidationError(null);
    try {
      await onGoogleSignIn();
    } catch {
      setValidationError('Google sign-in was cancelled or could not be completed.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#D8DBE2] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEEF2] pb-4">
          <div>
            <h2
              id="drive-modal-title"
              className="font-display text-2xl font-medium text-[#1E1D20]"
            >
              Google Drive Album Source
            </h2>
            <p className="mt-1 text-xs text-[#68666D]">
              Load photos from any shared Google Drive folder or connect your Google
              account for private folders.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Drive settings"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#68666D] hover:bg-[#FAF8F7] hover:text-[#1E1D20]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="drive-folder-url-input"
              className="block text-xs font-medium text-[#1E1D20]"
            >
              Google Drive Folder Link
            </label>
            <input
              id="drive-folder-url-input"
              type="text"
              value={folderInput}
              onChange={(e) => setFolderInput(e.target.value)}
              placeholder={DEFAULT_DRIVE_URL}
              className="mt-1.5 w-full rounded-md border border-[#D8DBE2] bg-[#FAF8F7] px-3 py-2.5 text-sm text-[#1E1D20] focus:border-[#B76E79] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#B76E79]"
            />
          </div>

          {validationError && (
            <p role="alert" className="text-xs font-medium text-[#9D5661]">
              {validationError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setFolderInput(DEFAULT_DRIVE_URL);
                setValidationError(null);
              }}
              className="text-xs font-medium text-[#68666D] underline underline-offset-4 hover:text-[#1E1D20]"
            >
              Use Default Wedding Link
            </button>

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-md bg-[#B76E79] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9D5661] disabled:opacity-60"
            >
              <FolderSync className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isLoading ? 'Loading Folder...' : 'Load Folder'}</span>
            </button>
          </div>
        </form>

        {/* Google Sign-In Section (Official GSI Material Button) */}
        <div className="mt-6 border-t border-[#ECEEF2] pt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[#1E1D20]">
                Google Account Access
              </p>
              <p className="mt-0.5 text-xs text-[#68666D]">
                {isSignedIn && userEmail
                  ? `Signed in as ${userEmail}`
                  : 'Optional for public links; required for private Drive folders.'}
              </p>
            </div>

            {isSignedIn ? (
              <button
                type="button"
                onClick={onGoogleSignOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D8DBE2] bg-white px-3.5 py-2 text-xs font-medium text-[#1E1D20] hover:border-[#B76E79]"
              >
                <LogOut className="h-3.5 w-3.5 text-[#68666D]" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignInClick}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {authBusy ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
