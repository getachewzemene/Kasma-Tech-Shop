export type UploadFolder = 'receipts' | 'products' | 'kyc';

export interface UploadedMedia {
  url: string;
  key: string;
  provider: 'r2' | 's3' | 'cloudinary' | 'local';
}

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

/**
 * Uploads a File directly to `/api/media/upload` (Cloudflare R2 / S3 / Cloudinary,
 * or local `/uploads` disk fallback) and returns the stored URL instead of a base64 string.
 */
export async function uploadMediaFile(
  file: File,
  folder: UploadFolder
): Promise<UploadedMedia> {
  if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Unsupported file format. Please upload JPEG, PNG, WebP, or PDF.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('File exceeds the 10MB upload limit.');
  }

  const params = new URLSearchParams({
    folder,
    filename: file.name,
  });

  const token = typeof window !== 'undefined' ? localStorage.getItem('kasma_auth_token') : null;
  const headers: Record<string, string> = {
    'Content-Type': file.type,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api/media/upload?${params.toString()}`, {
    method: 'POST',
    headers,
    body: file,
  });

  const data = await res.json();
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Media upload failed.');
  }

  return {
    url: data.url,
    key: data.key,
    provider: data.provider,
  };
}
