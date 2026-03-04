// ─── Color Grading ───────────────────────────────────────────────────────────

function applyVintage(data) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const fade = (v) => v * 0.75 + 30
    data[i]     = Math.min(255, fade(r) * 1.05 + 5)
    data[i + 1] = Math.min(255, fade(g) * 1.0)
    data[i + 2] = Math.min(255, fade(b) * 0.68)
  }
}

function applyWarm(data) {
  for (let i = 0; i < data.length; i += 4) {
    data[i]     = Math.min(255, data[i]     * 1.12 + 8)
    data[i + 1] = Math.min(255, data[i + 1] * 1.03)
    data[i + 2] = Math.max(0,   data[i + 2] * 0.78 - 12)
  }
}

function applyCool(data) {
  for (let i = 0; i < data.length; i += 4) {
    data[i]     = Math.max(0,   data[i]     * 0.82)
    data[i + 1] = Math.min(255, data[i + 1] * 0.96)
    data[i + 2] = Math.min(255, data[i + 2] * 1.18 + 18)
  }
}

function applyCinematic(data) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
    const c = (v) => Math.min(255, Math.max(0, (v - 128) * 1.25 + 128))
    const cr = c(r), cg = c(g), cb = c(b)
    const t = Math.sqrt(lum)
    // Teal shadows → orange highlights
    const rShift = -22 * (1 - t) + 18 * t
    const gShift =   8 * (1 - t) +  4 * t
    const bShift =  18 * (1 - t) - 18 * t
    data[i]     = Math.min(255, Math.max(0, cr + rShift))
    data[i + 1] = Math.min(255, Math.max(0, cg + gShift))
    data[i + 2] = Math.min(255, Math.max(0, cb + bShift))
  }
}

// ─── Artistic ─────────────────────────────────────────────────────────────────

function sobelEdges(gray, width, height) {
  const edges = new Float32Array(width * height)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const tl = gray[(y-1)*width + (x-1)], t = gray[(y-1)*width + x], tr = gray[(y-1)*width + (x+1)]
      const ml = gray[ y   *width + (x-1)],                             mr = gray[ y   *width + (x+1)]
      const bl = gray[(y+1)*width + (x-1)], bm = gray[(y+1)*width + x], br = gray[(y+1)*width + (x+1)]
      const gx = -tl - 2*ml - bl + tr + 2*mr + br
      const gy = -tl - 2*t  - tr + bl + 2*bm + br
      edges[y * width + x] = Math.sqrt(gx*gx + gy*gy)
    }
  }
  return edges
}

function toGray(data, width, height) {
  const gray = new Uint8ClampedArray(width * height)
  for (let i = 0; i < data.length; i += 4) {
    gray[i >> 2] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  return gray
}

function applySketch(data, width, height) {
  const gray = toGray(data, width, height)
  const edges = sobelEdges(gray, width, height)
  for (let i = 0; i < data.length; i += 4) {
    const val = Math.min(255, 255 - edges[i >> 2])
    data[i] = data[i + 1] = data[i + 2] = val
  }
}

function applyPixelate(data, width, height) {
  const blockSize = Math.max(8, Math.floor(Math.min(width, height) / 60))
  for (let y = 0; y < height; y += blockSize) {
    for (let x = 0; x < width; x += blockSize) {
      const px = Math.min(x + (blockSize >> 1), width - 1)
      const py = Math.min(y + (blockSize >> 1), height - 1)
      const si = (py * width + px) * 4
      const r = data[si], g = data[si + 1], b = data[si + 2]
      for (let by = y; by < Math.min(y + blockSize, height); by++) {
        for (let bx = x; bx < Math.min(x + blockSize, width); bx++) {
          const di = (by * width + bx) * 4
          data[di] = r; data[di + 1] = g; data[di + 2] = b
        }
      }
    }
  }
}

function applyCartoon(data, width, height) {
  const orig = new Uint8ClampedArray(data)
  const gray = toGray(orig, width, height)
  const edges = sobelEdges(gray, width, height)
  const step = 255 / 5
  for (let i = 0; i < data.length; i += 4) {
    data[i]     = Math.round(data[i]     / step) * step
    data[i + 1] = Math.round(data[i + 1] / step) * step
    data[i + 2] = Math.round(data[i + 2] / step) * step
    if (edges[i >> 2] > 55) { data[i] = data[i + 1] = data[i + 2] = 0 }
  }
}

// ─── Fun / Distortion ─────────────────────────────────────────────────────────

function applyMirror(data, width, height) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < (width >> 1); x++) {
      const li = (y * width + x) * 4
      const ri = (y * width + (width - 1 - x)) * 4
      data[ri] = data[li]; data[ri+1] = data[li+1]; data[ri+2] = data[li+2]
    }
  }
}

function applyGlitch(data, width, height) {
  const orig = new Uint8ClampedArray(data)
  const shift = 5 + Math.floor(Math.random() * 8)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i  = (y * width + x) * 4
      const rx = Math.min(x + shift, width - 1)
      const bx = Math.max(x - shift, 0)
      data[i]     = orig[(y * width + rx) * 4]
      data[i + 2] = orig[(y * width + bx) * 4 + 2]
    }
  }
  // Horizontal slice displacement
  for (let s = 0; s < 5; s++) {
    if (Math.random() > 0.55) continue
    const sy = Math.floor(Math.random() * height)
    const sh = 2 + Math.floor(Math.random() * 14)
    const sx = Math.floor((Math.random() - 0.5) * 48)
    for (let y = sy; y < Math.min(sy + sh, height); y++) {
      for (let x = 0; x < width; x++) {
        const nx = ((x + sx) % width + width) % width
        const di = (y * width + x) * 4
        const si = (y * width + nx) * 4
        data[di] = orig[si]; data[di+1] = orig[si+1]; data[di+2] = orig[si+2]
      }
    }
  }
}

function applyVignette(data, width, height) {
  const cx = width / 2, cy = height / 2
  const maxR = Math.sqrt(cx*cx + cy*cy)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - cx, dy = y - cy
      const f = Math.max(0, 1 - Math.pow(Math.sqrt(dx*dx + dy*dy) / maxR * 1.4, 2.5))
      const i = (y * width + x) * 4
      data[i] = data[i] * f; data[i+1] = data[i+1] * f; data[i+2] = data[i+2] * f
    }
  }
}

function applyKaleidoscope(data, width, height) {
  const orig = new Uint8ClampedArray(data)
  const cx = width >> 1, cy = height >> 1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const mx = x < cx ? x : width  - 1 - x
      const my = y < cy ? y : height - 1 - y
      const si = (my * width + mx) * 4
      const di = (y  * width + x)  * 4
      data[di] = orig[si]; data[di+1] = orig[si+1]; data[di+2] = orig[si+2]
    }
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function applyFilter(filterId, imageData, width, height) {
  const data = new Uint8ClampedArray(imageData.data)
  switch (filterId) {
    case 'vintage':      applyVintage(data);               break
    case 'warm':         applyWarm(data);                  break
    case 'cool':         applyCool(data);                  break
    case 'cinematic':    applyCinematic(data);             break
    case 'sketch':       applySketch(data, width, height); break
    case 'pixelate':     applyPixelate(data, width, height); break
    case 'cartoon':      applyCartoon(data, width, height); break
    case 'mirror':       applyMirror(data, width, height); break
    case 'glitch':       applyGlitch(data, width, height); break
    case 'vignette':     applyVignette(data, width, height); break
    case 'kaleidoscope': applyKaleidoscope(data, width, height); break
    default: return null
  }
  return new ImageData(data, width, height)
}
