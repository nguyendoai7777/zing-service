import { Router } from "express";
import { scanAndSyncMusic } from "../jobs/scanner-r2.js";

const syncRouter = Router();

syncRouter.get('', async (req, res) => {
    console.log('🚀 [API] Nhận lệnh kích hoạt quét kho nhạc từ Client...');
    
    const result = await scanAndSyncMusic();
    
    if (result.success) {
        return res.status(200).json({
            success: true,
            message: 'Đã quét và đồng bộ kho nhạc thành công!',
            synced_count: result.count
        });
    } else {
        return res.status(500).json({
            success: false,
            message: 'Đồng bộ kho nhạc thất bại, hãy kiểm tra log hệ thống.',
            error: result.error
        });
    }
});

export default syncRouter;