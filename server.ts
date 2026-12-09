import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { AlbumTreeResponse, DriveFolderNode, DrivePhoto } from './src/types/album.ts';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  buildDriveImageUrls,
  countAllFolders,
  extractDriveFolderId,
  flattenFolderPhotos,
  parseEmbeddedFolderHtml,
  sanitizeDownloadFilename,
} from './src/utils/driveParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 10 * 60 * 1000;
const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,100}$/;

interface CacheEntry {
  data: AlbumTreeResponse;
  expiresAt: number;
}

const folderCache = new Map<string, CacheEntry>();

async function fetchEmbeddedFolderHtml(folderId: string): Promise<string> {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
    redirect: 'follow',
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error('AUTH_REQUIRED');
  }
  if (!response.ok) {
    throw new Error(`Google Drive returned status ${response.status}`);
  }

  const finalUrl = response.url || '';
  if (finalUrl.includes('accounts.google.com')) {
    throw new Error('AUTH_REQUIRED');
  }

  const html = await response.text();
  if (
    html.includes('accounts.google.com/ServiceLogin') &&
    !html.includes('flip-entry')
  ) {
    throw new Error('AUTH_REQUIRED');
  }

  return html;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, Math.max(1, items.length)) },
    () => runWorker()
  );
  await Promise.all(workers);
  return results;
}

async function buildPublicDriveTree(rootFolderId: string): Promise<AlbumTreeResponse> {
  let orderCounter = 0;
  let visitedFolders = 0;
  const maxFolders = 40;
  const maxDepth = 4;

  async function crawlFolder(
    folderId: string,
    parentPath: string[],
    overrideName?: string,
    overrideModified?: string,
    depth = 0
  ): Promise<DriveFolderNode> {
    visitedFolders += 1;
    const html = await fetchEmbeddedFolderHtml(folderId);
    const parsed = parseEmbeddedFolderHtml(html);

    const folderName = overrideName || parsed.folderTitle || 'Wedding Album';
    const currentPath = [...parentPath, folderName];

    const photos: DrivePhoto[] = parsed.files.map((file) => {
      const urls = buildDriveImageUrls(file.id);
      const photo: DrivePhoto = {
        id: file.id,
        name: file.name,
        folderId,
        folderName,
        folderPath: currentPath,
        modifiedLabel: file.modifiedLabel || overrideModified || '',
        thumbUrl: urls.thumbUrl,
        previewUrl: urls.previewUrl,
        downloadUrl: urls.downloadUrl,
        orderIndex: orderCounter,
      };
      orderCounter += 1;
      return photo;
    });

    let subfolders: DriveFolderNode[] = [];
    if (depth < maxDepth && visitedFolders < maxFolders && parsed.folders.length > 0) {
      const allowedFolders = parsed.folders.slice(0, maxFolders - visitedFolders);
      subfolders = await mapWithConcurrency(allowedFolders, 4, async (sub) =>
        crawlFolder(sub.id, currentPath, sub.name, sub.modifiedLabel, depth + 1)
      );
    }

    const totalPhotoCount =
      photos.length + subfolders.reduce((acc, sub) => acc + sub.totalPhotoCount, 0);

    return {
      id: folderId,
      name: folderName,
      path: currentPath,
      modifiedLabel: overrideModified || '',
      photos,
      subfolders,
      totalPhotoCount,
    };
  }

  const root = await crawlFolder(rootFolderId, []);
  const allPhotos = flattenFolderPhotos(root);

  return {
    root,
    sourceUrl: `https://drive.google.com/drive/folders/${rootFolderId}?usp=sharing`,
    totalPhotos: allPhotos.length,
    totalFolders: countAllFolders(root),
    sourceMode: 'public-drive',
    fetchedAt: new Date().toISOString(),
  };
}

async function createAppServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/drive/public/tree', async (req, res) => {
    try {
      const rawFolder =
        typeof req.query.folder === 'string' && req.query.folder.trim()
          ? req.query.folder.trim()
          : DEFAULT_DRIVE_FOLDER_ID;
      const folderId = extractDriveFolderId(rawFolder);

      if (!folderId || !DRIVE_ID_RE.test(folderId)) {
        res.status(400).json({
          error: 'Please enter a valid Google Drive folder link or folder ID.',
        });
        return;
      }

      const forceRefresh = req.query.refresh === '1';
      const cached = folderCache.get(folderId);
      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        res.json(cached.data);
        return;
      }

      const tree = await buildPublicDriveTree(folderId);
      folderCache.set(folderId, {
        data: tree,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      res.json(tree);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load Google Drive folder.';
      if (message === 'AUTH_REQUIRED') {
        res.status(403).json({
          requiresAuth: true,
          error:
            'This Google Drive folder is private. Sign in with Google to open and download its photos.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to fetch the Google Drive folder right now. Please try again.',
      });
    }
  });

  app.get('/api/drive/download/:fileId', async (req, res) => {
    const fileId = req.params.fileId;
    if (!DRIVE_ID_RE.test(fileId)) {
      res.status(400).json({ error: 'Invalid Google Drive file ID.' });
      return;
    }

    const rawName =
      typeof req.query.name === 'string' ? req.query.name : `wedding-${fileId}.jpg`;
    const filename = sanitizeDownloadFilename(rawName);

    try {
      // Try original full-resolution Drive content first
      const primaryUrl = `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=s0`;
      let upstream = await fetch(primaryUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
        redirect: 'follow',
      });

      if (!upstream.ok) {
        const fallbackUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
        upstream = await fetch(fallbackUrl, { redirect: 'follow' });
      }

      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Could not download file from Google Drive.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const arrayBuffer = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename.replace(/"/g, '')}"`
      );
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Failed to download photo from Google Drive.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wedding album server listening on http://localhost:${PORT}`);
  });
}

createAppServer();
