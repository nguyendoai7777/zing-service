import cron from 'node-cron';
import { scanAndSyncMusic } from './scanner-r2.js';
export default function setupCronJobs() {
  cron.schedule('0 0 * * *', async () => {
      console.log('⏰ [Cronjob] Đến giờ quét và đồng bộ kho nhạc R2 định kỳ (1 ngày/lần)...');
      const result = await scanAndSyncMusic();
      if (result.success) {
          console.log(`⏰ [Cronjob] Tự động đồng bộ thành công ${result.count} bài hát vào DB.`);
      } else {
          console.error('❌ [Cronjob] Tự động đồng bộ thất bại.');
      }
  });
}