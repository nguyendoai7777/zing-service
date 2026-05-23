declare global {
	namespace NodeJS {
		interface ProcessEnv {
			// Khai báo các biến bạn có trong file .env tại đây
			NODE_ENV: 'development' | 'production' | 'test';

			// cloudflare r2
			CLOUDFLARE_ACCOUNT_ID: string;
			CLOUDFLARE_S3_API: string;
			CLOUDFLARE_R2_ACCOUNT_TOKEN: string;
			CLOUDFLARE_R2_ACCESS_KEY_ID: string;
			CLOUDFLARE_R2_SECRET_ACCESS_KEY: string;
      CLOUDFLARE_R2_BUCKET_NAME: string;
      CLOUDFLARE_PUBLIC_DOMAIN: string;

			SUPABASE_URL: string;
			SUPABASE_PUBLISHABLE_KEY: string;
			SUPABASE_DIRECT_CONNECTION_STRING: string;
			SUPABASE_PATH: string;

			// Các biến cấu hình cho HLS Streaming của bạn
			STORAGE_DIR: string;
			ALLOWED_ORIGINS?: string; // Dấu ? nếu biến này có thể không có (optional)

			PORT: string;
		}
	}
}
export {};
