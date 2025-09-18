import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import { setupWSConnection } from 'y-websocket/bin/utils';
import Redis from 'ioredis';
import { MongoPersistence } from './persistence.js';

const PORT = Number(process.env.SERVER_PORT || 3002);
const WS_PATH = process.env.WEBSOCKET_PATH || '/yjs';
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const MONGO_DB = process.env.MONGO_DB || 'collab';
const MONGO_COLLECTION = process.env.MONGO_COLLECTION || 'docs';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const app = express();
app.use(cors());
app.get('/health', (_req, res) => res.json({ ok: true }));

const docs = new Map<string, Y.Doc>();

const redis = new Redis(REDIS_URL);
const sub = new Redis(REDIS_URL);
const PERSIST_TOPIC = 'collab:persist';

const persistence = new MongoPersistence(MONGO_URL, MONGO_DB, MONGO_COLLECTION);
await persistence.init();

async function getDoc(room: string): Promise<Y.Doc> {
  let doc = docs.get(room);
  if (doc) return doc;
  doc = new Y.Doc();

  const snapshot = await persistence.load(room);
  if (snapshot) Y.applyUpdate(doc, snapshot);

  doc.on('update', () => {
    redis.publish(PERSIST_TOPIC, room);
  });

  docs.set(room, doc);
  return doc;
}

sub.subscribe(PERSIST_TOPIC);
sub.on('message', async (channel, room) => {
  if (channel !== PERSIST_TOPIC) return;
  const doc = docs.get(room);
  if (!doc) return;
  const state = Y.encodeStateAsUpdate(doc);
  await persistence.save(room, state);
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: WS_PATH });

wss.on('connection', async (ws, req) => {
  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const room = url.pathname.replace(WS_PATH, '').replace(/^\//, '') || 'default';
  const ydoc = await getDoc(room);

  setupWSConnection(ws, req, {
    docName: room,
    gc: true,
    getYDoc: (name: string) => (name === room ? ydoc : ydoc),
  });
});

server.listen(PORT, () => {
  console.log(`HTTP on http://localhost:${PORT}`);
  console.log(`WebSocket on ws://localhost:${PORT}${WS_PATH}/:roomId`);
});
