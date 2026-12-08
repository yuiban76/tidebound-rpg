// A player's wanted poster as an image file: aged paper, WANTED, the portrait (or the name's first letter), DEAD OR
// ALIVE, the name and the bounty. Drawn on a canvas so it can be saved and shared; the page's own poster card is HTML.

const W = 600
const H = 860
const serif = '"Noto Serif TC", "Songti TC", PMingLiU, Georgia, serif'

function loadImage(src: string) {
  return new Promise<HTMLImageElement | undefined>(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(undefined)
    img.src = src
  })
}

/** Draws the poster onto a fresh canvas. */
export async function posterCanvas(name: string, bounty: number, portrait?: string) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')!
  // Paper: warm in the middle, burnt at the edges, with a few stains.
  const paper = g.createRadialGradient(W / 2, H * .42, 60, W / 2, H / 2, H * .7)
  paper.addColorStop(0, '#f6e8c4')
  paper.addColorStop(.65, '#e7cf98')
  paper.addColorStop(1, '#b98d4e')
  g.fillStyle = paper
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#8a5f2a22'
  for (const [x, y, r] of [[90, 140, 40], [510, 700, 55], [460, 120, 26], [120, 760, 30]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill() }
  g.strokeStyle = '#3a2614'
  g.lineWidth = 6
  g.strokeRect(22, 22, W - 44, H - 44)

  g.fillStyle = '#3a2614'
  g.textAlign = 'center'
  g.font = '900 104px Georgia, "Times New Roman", serif'
  g.fillText('WANTED', W / 2, 140)

  // The photo.
  const box = { x: 70, y: 170, w: W - 140, h: 360 }
  g.fillStyle = '#d9c08a'
  g.fillRect(box.x, box.y, box.w, box.h)
  const img = portrait ? await loadImage(portrait) : undefined
  if (img) {
    const scale = Math.max(box.w / img.width, box.h / img.height)
    const [w, h] = [img.width * scale, img.height * scale]
    g.save()
    g.beginPath()
    g.rect(box.x, box.y, box.w, box.h)
    g.clip()
    g.filter = 'sepia(.35) contrast(1.05)'
    g.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h)
    g.restore()
  } else {
    g.fillStyle = '#6b4a22'
    g.font = '900 220px ' + serif
    g.textBaseline = 'middle'
    g.fillText(name.slice(0, 1), W / 2, box.y + box.h / 2)
    g.textBaseline = 'alphabetic'
  }
  g.lineWidth = 7
  g.strokeRect(box.x, box.y, box.w, box.h)

  g.fillStyle = '#3a2614'
  g.font = '900 44px Georgia, serif'
  g.fillText('DEAD OR ALIVE', W / 2, 600)
  g.font = '900 64px ' + serif
  g.fillText(name, W / 2, 685, W - 120)
  g.font = '900 56px ' + serif
  g.fillText(bounty.toLocaleString('en-US') + ' 貝里', W / 2, 770, W - 100)
  g.font = '700 22px Georgia, serif'
  g.globalAlpha = .7
  g.fillText('M  A  R  I  N  E', W / 2, 818)
  g.globalAlpha = 1
  return canvas
}

/** Saves the poster as a PNG file. */
export async function downloadPoster(name: string, bounty: number, portrait?: string) {
  const canvas = await posterCanvas(name, bounty, portrait)
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = name + '的懸賞海報.png'
  link.click()
}
