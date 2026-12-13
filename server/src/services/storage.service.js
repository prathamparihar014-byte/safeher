import fs from 'fs';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { generateSecureToken } from '../utils/crypto.js';

const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const cloudinaryEnabled = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

export async function uploadEvidenceBuffer({ buffer, mimeType, folder = 'safeher/evidence', resourceType = 'auto' }) {
  if (cloudinaryEnabled) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: resourceType },
        (error, result) => {
          if (error) return reject(error);
          resolve({ url: result.secure_url, publicId: result.public_id });
        }
      );
      stream.end(buffer);
    });
  }

  // Local fallback storage when Cloudinary credentials are not configured
  const extMap = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'video/webm': '.webm',
    'video/mp4': '.mp4',
    'audio/webm': '.weba',
    'audio/ogg': '.ogg',
    'audio/wav': '.wav',
  };
  const baseMime = String(mimeType || '').split(';')[0].trim();
  const ext = extMap[baseMime] || '.webm';
  const filename = `${Date.now()}-${generateSecureToken(8)}${ext}`;
  const fullPath = path.join(uploadsDir, filename);
  await fs.promises.writeFile(fullPath, buffer);

  return {
    url: `/uploads/${filename}`,
    publicId: filename,
  };
}

export function getUploadsDir() {
  return uploadsDir;
}
