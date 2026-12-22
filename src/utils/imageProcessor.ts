import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

export interface ProcessedPhoto {
  base64: string;
  mimeType: string;
  persistedUri: string;
}

const MAX_PHOTO_WIDTH = 1280;
const SCANS_DIR_NAME = 'snapsolve_scans';

function stripDataUrlPrefix(value: string): string {
  const commaIdx = value.indexOf(',');
  if (value.startsWith('data:') && commaIdx !== -1) {
    return value.slice(commaIdx + 1);
  }
  return value;
}

/**
 * Resizes/compresses a captured or picked photo to JPEG (<=1280px wide),
 * returns clean base64 for Vision AI APIs, and optionally copies the thumbnail
 * into the persistent app documents directory so history survives cache clears.
 */
export async function preparePhotoForSolving(
  uri: string,
  saveThumbnail: boolean
): Promise<ProcessedPhoto> {
  const context = ImageManipulator.manipulate(uri, {
    maxWidth: MAX_PHOTO_WIDTH,
  });
  const imageRef = await context.renderAsync();
  const saved = await imageRef.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
    base64: true,
  });

  let base64 = saved.base64 ? stripDataUrlPrefix(saved.base64) : '';
  if (!base64 && Platform.OS !== 'web') {
    const tempFile = new File(saved.uri);
    base64 = await tempFile.base64();
  }

  let persistedUri = saved.uri;
  if (saveThumbnail && Platform.OS !== 'web') {
    try {
      const scansDir = new Directory(Paths.document, SCANS_DIR_NAME);
      if (!scansDir.exists) {
        scansDir.create({ idempotent: true, intermediates: true });
      }
      const srcFile = new File(saved.uri);
      const destFile = new File(
        scansDir,
        `scan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}.jpg`
      );
      await srcFile.copy(destFile, { overwrite: true });
      persistedUri = destFile.uri;
    } catch {
      // Keep the manipulated cache URI if copying fails
      persistedUri = saved.uri;
    }
  }

  return {
    base64,
    mimeType: 'image/jpeg',
    persistedUri,
  };
}
