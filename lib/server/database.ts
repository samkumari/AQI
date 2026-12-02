import { MongoClient } from "mongodb"
import type { ObjectId } from "mongodb"

const globalMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>
}

export interface ChatMessageRecord {
  userId: ObjectId
  role: "user" | "assistant"
  content: string
  location: string | null
  aqi: number | null
  createdAt: Date
}

export async function getDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error("MongoDB is not configured. Set MONGODB_URI in the server environment.")
  }

  if (!globalMongo.mongoClientPromise) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, maxPoolSize: 10 })
    let connectionPromise: Promise<MongoClient>
    connectionPromise = client.connect().catch((error: unknown) => {
      if (globalMongo.mongoClientPromise === connectionPromise) {
        globalMongo.mongoClientPromise = undefined
      }
      void client.close().catch(() => undefined)
      console.error("MongoDB connection failed:", error instanceof Error ? error.name : "UnknownError")
      throw new Error("MongoDB connection is unavailable. Verify the MongoDB host, network access, and credentials.")
    })
    globalMongo.mongoClientPromise = connectionPromise
  }

  const client = await globalMongo.mongoClientPromise
  return client.db(process.env.DATABASE_NAME || "air_quality_db")
}

export async function getChatCollection() {
  const collection = (await getDatabase()).collection<ChatMessageRecord>("chat_messages")
  await collection.createIndex({ userId: 1, createdAt: -1 })
  return collection
}
