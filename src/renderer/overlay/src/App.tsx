import { useEffect, useRef } from 'react'

export default function App(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const draw = (): void => {
      canvas.width = window.innerWidth * window.devicePixelRatio
      canvas.height = window.innerHeight * window.devicePixelRatio
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio)

      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.font = '16px -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        'Selection overlay — TODO',
        window.innerWidth / 2,
        window.innerHeight / 2
      )
    }

    draw()
    window.addEventListener('resize', draw)

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        window.marpic?.closeOverlays()
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('resize', draw)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return <canvas ref={canvasRef} className="overlay-canvas" />
}
