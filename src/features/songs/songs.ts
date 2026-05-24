import { Router } from 'express';
import createDBClient from '../clients/supabase.js';

const songsRouter = Router();

songsRouter.get('/:artist_id/songs', async (req, res) => {
  const artistId = String(req.params.artist_id ?? '').trim();
  const q = String(req.query.q ?? '').trim();

  if (!artistId) {
    return res.status(400).json({
      success: false,
      message: "Param 'artist_id' is required",
    });
  }

  const db = createDBClient();
  const escapedQ = q.replace(/[%_]/g, (match) => `\\${match}`);

  let songsQuery = db
    .from('songs')
    .select('id, name, duration, listen_count, file_path, album_id, artist_id, created_at')
    .eq('artist_id', artistId)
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

  return res.status(200).json({
    success: true,
    artist_id: artistId,
    q,
    total: (songs ?? []).length,
    data: (songs ?? []).map((song) => ({
      id: song.id,
      name: song.name,
      duration: song.duration,
      listen_count: song.listen_count,
      album_id: song.album_id,
      artist_id: song.artist_id,
      url: song.file_path,
      created_at: song.created_at,
    })),
  });
});

export default songsRouter;
