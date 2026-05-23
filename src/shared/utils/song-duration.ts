import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'stream';
const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME;

async function getAudioDuration(r2Client: S3Client, fileKey: string): Promise<number> {
  try {
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
    });

   
    return 0;
  } catch (error: any) {
    console.warn(`⚠️ Không thể đọc metadata của file: ${fileKey}. Lỗi:`, error.message);
    return 0;
  }

}