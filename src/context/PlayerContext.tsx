/* eslint-disable react-refresh/only-export-components -- provider + hook belong together */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Howl } from '@/lib/howler'
import type { TrackRow } from '@/lib/types'
import * as storage from '@/lib/storage'

type PlayerContextValue = {
  workSlug: string | null
  workTitle: string | null
  tracks: TrackRow[]
  currentIndex: number
  currentTrack: TrackRow | null
  isPlaying: boolean
  position: number
  duration: number
  rate: number
  playWork: (
    slug: string,
    title: string,
    list: TrackRow[],
    startIndex?: number,
    seekTo?: number,
  ) => void
  playTrackAt: (index: number) => void
  toggle: () => void
  seek: (seconds: number) => void
  next: () => void
  prev: () => void
  setRate: (r: number) => void
  addBookmark: (label?: string | null) => Promise<void>
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

const SAVE_INTERVAL_MS = 5000
/** Start the next chapter this many seconds before the current one ends. */
const CHAPTER_ADVANCE_LEAD_S = 1
const POSITION_INTERVAL_MS = 500
const PLAY_RETRY_MS = 200

function audioSrc(url: string) {
  return new URL(url, window.location.origin).href
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [workSlug, setWorkSlug] = useState<string | null>(null)
  const [workTitle, setWorkTitle] = useState<string | null>(null)
  const [tracks, setTracks] = useState<TrackRow[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRateState] = useState(1)

  const howlRef = useRef<Howl | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const positionRafRef = useRef<number | null>(null)
  const positionIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const tracksRef = useRef<TrackRow[]>([])
  const currentIndexRef = useRef(0)
  const workTitleRef = useRef<string | null>(null)
  /** True while the user expects uninterrupted playback (not manually paused). */
  const wantsToPlayRef = useRef(false)
  /** Prevents double-advance when near-end and 'end' both fire. */
  const advancingRef = useRef(false)

  useEffect(() => {
    tracksRef.current = tracks
  }, [tracks])

  useEffect(() => {
    currentIndexRef.current = currentIndex
  }, [currentIndex])

  useEffect(() => {
    workTitleRef.current = workTitle
  }, [workTitle])

  const currentTrack = tracks[currentIndex] ?? null

  const clearPositionLoop = useCallback(() => {
    if (positionRafRef.current != null) {
      cancelAnimationFrame(positionRafRef.current)
      positionRafRef.current = null
    }
    if (positionIntervalRef.current != null) {
      clearInterval(positionIntervalRef.current)
      positionIntervalRef.current = null
    }
  }, [])

  const clearHowl = useCallback(() => {
    clearPositionLoop()
    if (saveTimerRef.current) {
      clearInterval(saveTimerRef.current)
      saveTimerRef.current = null
    }
    if (howlRef.current) {
      howlRef.current.unload()
      howlRef.current = null
    }
  }, [clearPositionLoop])

  const persistPlayback = useCallback(
    (track: TrackRow | null, pos: number) => {
      if (!track || !workSlug) return
      storage.savePlayback({
        workSlug,
        trackId: track.id,
        positionSeconds: Math.max(0, pos),
        updatedAt: new Date().toISOString(),
        trackTitle: track.title_sv ?? null,
        filename: track.filename ?? null,
      })
    },
    [workSlug],
  )

  const playWithRetry = useCallback((howl: Howl) => {
    howl.play()
    window.setTimeout(() => {
      if (wantsToPlayRef.current && howlRef.current === howl && !howl.playing()) {
        howl.play()
      }
    }, PLAY_RETRY_MS)
  }, [])

  const resumeIfNeeded = useCallback(() => {
    const h = howlRef.current
    if (wantsToPlayRef.current && h && !h.playing()) {
      playWithRetry(h)
    }
  }, [playWithRetry])

  const loadHowlAtIndexRef = useRef<(index: number, seekTo: number, list: TrackRow[]) => void>(
    () => {},
  )

  const maybeAdvanceChapter = useCallback((pos: number, trackDuration: number) => {
    if (advancingRef.current) return
    const idx = currentIndexRef.current
    const list = tracksRef.current
    if (trackDuration <= 0 || pos < trackDuration - CHAPTER_ADVANCE_LEAD_S) return
    if (idx >= list.length - 1) return

    advancingRef.current = true
    wantsToPlayRef.current = true
    loadHowlAtIndexRef.current(idx + 1, 0, list)
  }, [])

  const startPositionLoop = useCallback(() => {
    const tick = () => {
      const h = howlRef.current
      if (h?.playing()) {
        const pos = h.seek() as number
        setPosition(pos)
        maybeAdvanceChapter(pos, h.duration())
        positionRafRef.current = requestAnimationFrame(tick)
      }
    }
    positionRafRef.current = requestAnimationFrame(tick)

    // requestAnimationFrame pauses when the screen is off; keep polling so
    // chapter transitions still fire in the background.
    if (positionIntervalRef.current != null) {
      clearInterval(positionIntervalRef.current)
    }
    positionIntervalRef.current = window.setInterval(() => {
      const h = howlRef.current
      if (!h?.playing()) return
      const pos = h.seek() as number
      setPosition(pos)
      maybeAdvanceChapter(pos, h.duration())
    }, POSITION_INTERVAL_MS)
  }, [maybeAdvanceChapter])

  const loadHowlAtIndex = useCallback(
    (index: number, seekTo: number, list: TrackRow[]) => {
      clearHowl()
      const tr = list[index]
      if (!tr) {
        advancingRef.current = false
        return
      }

      setCurrentIndex(index)

      const howl = new Howl({
        src: [audioSrc(tr.audioUrl)],
        html5: true,
        preload: true,
        rate: rate,
      })

      howlRef.current = howl

      howl.once('load', () => {
        if (howlRef.current !== howl) return
        const d = howl.duration()
        setDuration(d)
        storage.saveDuration(tr.id, d)
        const s = Math.min(Math.max(0, seekTo), Math.max(0, d - 0.25))
        howl.seek(s)
        setPosition(s)
        persistPlayback(tr, s)
        advancingRef.current = false
        if (wantsToPlayRef.current) {
          playWithRetry(howl)
        }
      })

      howl.on('play', () => {
        if (howlRef.current !== howl) return
        setIsPlaying(true)
        startPositionLoop()
        if (saveTimerRef.current) clearInterval(saveTimerRef.current)
        saveTimerRef.current = setInterval(() => {
          const hh = howlRef.current
          if (!hh?.playing()) return
          const t = tracksRef.current[currentIndexRef.current] ?? null
          if (!t) return
          persistPlayback(t, hh.seek() as number)
        }, SAVE_INTERVAL_MS)
      })

      howl.on('pause', () => {
        if (howlRef.current !== howl) return
        setIsPlaying(false)
        clearPositionLoop()
        if (saveTimerRef.current) {
          clearInterval(saveTimerRef.current)
          saveTimerRef.current = null
        }
        const t = tracksRef.current[currentIndexRef.current] ?? null
        if (t) persistPlayback(t, howl.seek() as number)
      })

      howl.on('end', () => {
        if (howlRef.current !== howl) return
        setPosition(0)
        if (index < list.length - 1) {
          if (!advancingRef.current) {
            wantsToPlayRef.current = true
            loadHowlAtIndexRef.current(index + 1, 0, list)
          }
        } else {
          wantsToPlayRef.current = false
          setIsPlaying(false)
          persistPlayback(tr, 0)
          advancingRef.current = false
        }
      })
    },
    [clearHowl, clearPositionLoop, persistPlayback, playWithRetry, rate, startPositionLoop],
  )

  useEffect(() => {
    loadHowlAtIndexRef.current = loadHowlAtIndex
  }, [loadHowlAtIndex])

  const playWork = useCallback(
    (slug: string, title: string, list: TrackRow[], startIndex = 0, seekTo = 0) => {
      wantsToPlayRef.current = true
      advancingRef.current = false
      setWorkSlug(slug)
      setWorkTitle(title)
      setTracks(list)
      loadHowlAtIndex(startIndex, seekTo, list)
    },
    [loadHowlAtIndex],
  )

  const playTrackAt = useCallback(
    (index: number) => {
      if (tracks.length === 0) return
      wantsToPlayRef.current = true
      advancingRef.current = false
      loadHowlAtIndex(index, 0, tracks)
    },
    [loadHowlAtIndex, tracks],
  )

  useEffect(() => {
    return () => {
      clearHowl()
    }
  }, [clearHowl])

  useEffect(() => {
    const save = () => {
      const h = howlRef.current
      if (!h) return
      const t = tracksRef.current[currentIndex] ?? null
      if (!t) return
      const pos = h.seek() as number
      persistPlayback(t, pos)
    }
    window.addEventListener('beforeunload', save)
    return () => window.removeEventListener('beforeunload', save)
  }, [currentIndex, persistPlayback])

  useEffect(() => {
    const h = howlRef.current
    if (h) h.rate(rate)
  }, [rate])

  // Resume playback when the screen turns back on if a chapter transition failed.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        resumeIfNeeded()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [resumeIfNeeded])

  const nextRef = useRef<() => void>(() => {})
  const prevRef = useRef<() => void>(() => {})

  const toggle = useCallback(() => {
    const h = howlRef.current
    if (!h) return
    if (h.playing()) {
      wantsToPlayRef.current = false
      h.pause()
    } else {
      wantsToPlayRef.current = true
      playWithRetry(h)
    }
  }, [playWithRetry])

  const seek = useCallback(
    (seconds: number) => {
      const h = howlRef.current
      if (!h) return
      const wasPlaying = h.playing()
      h.seek(seconds)
      setPosition(seconds)
      // HTML5 audio on mobile (iOS/Android) can silently stop when currentTime
      // is changed while playing. After a short delay we check and resume.
      if (wasPlaying) {
        playWithRetry(h)
      }
      const t = tracksRef.current[currentIndex] ?? null
      if (t) persistPlayback(t, seconds)
    },
    [currentIndex, persistPlayback, playWithRetry],
  )

  const next = useCallback(() => {
    if (currentIndex < tracks.length - 1) playTrackAt(currentIndex + 1)
  }, [currentIndex, playTrackAt, tracks.length])

  const prev = useCallback(() => {
    if (currentIndex > 0) playTrackAt(currentIndex - 1)
  }, [currentIndex, playTrackAt])

  useEffect(() => {
    nextRef.current = next
    prevRef.current = prev
  }, [next, prev])

  // Media Session helps mobile OSes treat playback as ongoing media and
  // provides lock-screen controls.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const ms = navigator.mediaSession

    if (!currentTrack || !workTitle) {
      ms.metadata = null
      ms.playbackState = 'none'
      return
    }

    ms.metadata = new MediaMetadata({
      title: currentTrack.title_sv,
      artist: workTitle,
      album: workTitle,
    })
    ms.playbackState = isPlaying ? 'playing' : 'paused'

    ms.setActionHandler('play', () => {
      wantsToPlayRef.current = true
      const h = howlRef.current
      if (h && !h.playing()) playWithRetry(h)
    })
    ms.setActionHandler('pause', () => {
      wantsToPlayRef.current = false
      howlRef.current?.pause()
    })
    ms.setActionHandler('previoustrack', () => prevRef.current())
    ms.setActionHandler('nexttrack', () => nextRef.current())

    return () => {
      ms.setActionHandler('play', null)
      ms.setActionHandler('pause', null)
      ms.setActionHandler('previoustrack', null)
      ms.setActionHandler('nexttrack', null)
    }
  }, [currentTrack, isPlaying, playWithRetry, workTitle])

  const setRate = useCallback((r: number) => {
    setRateState(r)
  }, [])

  const addBookmark = useCallback(async (label?: string | null) => {
    const t = tracksRef.current[currentIndex]
    if (!t || !workSlug || !workTitle) return
    const h = howlRef.current
    const pos = h ? (h.seek() as number) : position
    storage.addBookmark({
      workSlug,
      workTitle,
      trackId: t.id,
      positionSeconds: Math.max(0, pos),
      label: label?.trim() || null,
      trackTitle: t.title_sv,
      filename: t.filename,
    })
  }, [currentIndex, position, workSlug, workTitle])

  const value = useMemo(
    () =>
      ({
        workSlug,
        workTitle,
        tracks,
        currentIndex,
        currentTrack,
        isPlaying,
        position,
        duration,
        rate,
        playWork,
        playTrackAt,
        toggle,
        seek,
        next,
        prev,
        setRate,
        addBookmark,
      }) satisfies PlayerContextValue,
    [
      workSlug,
      workTitle,
      tracks,
      currentIndex,
      currentTrack,
      isPlaying,
      position,
      duration,
      rate,
      playWork,
      playTrackAt,
      toggle,
      seek,
      next,
      prev,
      setRate,
      addBookmark,
    ],
  )

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer måste användas inom PlayerProvider')
  return ctx
}
