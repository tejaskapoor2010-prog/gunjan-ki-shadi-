import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_URL,
  buildDriveImageUrls,
  countAllFolders,
  extractDriveFolderId,
  filterAndSortPhotos,
  findFolderNodeById,
  flattenFolderPhotos,
  groupPhotosBySection,
  isImageFilename,
  parseEmbeddedFolderHtml,
  sanitizeDownloadFilename,
} from './driveParser';
import type { DriveFolderNode, DrivePhoto } from '../types/album';

test('extractDriveFolderId parses standard sharing URLs and raw IDs', () => {
  assert.equal(extractDriveFolderId(DEFAULT_DRIVE_URL), DEFAULT_DRIVE_FOLDER_ID);
  assert.equal(
    extractDriveFolderId(
      'https://drive.google.com/drive/u/1/folders/1aOPj8ZlKGRd0FFMqc-9vLpHgld0XFWjP'
    ),
    '1aOPj8ZlKGRd0FFMqc-9vLpHgld0XFWjP'
  );
  assert.equal(
    extractDriveFolderId(
      'https://drive.google.com/open?id=1Pd-XvAdI2Gkr1eDHuKDJM9jMa7MAA6dD'
    ),
    '1Pd-XvAdI2Gkr1eDHuKDJM9jMa7MAA6dD'
  );
  assert.equal(
    extractDriveFolderId('1qPle5tf-rEIEVAgadveTNNjCDZn3ZxLM'),
    '1qPle5tf-rEIEVAgadveTNNjCDZn3ZxLM'
  );
  assert.equal(extractDriveFolderId('not a folder'), null);
});

test('isImageFilename accepts image formats and ignores videos or docs', () => {
  assert.equal(isImageFilename('255A4535.JPG'), true);
  assert.equal(isImageFilename('portrait.jpeg'), true);
  assert.equal(isImageFilename('detail.webp'), true);
  assert.equal(isImageFilename('shot.heic'), true);
  assert.equal(isImageFilename('ceremony.mp4'), false);
  assert.equal(isImageFilename('guest-list.pdf'), false);
});

test('parseEmbeddedFolderHtml extracts folders and image files accurately', () => {
  const sampleHtml = `
    <html>
      <head><title>Wedding Highlights &amp; Memories - Google Drive</title></head>
      <body>
        <div class="flip-entry" id="entry-folder1">
          <div class="flip-entry-info">
            <a href="https://drive.google.com/drive/folders/1aOPj8ZlKGRd0FFMqc-9vLpHgld0XFWjP" target="_blank">
              <div class="flip-entry-title">Haldi -5.12.2026</div>
            </a>
          </div>
          <div class="flip-entry-last-modified"><div>Dec 7</div></div>
        </div>
        <div class="flip-entry" id="entry-file1">
          <div class="flip-entry-info">
            <a href="https://drive.google.com/file/d/1SEj8jSRXGyZeeWHEzgOVATab5sbUoZ6a/view?usp=drive_web" target="_blank">
              <div class="flip-entry-thumb"><img src="https://lh3.googleusercontent.com/drive-storage/thumb1=s190" alt="JPEG"/></div>
              <div class="flip-entry-title">255A4535.JPG</div>
            </a>
          </div>
          <div class="flip-entry-last-modified"><div>Dec 8</div></div>
        </div>
        <div class="flip-entry" id="entry-video1">
          <div class="flip-entry-info">
            <a href="https://drive.google.com/file/d/1video123456789012345/view?usp=drive_web" target="_blank">
              <div class="flip-entry-title">teaser.mp4</div>
            </a>
          </div>
          <div class="flip-entry-last-modified"><div>Dec 8</div></div>
        </div>
      </body>
    </html>
  `;

  const parsed = parseEmbeddedFolderHtml(sampleHtml);
  assert.equal(parsed.folderTitle, 'Wedding Highlights & Memories');
  assert.equal(parsed.folders.length, 1);
  assert.equal(parsed.folders[0].id, '1aOPj8ZlKGRd0FFMqc-9vLpHgld0XFWjP');
  assert.equal(parsed.folders[0].name, 'Haldi -5.12.2026');
  assert.equal(parsed.files.length, 1);
  assert.equal(parsed.files[0].id, '1SEj8jSRXGyZeeWHEzgOVATab5sbUoZ6a');
  assert.equal(parsed.files[0].name, '255A4535.JPG');
  assert.equal(parsed.files[0].modifiedLabel, 'Dec 8');
});

function makePhoto(
  id: string,
  name: string,
  folderId: string,
  folderPath: string[],
  orderIndex: number
): DrivePhoto {
  const urls = buildDriveImageUrls(id);
  return {
    id,
    name,
    folderId,
    folderName: folderPath[folderPath.length - 1] ?? 'Root',
    folderPath,
    modifiedLabel: 'Dec 8',
    thumbUrl: urls.thumbUrl,
    previewUrl: urls.previewUrl,
    downloadUrl: urls.downloadUrl,
    orderIndex,
  };
}

test('folder tree flattening, lookup, filtering, sorting, and grouping work deterministically', () => {
  const cam1Photo1 = makePhoto('p1', 'IMG_002.JPG', 'cam1', ['Root', 'Wedding', 'Cam-1'], 0);
  const cam1Photo2 = makePhoto('p2', 'IMG_010.JPG', 'cam1', ['Root', 'Wedding', 'Cam-1'], 1);
  const haldiPhoto = makePhoto('p3', 'HALDI_001.JPG', 'haldi', ['Root', 'Haldi'], 2);

  const root: DriveFolderNode = {
    id: 'root',
    name: 'Root',
    path: ['Root'],
    modifiedLabel: '',
    photos: [],
    totalPhotoCount: 3,
    subfolders: [
      {
        id: 'wedding',
        name: 'Wedding',
        path: ['Root', 'Wedding'],
        modifiedLabel: 'Dec 7',
        photos: [],
        totalPhotoCount: 2,
        subfolders: [
          {
            id: 'cam1',
            name: 'Cam-1',
            path: ['Root', 'Wedding', 'Cam-1'],
            modifiedLabel: 'Dec 8',
            photos: [cam1Photo1, cam1Photo2],
            subfolders: [],
            totalPhotoCount: 2,
          },
        ],
      },
      {
        id: 'haldi',
        name: 'Haldi',
        path: ['Root', 'Haldi'],
        modifiedLabel: 'Dec 8',
        photos: [haldiPhoto],
        subfolders: [],
        totalPhotoCount: 1,
      },
    ],
  };

  assert.equal(countAllFolders(root), 3);
  assert.equal(findFolderNodeById(root, 'cam1')?.name, 'Cam-1');
  assert.equal(flattenFolderPhotos(root).length, 3);

  const filtered = filterAndSortPhotos(flattenFolderPhotos(root), 'cam-1', 'name-desc');
  assert.deepEqual(
    filtered.map((p) => p.name),
    ['IMG_010.JPG', 'IMG_002.JPG']
  );

  const sections = groupPhotosBySection(flattenFolderPhotos(root), root, 'root');
  assert.equal(sections.length, 2);
  assert.equal(sections[0].title, 'Wedding · Cam-1');
  assert.equal(sections[1].title, 'Haldi');
});

test('sanitizeDownloadFilename strips unsafe path characters', () => {
  assert.equal(sanitizeDownloadFilename('Bride/Groom:01?.jpg'), 'Bride_Groom_01_.jpg');
});
