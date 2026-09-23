import { callProcedure } from '../../shared/db/call-procedure';

export interface CreateFileRepoParams {
  telegramFileId: string;
  iv: string;
  authTag: string;
  originalName?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface DbTelegramFile {
  telegram_file_id: string;
  iv: string;
  auth_tag: string;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
}

export interface IFileRepository {
  createFile(params: CreateFileRepoParams): Promise<string>;
  getFile(id: string): Promise<DbTelegramFile | null>;
}

export class FileRepository implements IFileRepository {
  async createFile(params: CreateFileRepoParams): Promise<string> {
    const results = await callProcedure<{ p_id: string }>(
      'sp_create_telegram_file',
      [
        params.telegramFileId,
        params.iv,
        params.authTag,
        params.originalName || null,
        params.mimeType || null,
        params.sizeBytes || null
      ],
      { type: 'procedure', outParamsCount: 1 }
    );
    return results[0].p_id;
  }

  async getFile(id: string): Promise<DbTelegramFile | null> {
    const results = await callProcedure<DbTelegramFile>(
      'sp_get_telegram_file',
      [id],
      { type: 'function' }
    );
    return results[0] || null;
  }
}
