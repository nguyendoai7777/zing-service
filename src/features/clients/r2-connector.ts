import { S3Client } from '@aws-sdk/client-s3';

let R2Client: S3Client;

export default function createR2Client() {
  if (R2Client) return R2Client;
  R2Client = new S3Client({
    region: 'auto',
    endpoint: process.env.CLOUDFLARE_S3_API,
    credentials: {
      accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    },
  });
  return R2Client;
}
