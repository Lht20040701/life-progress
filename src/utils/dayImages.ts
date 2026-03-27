const DB_NAME = 'life-progress-media';
const STORE_NAME = 'day-images';
const MAX_IMAGE_EDGE = 960;
const MAX_ORIGINAL_SIZE = 1_500_000;

interface StoredDayImage {
  date: string;
  blob: Blob;
  description?: string;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('当前浏览器不支持本地图片存储。'));
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = () => {
        const database = request.result;

        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'date' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('图片数据库打开失败。'));
    });
  }

  return databasePromise;
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('图片读取失败，请换一张图片试试。'));
    image.src = url;
  });
}

export async function listDayImages() {
  const database = await openDatabase();

  return new Promise<StoredDayImage[]>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => resolve((request.result as StoredDayImage[]) ?? []);
    request.onerror = () => reject(request.error ?? new Error('读取图片列表失败。'));
  });
}

export async function saveDayImage(date: string, blob: Blob) {
  const database = await openDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const getRequest = store.get(date);

    getRequest.onsuccess = () => {
      const current = (getRequest.result as StoredDayImage | undefined) ?? undefined;
      const request = store.put({
        date,
        blob,
        description: current?.description ?? '',
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error('图片保存失败。'));
    };

    getRequest.onerror = () => reject(getRequest.error ?? new Error('图片保存失败。'));
  });
}

export async function deleteDayImage(date: string) {
  const database = await openDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const request = transaction.objectStore(STORE_NAME).delete(date);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('图片删除失败。'));
  });
}

export async function updateDayImageDescription(date: string, description: string) {
  const database = await openDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const getRequest = store.get(date);

    getRequest.onsuccess = () => {
      const current = getRequest.result as StoredDayImage | undefined;

      if (!current) {
        reject(new Error('请先给这一天上传图片，再保存描述。'));
        return;
      }

      const request = store.put({
        ...current,
        description: description.trim(),
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error('描述保存失败。'));
    };

    getRequest.onerror = () => reject(getRequest.error ?? new Error('描述保存失败。'));
  });
}

export async function normalizeDayImage(file: File) {
  if (!file.type.startsWith('image/')) {
    throw new Error('只能上传图片文件。');
  }

  const previewUrl = URL.createObjectURL(file);

  try {
    const image = await loadImage(previewUrl);
    const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);

    if (longestEdge <= MAX_IMAGE_EDGE && file.size <= MAX_ORIGINAL_SIZE) {
      return file;
    }

    const scale = Math.min(1, MAX_IMAGE_EDGE / longestEdge);
    const canvas = document.createElement('canvas');
    const width = Math.max(Math.round(image.naturalWidth * scale), 1);
    const height = Math.max(Math.round(image.naturalHeight * scale), 1);
    const context = canvas.getContext('2d');

    if (!context) {
      return file;
    }

    canvas.width = width;
    canvas.height = height;
    context.drawImage(image, 0, 0, width, height);

    const optimizedBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.9);
    });

    return optimizedBlob ?? file;
  } finally {
    URL.revokeObjectURL(previewUrl);
  }
}
