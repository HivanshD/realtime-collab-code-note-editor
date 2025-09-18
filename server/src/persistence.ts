import { MongoClient, Db, Collection } from "mongodb";
import * as Y from "yjs";

export interface MongoSnapshot {
  room: string;
  updatedAt: Date;
  state: Buffer;
}

export class MongoPersistence {
  private client: MongoClient;
  private db!: Db;
  private col!: Collection<MongoSnapshot>;

  constructor(
    private url: string,
    private dbName: string,
    private collectionName: string
  ) {
    this.client = new MongoClient(this.url);
  }

  async init() {
    await this.client.connect();
    this.db = this.client.db(this.dbName);
    this.col = this.db.collection<MongoSnapshot>(this.collectionName);
    await this.col.createIndex({ room: 1 }, { unique: true });
  }

  async load(room: string): Promise<Uint8Array | null> {
    const doc = await this.col.findOne({ room });
    if (!doc) return null;
    return new Uint8Array(doc.state);
  }

  async save(room: string, state: Uint8Array) {
    await this.col.updateOne(
      { room },
      { $set: { room, updatedAt: new Date(), state: Buffer.from(state) } },
      { upsert: true }
    );
  }
}
