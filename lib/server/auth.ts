import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import type { NextRequest, NextResponse } from "next/server"
import { ObjectId, type Collection } from "mongodb"
import { getDatabase } from "./database"

const scrypt = promisify(scryptCallback)
const SESSION_COOKIE = "aqi_session"
const SESSION_SECONDS = 60 * 60 * 24 * 7
export const DEMO_ACCOUNT_EMAIL = "demo@gmail.com"
export const DEMO_ACCOUNT_ID = new ObjectId("000000000000000000000001")

export interface UserRecord {
  _id: ObjectId
  email: string
  firstName: string
  lastName: string
  organization: string
  passwordHash: string
  passwordSalt: string
  emailVerifiedAt?: Date
  verificationCodeHash?: string
  verificationExpiresAt?: Date
  verificationAttempts?: number
  preferredLanguage?: string
  healthPreferences?: string
  savedLocations?: string[]
  createdAt: Date
  isDemo?: boolean
}

function sessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error("Set AUTH_SESSION_SECRET to a random value of at least 32 characters.")
  }
  return secret
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex")
  const hash = (await scrypt(password, salt, 64)) as Buffer
  return { hash: hash.toString("hex"), salt }
}

export async function verifyPassword(password: string, salt: string, expectedHash: string) {
  const hash = (await scrypt(password, salt, 64)) as Buffer
  const expected = Buffer.from(expectedHash, "hex")
  return expected.length === hash.length && timingSafeEqual(expected, hash)
}

export function isDemoModeEnabled() {
  return process.env.DEMO_MODE === "true" && (process.env.DEMO_ACCOUNT_PASSWORD?.length || 0) >= 16
}

export function verifyDemoPassword(password: string) {
  const expectedPassword = process.env.DEMO_ACCOUNT_PASSWORD
  if (!expectedPassword) return false
  const actual = createHash("sha256").update(password).digest()
  const expected = createHash("sha256").update(expectedPassword).digest()
  return timingSafeEqual(actual, expected)
}

export function hashVerificationCode(code: string) {
  return createHmac("sha256", sessionSecret()).update(code).digest("hex")
}

export function matchesVerificationCode(code: string, expectedHash: string) {
  const expected = Buffer.from(expectedHash, "hex")
  const actual = Buffer.from(hashVerificationCode(code), "hex")
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function createSignature(payload: string) {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url")
}

export function issueSession(response: NextResponse, userId: ObjectId) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  const payload = `${userId.toHexString()}.${expiresAt}`
  response.cookies.set(SESSION_COOKIE, `${payload}.${createSignature(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  })
}

export function clearSession(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
}

export async function getAuthenticatedUser(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value
  if (!token) return null

  const [id, expiresAt, signature, extra] = token.split(".")
  if (!id || !expiresAt || !signature || extra || !/^\d+$/.test(expiresAt)) return null
  if (Number(expiresAt) <= Math.floor(Date.now() / 1000) || !ObjectId.isValid(id)) return null

  const payload = `${id}.${expiresAt}`
  const expected = Buffer.from(createSignature(payload))
  const actual = Buffer.from(signature)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null

  if (new ObjectId(id).equals(DEMO_ACCOUNT_ID)) {
    if (!isDemoModeEnabled()) return null
    return {
      _id: DEMO_ACCOUNT_ID,
      email: DEMO_ACCOUNT_EMAIL,
      firstName: "Demo",
      lastName: "User",
      organization: "AQI Monitor Demo",
      passwordHash: "",
      passwordSalt: "",
      emailVerifiedAt: new Date(0),
      preferredLanguage: "auto",
      healthPreferences: "",
      savedLocations: [],
      createdAt: new Date(0),
      isDemo: true,
    }
  }

  const users = (await getDatabase()).collection<UserRecord>("users")
  return users.findOne({ _id: new ObjectId(id), emailVerifiedAt: { $exists: true } })
}

export async function userCollection(): Promise<Collection<UserRecord>> {
  const collection = (await getDatabase()).collection<UserRecord>("users")
  await collection.createIndex({ email: 1 }, { unique: true })
  return collection
}
