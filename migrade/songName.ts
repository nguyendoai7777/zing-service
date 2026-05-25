import { createDBClient } from '../features/clients/supabase';

export async function cleanExistingSongNamesBatch() {
  const db = createDBClient();

  try {
    console.log('🔄 [Migration] Bắt đầu quét dữ liệu để chuẩn hóa tên bài hát theo BATCH...');

    // 1. Lấy toàn bộ bài hát hiện có (chỉ lấy id và name)
    const { data: songs, error: fetchError } = await db.from('songs').select('id, name');

    if (fetchError) {
      console.error('❌ [Migration] Không thể lấy danh sách bài hát:', fetchError);
      return { success: false, error: fetchError };
    }

    if (!songs || songs.length === 0) {
      console.log('✅ [Migration] Không có bài hát nào trong DB.');
      return { success: true, count: 0 };
    }

    // 2. Lọc và chuẩn hóa dữ liệu gom vào 1 mảng duy nhất
    const batchData = songs
      .filter((song) => song.name.includes(' ('))
      .map((song) => {
        const cleanName = song.name.split(' (')[0].trim();
        return {
          id: song.id, // Bắt buộc phải có ID để Supabase biết đường mà map dòng
          name: cleanName,
        };
      })
      .filter((item) => item.name); // Bỏ qua nếu chuỗi rỗng

    if (batchData.length === 0) {
      console.log('✅ [Migration] Tất cả tên bài hát đều đã sạch sẽ. Không cần gõ cửa DB.');
      return { success: true, count: 0 };
    }

    console.log(`🚀 [Migration] Phát hiện ${batchData.length} bài cần sửa. Đang bắn 1 BATCH duy nhất lên Supabase...`);

    // 3. ĐÂY LÀ ĐIỂM QUYẾT ĐỊNH: Upsert mảng dữ liệu
    // Khi upsert kèm cột id (Khóa chính), Supabase hiểu là "nếu trùng ID thì chỉ UPDATE cột name"
    const { error: upsertError } = await db.from('songs').upsert(batchData, { onConflict: 'id' });

    if (upsertError) {
      console.error('❌ [Migration] Lỗi khi chạy batch upsert:', upsertError);
      throw upsertError;
    }

    console.log(`\n🎉 [Migration] Thành công! Đã làm sạch ${batchData.length} bài hát bằng đúng 1 request.`);
    return { success: true, count: batchData.length };
  } catch (error) {
    console.error('❌ [Migration] Gặp lỗi nghiêm trọng:', error);
    return { success: false, error };
  }
}

cleanExistingSongNamesBatch();
