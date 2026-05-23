import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import createR2Client from '../clients/r2-connector';
import createDBClient from '../clients/supabase';
import { getAudioDuration, parseFileKey, processInBatches } from '../../shared/utils';
import type { ParsedSong } from '../../shared/types';

export async function scanAndSyncMusic() {
  const r2 = createR2Client();
  const db = createDBClient();

  try {
    console.log('🎵 [Scanner] Đang tiến hành quét kho nhạc R2...');

    const command = new ListObjectsV2Command({
      Bucket: process.env.CLOUDFLARE_R2_BUCKET_NAME,
    });

    const response = await r2.send(command);

    if (!response.Contents || response.Contents.length === 0) {
      console.log('⚠️ [Scanner] Không tìm thấy file nào trong Bucket.');
      return { success: true, count: 0 };
    }

    // ========================================
    // BƯỚC 1: Parse tất cả file keys từ R2
    // ========================================
    const allParsed: Omit<ParsedSong, 'duration'>[] = [];

    for (const file of response.Contents) {
      const fileKey = file.Key || '';
      const parsed = parseFileKey(fileKey);
      if (parsed) {
        allParsed.push(parsed);
      }
    }

    if (allParsed.length === 0) {
      console.log('⚠️ [Scanner] Không lọc được bài hát .mp3 hay .m4a nào hợp lệ.');
      return { success: true, count: 0 };
    }

    console.log(`📦 [Scanner] R2 có tổng ${allParsed.length} bài hát.`);

    // ========================================
    // BƯỚC 2: So sánh với DB — chỉ lấy bài MỚI
    // ========================================
    const { data: existingSongs } = await db.from('songs').select('file_path');

    const existingPaths = new Set((existingSongs ?? []).map((s: { file_path: string }) => s.file_path));

    const newSongs: ParsedSong[] = allParsed.filter((song) => !existingPaths.has(song.filePath)).map((song) => ({ ...song, duration: 0 }));

    if (newSongs.length === 0) {
      console.log('✅ [Scanner] Kho nhạc đã đồng bộ đầy đủ, không có bài mới.');
      return { success: true, count: 0 };
    }

    console.log(`🆕 [Scanner] Phát hiện ${newSongs.length} bài mới (bỏ qua ${existingPaths.size} bài đã có). Đang đọc metadata...`);

    // ========================================
    // BƯỚC 3: Lấy duration CHỈ cho bài mới (5 bài song song)
    // ========================================
    const R2_CONCURRENCY = 5;
    await processInBatches(newSongs, R2_CONCURRENCY, async (song, index) => {
      song.duration = await getAudioDuration(r2, song.filePath, { current: index + 1, total: newSongs.length });
    });

    console.log('🚀 [Scanner] Đang đồng bộ dữ liệu mới vào Supabase Database...');

    // ========================================
    // BƯỚC 4: Upsert Artists (tránh trùng lặp)
    // ========================================
    const uniqueArtists = new Map<string, string>(); // artistId -> artistName
    for (const song of newSongs) {
      if (!uniqueArtists.has(song.artistId)) {
        uniqueArtists.set(song.artistId, song.artistName);
      }
    }

    const artistRows = Array.from(uniqueArtists.entries()).map(([id, name]) => ({
      id,
      name,
    }));

    if (artistRows.length > 0) {
      const { error: artistError } = await db.from('artists').upsert(artistRows, { onConflict: 'id', ignoreDuplicates: true });

      if (artistError) {
        console.error('❌ [Scanner] Lỗi khi upsert artists:', artistError);
        throw artistError;
      }
      console.log(`👤 [Scanner] Đã đồng bộ ${artistRows.length} ca sĩ.`);
    }

    // ========================================
    // BƯỚC 5: Upsert Albums (batch)
    // ========================================
    const uniqueAlbums = new Map<string, { name: string; artist_id: string }>();
    for (const song of newSongs) {
      const key = `${song.albumName}::${song.artistId}`;
      if (!uniqueAlbums.has(key)) {
        uniqueAlbums.set(key, {
          name: song.albumName,
          artist_id: song.artistId,
        });
      }
    }

    const albumRows = Array.from(uniqueAlbums.values());
    const albumIdMap = new Map<string, number>(); // "albumName::artistId" -> album.id

    if (albumRows.length > 0) {
      // 1 query lấy tất cả albums đã có trong DB
      const { data: existingAlbums } = await db.from('albums').select('id, name, artist_id');

      // Map albums đã tồn tại
      for (const album of existingAlbums ?? []) {
        albumIdMap.set(`${album.name}::${album.artist_id}`, album.id);
      }

      // Lọc ra albums chưa có để insert 1 lượt
      const newAlbums = albumRows.filter((a) => !albumIdMap.has(`${a.name}::${a.artist_id}`));

      if (newAlbums.length > 0) {
        const { data: inserted, error: insertErr } = await db.from('albums').insert(newAlbums).select('id, name, artist_id');

        if (insertErr) {
          console.error('❌ [Scanner] Lỗi khi batch insert albums:', insertErr);
        } else {
          for (const album of inserted ?? []) {
            albumIdMap.set(`${album.name}::${album.artist_id}`, album.id);
          }
        }
      }

      console.log(`💿 [Scanner] Đã đồng bộ ${albumIdMap.size} album.`);
    }

    // ========================================
    // BƯỚC 6: Insert Songs mới
    // ========================================
    const songRows = newSongs.map((song) => ({
      name: song.songName,
      file_path: song.filePath,
      duration: song.duration,
      listen_count: 0,
      artist_id: song.artistId,
      album_id: albumIdMap.get(`${song.albumName}::${song.artistId}`) ?? null,
    }));

    const { error: songError } = await db.from('songs').insert(songRows);

    if (songError) {
      console.error('❌ [Scanner] Lỗi khi insert songs:', songError);
      throw songError;
    }

    console.log(`✅ [Scanner] Đồng bộ thành công ${newSongs.length} bài hát mới.`);
    return { success: true, count: newSongs.length };
  } catch (error) {
    console.error('❌ [Scanner] Gặp lỗi nghiêm trọng trong quá trình quét:', error);
    return { success: false, error };
  }
}
