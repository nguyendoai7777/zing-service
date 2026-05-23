/**
 * Chuẩn hóa tên ca sĩ thành slug ID (Ví dụ: "Sơn Tùng M-TP" -> "son-tung-m-tp")
 */
export function generateArtistId(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Xóa dấu tiếng Việt
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '') // Xóa ký tự đặc biệt giữ lại khoảng trắng và gạch ngang
    .trim()
    .replace(/\s+/g, '-'); // Biến khoảng trắng thành dấu gạch ngang
}
