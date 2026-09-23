import { encrypt, decrypt } from '../../shared/utils/crypto';
import { uploadToTelegram, downloadFromTelegram } from '../../shared/utils/telegram';
import sharp from 'sharp';
import { BadRequestError, NotFoundError } from '../../shared/utils/errors';
import { FileRepository, IFileRepository } from './file.repository';

const MAX_IMAGE_DIMENSION = 512;
const WEBP_QUALITY = 80;

export interface FileUploadResult {
  fileId: string;
  mimeType?: string;
}

export interface FileRetrieveResult {
  buffer: Buffer;
  mimeType: string | null;
}

export interface IFileService {
  uploadFile(buffer: Buffer, originalName: string, mimeType?: string): Promise<FileUploadResult>;
  uploadImage(buffer: Buffer, originalName: string): Promise<FileUploadResult>;
  retrieveFile(id: string): Promise<FileRetrieveResult>;
}

export class FileService implements IFileService {
  private readonly fileRepository: IFileRepository;

  constructor(fileRepository?: IFileRepository) {
    this.fileRepository = fileRepository || new FileRepository();
  }

  async uploadFile(buffer: Buffer, originalName: string, mimeType?: string): Promise<FileUploadResult> {
    const { encryptedBuffer, iv, authTag } = encrypt(buffer);
    const telegramFileId = await uploadToTelegram(encryptedBuffer, originalName);
    
    const fileId = await this.fileRepository.createFile({
      telegramFileId,
      iv,
      authTag,
      originalName,
      mimeType,
      sizeBytes: buffer.length
    });
    
    return {
      fileId,
      mimeType,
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
    const telegramFileId = await uploadToTelegram(encryptedBuffer, webpName);

    const fileId = await this.fileRepository.createFile({
      telegramFileId,
      iv,
      authTag,
      originalName: webpName,
      mimeType: 'image/webp',
      sizeBytes: compressedBuffer.length
    });

    return {
      fileId,
      mimeType: 'image/webp'
    };
  }

  async retrieveFile(id: string): Promise<FileRetrieveResult> {
    const record = await this.fileRepository.getFile(id);
    if (!record) {
      throw new NotFoundError('File not found in database');
    }

    const encryptedBuffer = await downloadFromTelegram(record.telegram_file_id);
    const buffer = decrypt(encryptedBuffer, record.iv, record.auth_tag);
    
    return {
      buffer,
      mimeType: record.mime_type
    };
  }
}
