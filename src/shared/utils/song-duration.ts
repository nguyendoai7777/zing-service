import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { parseStream } from 'music-metadata';

const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME;

/**
 * Đọc metadata audio từ R2 và trả về duration (giây).
 * Dùng music-metadata parseStream để đọc header trực tiếp từ stream
 * mà không cần tải toàn bộ file về memory.
 */
export async function getAudioDuration(r2Client: S3Client, fileKey: string, progress?: { current: number; total: number }): Promise<number> {
  try {
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
    });

    const response = await r2Client.send(command);

    if (!response.Body) {
      console.warn(`⚠️ Không có Body trả về cho file: ${fileKey}`);
      return 0;
    }

    // Chuyển Body (SdkStream) thành Node.js Readable stream
    const stream = response.Body as NodeJS.ReadableStream;

    // Parse metadata từ stream, chỉ cần đọc header không cần toàn bộ file
    const metadata = await parseStream(stream as any, {
      mimeType: fileKey.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg',
      size: response.ContentLength ?? undefined,
    });

    const durationInSeconds = Math.round(metadata.format.duration ?? 0);
    console.log(`🎵 [Duration] [${progress?.current}/${progress?.total}] ${fileKey} → ${durationInSeconds}s`);
    return durationInSeconds;
  } catch (error: any) {
    console.warn(`⚠️ Không thể đọc metadata của file: ${fileKey}. Lỗi:`, error.message);
    return 0;
  }
}
