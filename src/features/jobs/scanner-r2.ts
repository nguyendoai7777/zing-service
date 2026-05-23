import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import createR2Client from '../remote-service/r2-connector.js';
import createDBClient from '../remote-service/supabase.js';


// Hàm helper chuẩn hóa tên ca sĩ thành artistId (Ví dụ: "Sơn Tùng M-TP" -> "son-tung-m-tp")
function generateArtistId(name: string): string {
  return name.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Xóa dấu tiếng Việt
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9\s-]/g, "") // Xóa ký tự đặc biệt giữ lại khoảng trắng và gạch ngang
    .trim().replace(/\s+/g, "-");  // Biến khoảng trắng thành dấu gạch ngang
}

export async function scanAndSyncMusic() {
  const r2 = createR2Client();
  const db = createDBClient();

  try {
    console.log("🎵 [Scanner] Đang tiến hành quét kho nhạc R2...");
    
    const command = new ListObjectsV2Command({
      Bucket: process.env.CLOUDFLARE_R2_BUCKET_NAME,
    });

    const response = await r2.send(command);
    
    if (!response.Contents || response.Contents.length === 0) {
      console.log("⚠️ [Scanner] Không tìm thấy file nào trong Bucket.");
      return { success: true, count: 0 };
    }
    // console.log(`📦 [Scanner] danh sách bài hát`, songList);

    const songList = [];

    for (const file of response.Contents) {
      const fileKey = file.Key || '';

      // CHỈ lọc lấy file .mp3 và .m4a theo yêu cầu của bạn
      if (fileKey.endsWith('.mp3') || fileKey.endsWith('.m4a')) {
        
        const pathParts = fileKey.split('/');
        let albumName = "Single"; // Mặc định nếu file nằm ở gốc không có thư mục
        let fileNameWithExt = fileKey;

        // Nếu file nằm trong thư mục phân loại (VPop/, VRM/, nonstop/...)
        if (pathParts.length > 1) {
          albumName = pathParts[0]!; // Lấy tên thư mục cha làm tên Album
          fileNameWithExt = pathParts.pop() || fileKey; // Lấy tên file gốc kèm đuôi
        }

        // Tách chuỗi loại bỏ đuôi định dạng file (.mp3 / .m4a)
        const fileName = fileNameWithExt.substring(0, fileNameWithExt.lastIndexOf('.'));
        
        let songName = fileName;
        let artistName = "Chưa rõ";
        
        // Cấu trúc bóc tách tên file dạng: "Tên Ca Sĩ - Tên Bài Hát"
        if (fileName.includes('-')) {
          const stringParts = fileName.split('-');
          artistName = stringParts[0]!.trim();
          songName = stringParts.slice(1).join('-').trim();
        }

        songList.push({
          name: songName,
          artist_name: artistName,
          artist_id: generateArtistId(artistName),
          album: albumName,
          file_path: fileKey, // Đường dẫn tương đối trên R2 dùng để Express xử lý luồng phát nhạc sau này
          listen_count: 0,
          duration: 0 // Mặc định để 0, FE hoặc công cụ băm HLS sẽ cập nhật sau
        });
      }
    }

    if (songList.length === 0) {
      console.log("⚠️ [Scanner] Không lọc được bài hát .mp3 hay .m4a nào hợp lệ.");
      return { success: true, count: 0 };
    }

    console.log(`📦 [Scanner] Đã tìm thấy và xử lý xong ${songList.length} bài hát.`);
    console.log("🚀 [Scanner] Đang tiến hành đồng bộ nạp dữ liệu vào Supabase Database...");

    // Đồng bộ trực tiếp vào bảng 'songs' trên Supabase
    const { error } = await db.from('songs').insert(songList);
    
    if (error) {
      throw error;
    }

    console.log(`✅ [Scanner] Đồng bộ thành công hoàn toàn ${songList.length} bài hát.`);
    return { success: true, count: songList.length };

  } catch (error) {
    console.error("❌ [Scanner] Gặp lỗi nghiêm trọng trong quá trình quét:", error);
    return { success: false, error };
  }
}