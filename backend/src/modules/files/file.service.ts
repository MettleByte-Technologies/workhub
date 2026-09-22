import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { BadRequestError } from '../../shared/utils/errors';
import type { UploadFileResponse } from './file.schema';

const MAX_IMAGE_DIMENSION = 512;
const WEBP_QUALITY = 80;

export interface IFileService {
  uploadImage(file: Express.Multer.File, baseUrl: string): Promise<UploadFileResponse>;
}

export class FileService implements IFileService {
  private readonly uploadDir: string;

  constructor(uploadDirectory?: string) {
    this.uploadDir = uploadDirectory || path.join(process.cwd(), 'files');
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  uploadImage = async (
    file: Express.Multer.File,
    baseUrl: string
  ): Promise<UploadFileResponse> => {
    if (!file || !file.buffer) {
      throw new BadRequestError('Invalid file data provided');
    }

    const uniqueId = uuidv4();
    const filename = `${uniqueId}.webp`;
    const outputPath = path.join(this.uploadDir, filename);

    // Auto-rotate by EXIF metadata, resize within 512x512, and compress to WebP
    await sharp(file.buffer)
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toFile(outputPath);

    const fileUrl = `${baseUrl}/files/${filename}`;

    return {
      fileUrl,
      filename,
    };
  };
}
