import { MongoClient } from "mongodb"

const uri = process.env.MONGODB_URI
const databaseName = process.env.DATABASE_NAME || "air_quality_db"

const globalMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>
}

export async function getDatabase() {
  if (!uri) {
    throw new Error("MongoDB is not configured. Set MONGODB_URI in the server environment.")
  }

  if (!globalMongo.mongoClientPromise) {
    const client = new MongoClient(uri)
    globalMongo.mongoClientPromise = client.connect()
  }

  const client = await globalMongo.mongoClientPromise
  return client.db(databaseName)
}

export async function getChatCollection() {
  const collection = (await getDatabase()).collection("chat_messages")
  await collection.createIndex({ userId: 1, createdAt: -1 })
  return collection
}
