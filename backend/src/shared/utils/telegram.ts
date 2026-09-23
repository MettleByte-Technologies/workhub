import config from '../../config/index';
import { InternalServerError } from './errors';

export async function uploadToTelegram(encryptedBuffer: Buffer, filename: string): Promise<string> {
  const { botToken, chatId } = config.telegram;
  if (!botToken || !chatId) {
    throw new InternalServerError('Telegram bot configuration is missing');
  }

  const formData = new FormData();
  const blob = new Blob([encryptedBuffer]);
  formData.append('document', blob, filename);
  formData.append('chat_id', chatId);

  const url = `https://api.telegram.org/bot${botToken}/sendDocument`;
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      body: formData,
    });
    
    const data = (await response.json()) as any;
    if (!response.ok || !data.ok) {
      throw new Error(`Telegram API Error: ${data.description || response.statusText}`);
    }
    
    return data.result.document.file_id;
  } catch (error: any) {
    throw new InternalServerError(`Failed to upload file to Telegram: ${error.message}`);
  }
}

export async function downloadFromTelegram(fileId: string): Promise<Buffer> {
  const { botToken } = config.telegram;
  if (!botToken) {
    throw new InternalServerError('Telegram bot configuration is missing');
  }

  try {
    // 1. Get file path
    const getFileUrl = `https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`;
    const fileRes = await fetch(getFileUrl);
    const fileData = (await fileRes.json()) as any;
    
    if (!fileRes.ok || !fileData.ok) {
      throw new Error(`Telegram API Error: ${fileData.description || fileRes.statusText}`);
    }
    
    const filePath = fileData.result.file_path;
    
    // 2. Download file
    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;
    const downloadRes = await fetch(downloadUrl);
    
    if (!downloadRes.ok) {
      throw new Error(`Failed to download file from Telegram: ${downloadRes.statusText}`);
    }
    
    const arrayBuffer = await downloadRes.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error: any) {
    throw new InternalServerError(`Failed to download file from Telegram: ${error.message}`);
  }
}
