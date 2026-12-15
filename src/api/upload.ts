import { Platform } from 'react-native';
import type { PickedImage } from '../types';

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/** app/services/storage.py -> ALLOWED_IMAGE_TYPES */
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
/** app/services/storage.py -> MAX_AVATAR_SIZE */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function inferMimeType(uri: string): string {
  const extension = uri.split('?')[0].split('#')[0].split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[extension] ?? 'image/jpeg';
}

export function inferFileName(uri: string, mimeType: string): string {
  const fromUri = uri.split('?')[0].split('/').pop();
  if (fromUri && fromUri.includes('.')) return fromUri;

  const subtype = mimeType.split('/')[1] ?? 'jpg';
  return `image.${subtype === 'jpeg' ? 'jpg' : subtype}`;
}

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Не удалось прочитать изображение. Выберите JPEG, PNG или WebP.'));
    image.src = uri;
  });
}

async function convertToJpeg(blob: Blob, maxSide: number, quality: number): Promise<Blob> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await loadImage(objectUrl);
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Браузер не поддерживает обработку изображений');

    context.drawImage(image, 0, 0, width, height);
    const converted = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', quality);
    });
    if (!converted) throw new Error('Не удалось подготовить изображение');
    return converted;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Бэкенд принимает только jpeg/png/webp до 5 МБ. На web приводим любой файл
 * (включая HEIC/большие PNG) к JPEG нужного размера.
 */
async function prepareWebImage(blob: Blob, fallbackMime: string): Promise<{ blob: Blob; mimeType: string }> {
  const mimeType = blob.type || fallbackMime;

  if (ALLOWED_MIME_TYPES.has(mimeType) && blob.size <= MAX_UPLOAD_BYTES) {
    return {
      blob: blob.type ? blob : new Blob([blob], { type: mimeType }),
      mimeType,
    };
  }

  for (const maxSide of [2048, 1600, 1200]) {
    for (const quality of [0.85, 0.7, 0.55]) {
      const converted = await convertToJpeg(blob, maxSide, quality);
      if (converted.size <= MAX_UPLOAD_BYTES) {
        return { blob: converted, mimeType: 'image/jpeg' };
      }
    }
  }

  throw new Error('Изображение слишком большое (максимум 5 МБ)');
}

/**
 * Добавляет файл в FormData с именем поля, которое ждёт FastAPI.
 * На web нужен настоящий Blob, на native — RN-объект { uri, name, type }.
 */
export async function appendImageField(
  form: FormData,
  field: string,
  image: PickedImage,
): Promise<void> {
  const mimeType = image.mimeType ?? inferMimeType(image.uri);

  if (Platform.OS === 'web') {
    const response = await fetch(image.uri);
    const original = await response.blob();
    const prepared = await prepareWebImage(original, mimeType);
    const fileName = inferFileName(image.fileName ?? image.uri, prepared.mimeType);
    form.append(field, prepared.blob, fileName);
    return;
  }

  if (image.fileSize && image.fileSize > MAX_UPLOAD_BYTES) {
    throw new Error('Файл больше 5 МБ. Выберите изображение меньше.');
  }

  const fileName = image.fileName ?? inferFileName(image.uri, mimeType);
  form.append(field, { uri: image.uri, name: fileName, type: mimeType } as any);
}

