<script setup lang="ts">
import type { Fn } from '@vueuse/core'

// Restores the original organic 1px binary-branching plum morphology (#88888825,
// works identically in light and dark without theme redraws), while constraining
// growth to the left/right margins outside the centered 65ch reading column.
const r180 = Math.PI
const r90 = Math.PI / 2
const r15 = Math.PI / 12
const color = '#88888825'

const MIN_BRANCH = 30
const MAX_STEPS = 900
const LEN = 6
const MIN_WIDTH = 1024
const PROSE_SAFE_WIDTH = 680

const el = useTemplateRef<HTMLCanvasElement>('el')
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
const { random } = Math

function randomRange(min: number, max: number) {
  return random() * (max - min) + min
}

function polar2cart(x = 0, y = 0, r = 0, theta = 0) {
  return [x + r * Math.cos(theta), y + r * Math.sin(theta)] as const
}

let ctx: CanvasRenderingContext2D | undefined
let width = 0
let height = 0
let steps: Fn[] = []
let prevSteps: Fn[] = []
let lastTime = 0
const interval = 1000 / 40

function initCanvas() {
  const canvas = el.value
  if (!canvas)
    return false
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  width = window.innerWidth
  height = window.innerHeight
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.lineWidth = 1
  ctx.strokeStyle = color
  return true
}

let controls: ReturnType<typeof useRafFn>

function frame() {
  if (performance.now() - lastTime < interval)
    return

  prevSteps = steps
  steps = []
  lastTime = performance.now()

  if (!prevSteps.length) {
    controls.pause()
    return
  }

  for (const fn of prevSteps) {
    // 50% chance to defer to the next frame for the original organic growth feel
    if (random() < 0.5)
      steps.push(fn)
    else
      fn()
  }
}

controls = useRafFn(frame, { immediate: false })

function start() {
  controls.pause()
  steps = []
  prevSteps = []
  if (!initCanvas() || !ctx || width < MIN_WIDTH)
    return

  const safeLeft = (width - PROSE_SAFE_WIDTH) / 2
  const safeRight = (width + PROSE_SAFE_WIDTH) / 2
  const marginRatio = Math.min(0.22, Math.max(0.06, (safeLeft - 20) / width))

  const step = (x: number, y: number, rad: number, counter: { value: number } = { value: 0 }) => {
    if (!ctx || counter.value >= MAX_STEPS)
      return

    const length = random() * LEN
    counter.value += 1

    const [nx, ny] = polar2cart(x, y, length, rad)

    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(nx, ny)
    ctx.stroke()

    const rad1 = rad + random() * r15
    const rad2 = rad - random() * r15

    // Out of bounds or entering the centered reading column
    if (nx < -100 || nx > width + 100 || ny < -100 || ny > height + 100)
      return
    if (nx > safeLeft && nx < safeRight)
      return

    const rate = counter.value <= MIN_BRANCH ? 0.8 : 0.5

    if (random() < rate)
      steps.push(() => step(nx, ny, rad1, counter))
    if (random() < rate)
      steps.push(() => step(nx, ny, rad2, counter))
  }

  steps = [
    () => step(randomRange(0.03, marginRatio) * width, -5, r90),
    () => step(randomRange(1 - marginRatio, 0.97) * width, height + 5, -r90),
    () => step(-5, randomRange(0.18, 0.82) * height, 0),
    () => step(width + 5, randomRange(0.18, 0.82) * height, r180),
  ]

  if (reducedMotion.value) {
    while (steps.length) {
      const batch = steps
      steps = []
      for (const fn of batch)
        fn()
    }
    return
  }

  lastTime = performance.now()
  controls.resume()
}

onMounted(start)
watch(reducedMotion, start)
useEventListener('resize', useDebounceFn(start, 200))

const mask = 'radial-gradient(ellipse 32% 60% at 50% 50%, transparent 0%, transparent 52%, black 100%)'
</script>

<template>
  <div
    data-art="plum"
    class="fixed inset-0 pointer-events-none print:hidden"
    style="z-index: -1"
    :style="{ maskImage: mask, WebkitMaskImage: mask }"
  >
    <canvas ref="el" />
  </div>
</template>
