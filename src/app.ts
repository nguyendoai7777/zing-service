import cors from 'cors';
import type { Request, Response } from 'express';
import express from 'express';
import syncRouter from './features/manual-sync/manual-sync';
import createDBClient from './features/clients/supabase';

const app = express();
createDBClient();
const port = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());

app.get('/', (req: Request, res: Response) => {
  res.json({ message: 'Welcome to the Express + TypeScript Server!' });
});

app.use('/api/sync', syncRouter);

app.listen(port, () => {
  console.log(`The server is running at http://localhost:${port}`);
});
