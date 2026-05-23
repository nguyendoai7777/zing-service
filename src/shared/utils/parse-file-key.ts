import type { ParsedSong } from '../types';
import { generateArtistId } from './generate-artist-id';

/**
 * Parse tên file theo rule: "artist name - song name"
 * Key từ R2 có dạng: "VPop/LLT - Người Đứng Sau Hạnh Phúc.mp3"
 */
const allowExtension = ['.mp3', '.m4a'];
export function parseFileKey(fileKey: string): Omit<ParsedSong, 'duration'> | null {
  // Chỉ lấy file .mp3 và .m4a
  if (!allowExtension.some((ext) => fileKey.endsWith(ext))) {
    return null;
  }

  const pathParts = fileKey.split('/');
  let albumName = 'Single'; // Mặc định nếu file nằm ở gốc không có thư mục
  let fileNameWithExt = fileKey;

  // Nếu file nằm trong thư mục phân loại (VPop/, VRM/, nonstop/...)
  if (pathParts.length > 1) {
    albumName = pathParts[0]!; // Lấy tên thư mục cha làm tên Album
    fileNameWithExt = pathParts.pop() || fileKey; // Lấy tên file gốc kèm đuôi
  }

  // Tách chuỗi loại bỏ đuôi định dạng file (.mp3 / .m4a)
  const fileName = fileNameWithExt.substring(0, fileNameWithExt.lastIndexOf('.'));

  let songName = fileName;
  let artistName = 'Chưa rõ';

  // Parse theo rule chuẩn hóa: "artist name - song name"
  // Dùng " - " (có khoảng trắng 2 bên) để tách chính xác hơn
  const separatorIndex = fileName.indexOf(' - ');
  if (separatorIndex !== -1) {
    artistName = fileName.substring(0, separatorIndex).trim();
    songName = fileName.substring(separatorIndex + 3).trim();
  }

  return {
    songName,
    artistName,
    artistId: generateArtistId(artistName),
    albumName,
    filePath: fileKey,
  };
}
