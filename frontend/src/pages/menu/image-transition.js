const vertexSource = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`

const fragmentSource = `
precision mediump float;
varying vec2 uv;
uniform sampler2D previousImage;
uniform sampler2D nextImage;
uniform vec2 previousCrop;
uniform vec2 nextCrop;
uniform float progress;
uniform float direction;

void main() {
  vec2 previousUV = (uv - 0.5) * previousCrop + 0.5;
  vec2 nextUV = (uv - 0.5) * nextCrop + 0.5;
  vec3 luma = vec3(0.2126, 0.7152, 0.0722);
  float displacement = direction * 0.28;
  float previousOffset = dot(texture2D(nextImage, nextUV).rgb, luma) * progress * displacement;
  float nextOffset = dot(texture2D(previousImage, previousUV).rgb, luma) * (1.0 - progress) * displacement;
  vec4 previous = texture2D(previousImage, previousUV + vec2(0.0, previousOffset));
  vec4 next = texture2D(nextImage, nextUV - vec2(0.0, nextOffset));
  gl_FragColor = mix(previous, next, progress);
}`

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

function crop(outputRatio, image) {
  const ratio = image instanceof HTMLCanvasElement
    ? image.width / image.height
    : image.naturalWidth / image.naturalHeight
  return [Math.min(1, outputRatio / ratio), Math.min(1, ratio / outputRatio)]
}

function texture(gl, slot, image) {
  const texture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + slot)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    return texture
  } catch (error) {
    gl.deleteTexture(texture)
    throw error
  }
}

function usable(image) {
  if (image instanceof HTMLCanvasElement) return image.width > 0 && image.height > 0
  return image?.complete && image.naturalWidth > 0 && new URL(image.src).origin === location.origin
}

export function startImageTransition(canvas, previous, next, duration, direction) {
  if (!usable(previous) || !usable(next) || (previous.src && previous.src === next.src) || document.hidden) return
  const { clientWidth, clientHeight } = canvas.parentElement
  if (!clientWidth || !clientHeight) return
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false })
  if (!gl || gl.isContextLost()) return
  const scale = Math.min(devicePixelRatio, 1.5, 1280 / Math.max(clientWidth, clientHeight))
  canvas.width = Math.max(1, Math.round(clientWidth * scale))
  canvas.height = Math.max(1, Math.round(clientHeight * scale))

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource)
  const program = gl.createProgram()
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return
  }

  const buffer = gl.createBuffer()
  const textures = []
  let frame
  let stopped = false
  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    canvas.hidden = true
    canvas.removeEventListener('webglcontextlost', stop)
    for (const imageTexture of textures) gl.deleteTexture(imageTexture)
    gl.deleteBuffer(buffer)
    gl.useProgram(null)
    gl.deleteProgram(program)
  }

  try {
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    textures.push(texture(gl, 0, previous))
    textures.push(texture(gl, 1, next))
    if (gl.getError() !== gl.NO_ERROR) {
      stop()
      return
    }

    const viewportRatio = canvas.width / canvas.height
    const uniform = (name) => gl.getUniformLocation(program, name)
    gl.uniform1i(uniform('previousImage'), 0)
    gl.uniform1i(uniform('nextImage'), 1)
    gl.uniform2fv(uniform('previousCrop'), crop(viewportRatio, previous))
    gl.uniform2fv(uniform('nextCrop'), crop(viewportRatio, next))
    gl.uniform1f(uniform('direction'), direction)
    gl.viewport(0, 0, canvas.width, canvas.height)
    const progress = uniform('progress')
    const start = performance.now()

    function draw(now) {
      const time = Math.min(1, (now - start) / duration)
      gl.uniform1f(progress, time * time * (3 - 2 * time))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (time < 1) frame = requestAnimationFrame(draw)
      else stop()
    }
    canvas.addEventListener('webglcontextlost', stop, { once: true })
    draw(start)
    canvas.hidden = false
    return stop
  } catch {
    stop()
  }
}
