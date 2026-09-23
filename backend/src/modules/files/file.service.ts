import { encrypt, decrypt } from '../../shared/utils/crypto';
import { uploadToTelegram, downloadFromTelegram } from '../../shared/utils/telegram';
import sharp from 'sharp';
import { BadRequestError } from '../../shared/utils/errors';

const MAX_IMAGE_DIMENSION = 512;
const WEBP_QUALITY = 80;

export interface FileUploadResult {
  fileId: string;
  iv: string;
  authTag: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface IFileService {
  uploadFile(buffer: Buffer, originalName: string): Promise<FileUploadResult>;
  uploadImage(buffer: Buffer, originalName: string): Promise<FileUploadResult>;
  retrieveFile(fileId: string, iv: string, authTag: string): Promise<Buffer>;
}

export class FileService implements IFileService {
  async uploadFile(buffer: Buffer, originalName: string): Promise<FileUploadResult> {
    const { encryptedBuffer, iv, authTag } = encrypt(buffer);
    const fileId = await uploadToTelegram(encryptedBuffer, originalName);
    
    return {
      fileId,
      iv,
      authTag,
    };
  }

  async uploadImage(buffer: Buffer, originalName: string): Promise<FileUploadResult> {
    if (!buffer) {
      throw new BadRequestError('Invalid file data provided');
    }

    // Auto-rotate by EXIF metadata, resize within 512x512, and compress to WebP
    const compressedBuffer = await sharp(buffer)
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();

    const webpName = originalName.includes('.') 
      ? originalName.split('.').slice(0, -1).join('.') + '.webp'
      : originalName + '.webp';

    const { encryptedBuffer, iv, authTag } = encrypt(compressedBuffer);
    const fileId = await uploadToTelegram(encryptedBuffer, webpName);

    return {
      fileId,
      iv,
      authTag,
      mimeType: 'image/webp',
      sizeBytes: compressedBuffer.length
    };
  }

  async retrieveFile(fileId: string, iv: string, authTag: string): Promise<Buffer> {
    const encryptedBuffer = await downloadFromTelegram(fileId);
    return decrypt(encryptedBuffer, iv, authTag);
  }
}
