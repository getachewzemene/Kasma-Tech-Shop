import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type MediaFolder = 'receipts' | 'products' | 'kyc';

export interface MediaUploadResult {
  url: string;
  key: string;
  provider: 'r2' | 's3' | 'cloudinary' | 'local';
  contentType: string;
  size: number;
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
};

function sanitizeExt(contentType: string, originalFilename?: string): string {
  const mimeExt = ALLOWED_MIME_EXT[contentType.toLowerCase()];
  if (mimeExt) return mimeExt;
  if (originalFilename) {
    const ext = path.extname(originalFilename).replace('.', '').toLowerCase();
    if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'].includes(ext)) {
      return ext === 'jpeg' ? 'jpg' : ext;
    }
  }
  return 'bin';
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

async function uploadToS3Compatible(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<MediaUploadResult> {
  const r2AccountId = process.env.R2_ACCOUNT_ID?.trim();
  const endpoint = (
    process.env.S3_ENDPOINT?.trim() ||
    (r2AccountId ? `https://${r2AccountId}.r2.cloudflarestorage.com` : '')
  ).replace(/\/$/, '');
  const bucket = process.env.S3_BUCKET?.trim() || '';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim() || '';
  const region = process.env.S3_REGION?.trim() || (r2AccountId ? 'auto' : 'us-east-1');
  const publicBaseUrl = (
    process.env.S3_PUBLIC_URL?.trim() ||
    `${endpoint}/${bucket}`
  ).replace(/\/$/, '');

  const targetUrl = new URL(`${endpoint}/${bucket}/${key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(buffer);

  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${targetUrl.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    targetUrl.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign)
    .digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(targetUrl.toString(), {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Object storage upload failed (${res.status}): ${errText}`);
  }

  return {
    url: `${publicBaseUrl}/${key}`,
    key,
    provider: r2AccountId ? 'r2' : 's3',
    contentType,
    size: buffer.length,
  };
}

async function uploadToCloudinary(
  buffer: Buffer,
  key: string,
  contentType: string,
  folder: MediaFolder
): Promise<MediaUploadResult> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
  const timestamp = Math.floor(Date.now() / 1000);
  const cloudFolder = `kasma/${folder}`;

  const paramsToSign = `folder=${cloudFolder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: contentType }), path.basename(key));
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudFolder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, {
    method: 'POST',
    body: form,
  });

  const data = (await res.json()) as { secure_url?: string; public_id?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || `Cloudinary upload failed (${res.status})`);
  }

  return {
    url: data.secure_url,
    key: data.public_id || key,
    provider: 'cloudinary',
    contentType,
    size: buffer.length,
  };
}

export function getMediaStorageProvider(): 'r2' | 's3' | 'cloudinary' | 'local' {
  const hasS3 = Boolean(
    process.env.S3_BUCKET?.trim() &&
    process.env.S3_ACCESS_KEY_ID?.trim() &&
    process.env.S3_SECRET_ACCESS_KEY?.trim() &&
    (process.env.S3_ENDPOINT?.trim() || process.env.R2_ACCOUNT_ID?.trim())
  );
  if (hasS3) {
    return process.env.R2_ACCOUNT_ID?.trim() ? 'r2' : 's3';
  }

  const hasCloudinary = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
    process.env.CLOUDINARY_API_KEY?.trim() &&
    process.env.CLOUDINARY_API_SECRET?.trim()
  );
  if (hasCloudinary) {
    return 'cloudinary';
  }

  return 'local';
}

export async function uploadMediaBuffer(
  buffer: Buffer,
  options: {
    folder: MediaFolder;
    contentType: string;
    originalFilename?: string;
  }
): Promise<MediaUploadResult> {
  const { folder, contentType, originalFilename } = options;
  if (!ALLOWED_MIME_EXT[contentType.toLowerCase()]) {
    throw new Error(`Unsupported file type: ${contentType}. Allowed: JPEG, PNG, WebP, GIF, PDF.`);
  }
  if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
    throw new Error('File must be between 1 byte and 10MB.');
  }

  const ext = sanitizeExt(contentType, originalFilename);
  const uniqueName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const key = `${folder}/${uniqueName}`;
  const provider = getMediaStorageProvider();

  if (provider === 'r2' || provider === 's3') {
    return uploadToS3Compatible(buffer, key, contentType);
  }

  if (provider === 'cloudinary') {
    return uploadToCloudinary(buffer, key, contentType, folder);
  }

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_LOCAL_MEDIA_FALLBACK !== 'true') {
    throw new Error(
      'Cloud object storage (R2, S3, or Cloudinary) must be configured in production so uploads are not lost on restart.'
    );
  }

  // Local disk fallback for development (/uploads/...) so base64 is never persisted in JSON/DB
  const dir = path.join(process.cwd(), 'uploads', folder);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, uniqueName), buffer);

  return {
    url: `/uploads/${key}`,
    key,
    provider: 'local',
    contentType,
    size: buffer.length,
  };
}
