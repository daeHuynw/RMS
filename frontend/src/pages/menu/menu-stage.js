import { startImageTransition } from './image-transition.js'
import { createMenuArt } from './menu-art.js'

const duration = 1000

export function createMenuStage(stage, reducedMotion) {
  const images = new Map()
  const canvas = document.createElement('canvas')
  canvas.className = 'menu-transition'
  canvas.hidden = true
  stage.append(canvas)

  let current
  let requestedScene = 0
  let finishTransition

  function getImage(src, priority = 'auto') {
    if (!src) return
    if (images.has(src)) return images.get(src)
    if (images.size >= 5) images.delete(images.keys().next().value)
    const image = new Image()
    image.alt = ''
    image.fetchPriority = priority
    image.src = src
    const entry = { image, decoded: false }
    entry.ready = image.decode().then(() => { entry.decoded = true }, () => {})
    images.set(src, entry)
    return entry
  }

  async function show(src, index, direction = 1) {
    const request = ++requestedScene
    const photo = getImage(src)
    if (photo && !photo.decoded) await photo.ready
    if (request !== requestedScene || current?.index === index) return
    finishTransition?.()
    const previous = current
    const layer = document.createElement('div')
    layer.className = 'menu-scene'
    layer.dataset.scene = String(index)
    const scene = { index, layer, visual: photo?.decoded ? photo.image : createMenuArt(index) }
    layer.append(scene.visual)
    current = scene
    stage.insertBefore(layer, canvas)

    if (!previous || reducedMotion.matches) {
      previous?.layer.remove()
      return
    }

    // Keep the CSS effect underneath the canvas so it can pick up after a context loss.
    const animation = layer.animate([
      { opacity: 0, transform: `translateY(${direction * 10}%)` },
      { opacity: 1, transform: 'none' },
    ], { duration, easing: 'cubic-bezier(.22,.75,.25,1)' })
    const stopWebGL = startImageTransition(canvas, previous.visual, scene.visual, duration, direction)
    const finish = () => {
      if (finishTransition !== finish) return
      finishTransition = undefined
      stopWebGL?.()
      animation.cancel()
      previous.layer.remove()
    }
    finishTransition = finish
    animation.finished.then(finish, finish)
  }

  reducedMotion.addEventListener('change', ({ matches }) => {
    if (matches) finishTransition?.()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finishTransition?.()
  })
  addEventListener('resize', () => finishTransition?.())

  return { show, preload: (src) => getImage(src, 'low') }
}
