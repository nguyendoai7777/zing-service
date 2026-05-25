import { createDBClient } from '../src/features/clients/supabase';
import { parseFileKey } from '../src/shared/utils/parse-file-key';

export async function migrateExistingSongsData() {
  const db = createDBClient();

  try {
    console.log('🔄 [Migration] Bắt đầu quét dữ liệu cũ để đồng bộ cả bảng songs và artists...');

    // 1. Lấy toàn bộ bài hát hiện có trong DB
    const { data: songs, error: fetchError } = await db.from('songs').select('id, name, file_path');

    if (fetchError) {
      console.error('❌ [Migration] Không thể lấy danh sách bài hát:', fetchError);
      return { success: false, error: fetchError };
    }

    if (!songs || songs.length === 0) {
      console.log('✅ [Migration] Không có bài hát nào trong database để migrate.');
      return { success: true, count: 0 };
    }

    console.log(`📦 [Migration] Tìm thấy ${songs.length} bài hát cần xử lý.`);

    const uniqueSubArtists = new Map<string, string>(); // artistId -> artistName
    const songsToUpdate: { id: number; name: string; sub_artist_ids: string[] }[] = [];

    // 2. Bóc tách dữ liệu từ file_path
    for (const song of songs) {
      const parsed = parseFileKey(song.file_path);

      if (parsed && parsed.subArtists && parsed.subArtists.length > 0) {
        const subArtistIds = parsed.subArtists.map((sub) => sub.id);

        songsToUpdate.push({
          id: song.id,
          name: song.name,
          sub_artist_ids: subArtistIds,
        });

        // Gom sạch ca sĩ phụ lại để chuẩn bị cập nhật bảng artists
        for (const sub of parsed.subArtists) {
          if (!uniqueSubArtists.has(sub.id)) {
            uniqueSubArtists.set(sub.id, sub.name);
          }
        }
      }
    }

    // 3. BƯỚC QUYẾT ĐỊNH: Đẩy toàn bộ ca sĩ phụ vào bảng `artists` trước để làm gốc
    if (uniqueSubArtists.size > 0) {
      const allSubArtistIds = Array.from(uniqueSubArtists.keys());

      // 3.1. Hỏi DB xem những ID ca sĩ phụ này đã có ai tồn tại chưa
      const { data: existingArtists } = await db.from('artists').select('id').in('id', allSubArtistIds);

      const existingIdsSet = new Set((existingArtists ?? []).map((a) => String(a.id).trim()));

      // 3.2. Chỉ lọc ra những ca sĩ thực sự CHƯA CÓ trong DB để insert
      const missingArtistRows = Array.from(uniqueSubArtists.entries())
        .filter(([id]) => !existingIdsSet.has(id.trim()))
        .map(([id, name]) => ({
          id: id.trim(),
          name: name,
        }));

      if (missingArtistRows.length > 0) {
        console.log(`👤 [Artists DB] Phát hiện thiếu ${missingArtistRows.length} ca sĩ phụ. Đang tiến hành chèn bù...`);

        // Dùng .insert thuần túy cho các dòng chắc chắn thiếu để ép DB phải ghi nhận
        const { error: insertError } = await db.from('artists').insert(missingArtistRows);

        if (insertError) {
          console.error('❌ [Artists DB] Lỗi nghiêm trọng khi chèn ca sĩ phụ:', insertError);
          throw insertError;
        }

        missingArtistRows.forEach((a) => console.log(`   + Đã thêm mới ca sĩ: ${a.id} (${a.name})`));
      } else {
        console.log('✅ [Artists DB] Tất cả ca sĩ phụ đã có sẵn thông tin đầy đủ trong bảng artists.');
      }
    }

    // 4. Cập nhật mảng sub_artist_ids vào bảng `songs`
    if (songsToUpdate.length === 0) {
      console.log('✅ [Migration] Không có bài hát cũ nào cần update ca sĩ phụ.');
      return { success: true, count: 0 };
    }

    console.log(`🚀 [Songs DB] Đang update cột sub_artist_ids cho ${songsToUpdate.length} bài hát...`);

    let updatedCount = 0;
    for (const item of songsToUpdate) {
      const { error: updateError } = await db.from('songs').update({ sub_artist_ids: item.sub_artist_ids }).eq('id', item.id);

      if (updateError) {
        console.error(`❌ [Songs DB] Lỗi khi update bài hát ID ${item.id}:`, updateError);
      } else {
        console.log(`✅ Đã update "${item.name}" với sub_artist_ids = [${item.sub_artist_ids.join(', ')}]`);
        updatedCount++;
      }
    }

    console.log(`\n🎉 [Migration] Hoàn thành mỹ mãn! Đã bổ sung ca sĩ và update thành công ${updatedCount} bài hát.`);
    return { success: true, count: updatedCount };
  } catch (error) {
    console.error('❌ [Migration] Gặp lỗi nghiêm trọng:', error);
    return { success: false, error };
  }
}

migrateExistingSongsData();
