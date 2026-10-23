"use client"

import { useEffect, useRef, useCallback, useState } from "react"

interface AQIAlertOptions {
  /** Minimum AQI increase (absolute points) to trigger alert. Default: 10 */
  threshold?: number
  /** Whether audio alerts are enabled. Default: true */
  enabled?: boolean
  /** Prevents readings from different locations from being compared */
  locationKey?: string
}

/**
 * Plays a multi-tone alert sound synthesized via the Web Audio API
 * whenever the AQI rises by more than `threshold` points between renders.
 */
export function useAQIAlert(currentAQI: number | null | undefined, options: AQIAlertOptions = {}) {
  const { threshold = 10, enabled = true, locationKey } = options

  const prevAQIRef = useRef<number | null>(null)
  const locationKeyRef = useRef(locationKey)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const [audioError, setAudioError] = useState<string | null>(null)

  /** Lazily create / resume the AudioContext (must be called inside a user-gesture handler) */
  const getAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null
    if (!window.AudioContext) {
      setAudioError("Audio alerts are not supported by this browser")
      return null
    }
    if (!audioCtxRef.current) {
      try {
        audioCtxRef.current = new window.AudioContext()
      } catch (error) {
        setAudioError(error instanceof Error ? error.message : "Unable to start audio alerts")
        return null
      }
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().then(
        () => setAudioError(null),
        (error: unknown) =>
          setAudioError(error instanceof Error ? error.message : "Unable to enable audio alerts"),
      )
    }
    setAudioError(null)
    return audioCtxRef.current
  }, [])

  /**
   * Synthesise a rising-alarm sound:
   *   - Low beep (440 Hz, 0.15 s) -> pause -> High beep (660 Hz, 0.25 s)
   */
  const playAlert = useCallback(() => {
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(0.4, now)
    masterGain.connect(ctx.destination)

    const schedule = [
      { freq: 440, start: 0, duration: 0.15 },
      { freq: 550, start: 0.22, duration: 0.15 },
      { freq: 660, start: 0.44, duration: 0.25 },
    ]

    schedule.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = "sine"
      osc.frequency.setValueAtTime(freq, now + start)

      gain.gain.setValueAtTime(0, now + start)
      gain.gain.linearRampToValueAtTime(1, now + start + 0.02)
      gain.gain.linearRampToValueAtTime(0, now + start + duration)

      osc.connect(gain)
      gain.connect(masterGain)

      osc.start(now + start)
      osc.stop(now + start + duration + 0.05)
    })
  }, [getAudioContext])

  // Watch for AQI increases
  useEffect(() => {
    if (!enabled || currentAQI == null) return

    if (locationKeyRef.current !== locationKey) {
      locationKeyRef.current = locationKey
      prevAQIRef.current = null
      return
    }

    const prev = prevAQIRef.current

    if (prev !== null && currentAQI - prev >= threshold) {
      playAlert()
    }

    prevAQIRef.current = currentAQI
  }, [currentAQI, enabled, threshold, playAlert, locationKey])

  // Cleanup
  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {})
    }
  }, [])

  return { playAlert, getAudioContext, audioError }
}
