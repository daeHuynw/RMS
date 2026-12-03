import { startImageTransition } from './image-transition.js'

const duration = 800

export function createMenuStage(stage, reducedMotion) {
  const images = new Map()
  const canvas = document.createElement('canvas')
  canvas.hidden = true
  stage.append(canvas)

  let current
  let finishTransition

  function getImage(src) {
    if (!src) return
    if (images.has(src)) return images.get(src)
    if (images.size >= 5) images.delete(images.keys().next().value)
    const image = new Image()
    image.alt = ''
    image.src = src
    images.set(src, image)
    return image
  }

  function show(src, index, direction = 1) {
    finishTransition?.()
    const previous = current
    const scene = document.createElement('div')
    scene.className = 'menu-scene'
    scene.dataset.tone = String(index === 0 ? 0 : 1 + (index - 1) % 3)
    const image = getImage(src)
    if (image) {
      image.decode().then(() => {
        if (scene.isConnected) scene.append(image.parentNode ? image.cloneNode() : image)
      }, () => {})
    }
    current = { scene, image }
    stage.insertBefore(scene, canvas)

    if (!previous || reducedMotion.matches) {
      previous?.scene.remove()
      return
    }

    // Keep the CSS effect underneath the canvas so it can pick up after a context loss.
    const animation = scene.animate([
      { opacity: 0, transform: `translateY(${direction * 12}%)` },
      { opacity: 1, transform: 'none' },
    ], { duration, easing: 'cubic-bezier(.22,.75,.25,1)' })
    const stopWebGL = startImageTransition(canvas, previous.image, image, duration, direction)
    const finish = () => {
      if (finishTransition !== finish) return
      finishTransition = undefined
      stopWebGL?.()
      animation.cancel()
      previous.scene.remove()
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

  return { show, preload: getImage }
}
