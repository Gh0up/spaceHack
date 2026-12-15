/** Подготовка изображения к загрузке: бэкенд принимает только JPEG/PNG/WebP до 5 МБ. */

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = [2048, 1600, 1200];
const QUALITY = [0.85, 0.7, 0.55];

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Не удалось прочитать изображение. Выберите JPEG, PNG или WebP.'));
    };
    image.src = objectUrl;
  });
}

function toJpeg(image: HTMLImageElement, maxSide: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('Браузер не поддерживает обработку изображений'));

  context.drawImage(image, 0, 0, width, height);
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
}

/**
 * HEIC и большие PNG приводим к JPEG нужного размера, остальные разрешённые
 * форматы до 5 МБ отправляем как есть — ровно то, что ждёт app/services/storage.py.
 */
export async function prepareImageForUpload(blob: Blob): Promise<Blob> {
  if (ALLOWED_TYPES.has(blob.type) && blob.size <= MAX_BYTES) return blob;

  const image = await loadImage(blob);
  for (const maxSide of MAX_SIDE) {
    for (const quality of QUALITY) {
      const converted = await toJpeg(image, maxSide, quality);
      if (converted && converted.size <= MAX_BYTES) return converted;
    }
  }

  throw new Error('Изображение слишком большое (максимум 5 МБ)');
}

/** Расширение файла по MIME для multipart-имени. */
export function extensionFor(blob: Blob): string {
  if (blob.type === 'image/png') return 'png';
  if (blob.type === 'image/webp') return 'webp';
  return 'jpg';
}
