import { useCallback, useEffect, useRef, useState } from 'react'

const OVERLAY_STATE_KEY = 'historyOverlay'

/**
 * Binds overlay open/close to the browser history stack so the back button
 * dismisses the overlay instead of leaving the page.
 */
export function useHistoryOverlay(id: string) {
  const [open, setOpen] = useState(false)
  const ownsHistoryEntry = useRef(false)

  useEffect(() => {
    function onPopState(event: PopStateEvent) {
      const state = event.state as Record<string, unknown> | null
      if (state?.[OVERLAY_STATE_KEY] !== id) {
        ownsHistoryEntry.current = false
        setOpen(false)
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [id])

  const openOverlay = useCallback(() => {
    if (open) return
    window.history.pushState({ [OVERLAY_STATE_KEY]: id }, '')
    ownsHistoryEntry.current = true
    setOpen(true)
  }, [id, open])

  const closeOverlay = useCallback(() => {
    if (!open) return
    if (ownsHistoryEntry.current) {
      ownsHistoryEntry.current = false
      window.history.back()
      return
    }
    setOpen(false)
  }, [open])

  const onOpenChange = useCallback(
    (next: boolean) => {
      if (next) openOverlay()
      else closeOverlay()
    },
    [openOverlay, closeOverlay],
  )

  return { open, openOverlay, closeOverlay, onOpenChange }
}
