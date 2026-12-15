import { Platform } from 'react-native';
import type { PickedImage } from '../types';

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * Бэкенд принимает только image/jpeg, image/png, image/webp
 * (app/services/storage.py -> ALLOWED_IMAGE_TYPES).
 */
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

/**
 * Добавляет файл в FormData. На web нужен настоящий Blob, на native — RN-объект
 * { uri, name, type }, который axios/RN сами превращают в multipart.
 */
export async function appendImageField(
  form: FormData,
  field: string,
  image: PickedImage,
): Promise<void> {
  const mimeType = image.mimeType ?? inferMimeType(image.uri);
  const fileName = image.fileName ?? inferFileName(image.uri, mimeType);

  if (Platform.OS === 'web') {
    const response = await fetch(image.uri);
    const blob = await response.blob();
    const upload = blob.type ? blob : new Blob([blob], { type: mimeType });
    form.append(field, upload, fileName);
    return;
  }

  form.append(field, { uri: image.uri, name: fileName, type: mimeType } as any);
}
