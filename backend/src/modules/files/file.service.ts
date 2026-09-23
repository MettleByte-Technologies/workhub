import { encrypt, decrypt } from '../../shared/utils/crypto';
import { uploadToTelegram, downloadFromTelegram } from '../../shared/utils/telegram';

export interface FileUploadResult {
  fileId: string;
  iv: string;
  authTag: string;
}

export interface IFileService {
  uploadFile(buffer: Buffer, originalName: string): Promise<FileUploadResult>;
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

  async retrieveFile(fileId: string, iv: string, authTag: string): Promise<Buffer> {
    const encryptedBuffer = await downloadFromTelegram(fileId);
    return decrypt(encryptedBuffer, iv, authTag);
  }
}
