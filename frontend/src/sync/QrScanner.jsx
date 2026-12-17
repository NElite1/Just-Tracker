import jsQR from 'jsqr'
import { useEffect, useRef } from 'react'

const EVERY_MS = 120
const MAX_WIDTH = 800

/** The camera's picture. Calls `onFound` with each new QR text until it answers true. */
export function QrScanner({ stream, onFound }) {
  const video = useRef(null)
  const found = useRef(onFound)
  useEffect(() => {
    found.current = onFound
  }, [onFound])

  useEffect(() => {
    const view = video.current
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    let timer
    let last = null
    let stopped = false
    view.srcObject = stream
    view.play().catch(() => {})

    const look = async () => {
      if (view.videoWidth) {
        const scale = Math.min(1, MAX_WIDTH / view.videoWidth)
        canvas.width = Math.round(view.videoWidth * scale)
        canvas.height = Math.round(view.videoHeight * scale)
        context.drawImage(view, 0, 0, canvas.width, canvas.height)
        const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
        const text = jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data
        if (text && text !== last) {
          last = text
          if (await found.current(text)) return
        }
      }
      if (!stopped) timer = setTimeout(look, EVERY_MS)
    }
    look()
    return () => {
      stopped = true
      clearTimeout(timer)
      view.srcObject = null
    }
  }, [stream])

  // A camera that looks at the user feels right only as a mirror.
  const mirrored = stream.getVideoTracks()[0]?.getSettings().facingMode !== 'environment'
  return (
    <video ref={video} className="scanner" data-mirrored={mirrored} muted playsInline aria-label="What the camera sees" />
  )
}
