import { Router } from 'express';
import createDBClient from '../clients/supabase.js';

const albumsRouter = Router();

const ALLOWED_TYPES = new Set(['VPop', 'VRM', 'nonstop']);

albumsRouter.get('', async (req, res) => {
  const type = String(req.query.type ?? '').trim();
  const q = String(req.query.q ?? '').trim();

  if (!type || !ALLOWED_TYPES.has(type)) {
    return res.status(400).json({
      success: false,
      message: "Query 'type' is required and must be one of: VPop, VRM, nonstop",
    });
  }

  const db = createDBClient();

  const escapedQ = q.replace(/[%_]/g, (match) => `\\${match}`);

  let songsQuery = db
    .from('songs')
    .select('id, name, duration, listen_count, file_path, album_id, artist_id, created_at')
    .not('album_id', 'is', null)
    .order('created_at', { ascending: false });

  if (q) {
    songsQuery = songsQuery.ilike('name', `%${escapedQ}%`);
  }

  const { data: songs, error: songsError } = await songsQuery;

  if (songsError) {
    return res.status(500).json({
      success: false,
      message: 'Failed to query songs',
      error: songsError.message,
    });
  }

  const albumIds = [...new Set((songs ?? []).map((song) => song.album_id).filter(Boolean))] as number[];
  const artistIds = [...new Set((songs ?? []).map((song) => song.artist_id).filter(Boolean))] as string[];

  if (albumIds.length === 0) {
    return res.status(200).json({
      success: true,
      type,
      q,
      total: 0,
      data: [],
    });
  }

  const { data: albums, error: albumsError } = await db.from('albums').select('id, name').in('id', albumIds).eq('name', type).order('id', { ascending: false });

  if (albumsError) {
    return res.status(500).json({
      success: false,
      message: 'Failed to query albums',
      error: albumsError.message,
    });
  }

  const allowedAlbumIds = new Set((albums ?? []).map((album) => album.id));

  if (allowedAlbumIds.size === 0) {
    return res.status(200).json({
      success: true,
      type,
      q,
      total: 0,
      data: [],
    });
  }

  let artistsById = new Map<string, string>();

  if (artistIds.length > 0) {
    const { data: artists, error: artistsError } = await db.from('artists').select('id, name').in('id', artistIds);

    if (artistsError) {
      return res.status(500).json({
        success: false,
        message: 'Failed to query artists',
        error: artistsError.message,
      });
    }

    artistsById = new Map((artists ?? []).map((artist) => [artist.id, artist.name]));
  }

  const data = (songs ?? [])
    .filter((song) => !!song.album_id && allowedAlbumIds.has(song.album_id))
    .map((song) => ({
      id: song.id,
      name: song.name,
      duration: song.duration,
      listenCount: song.listen_count,
      albumId: song.album_id,
      artistId: song.artist_id,
      artistName: song.artist_id ? (artistsById.get(song.artist_id) ?? null) : null,
      url: song.file_path,
      createdAt: song.created_at,
    }));

  return res.status(200).json({
    success: true,
    type,
    q,
    total: data.length,
    data,
  });
});

export default albumsRouter;
