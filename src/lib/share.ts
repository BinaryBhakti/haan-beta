import { locale, type Lang } from './ui.tsx'
/** Draws today's calendar page as a picture, on this device. The person chooses where it goes; nothing is uploaded. */
export async function sharePage(name: string, line: string, count: string, lang: Lang) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, now = new Date(), W = 1080, H = 1350; c.width = W; c.height = H
  await Promise.all(['600 80px Khand', '400 40px Mukta'].map(f => document.fonts.load(f, `${name}${line}${count}`)))
  const put = (text: string, y: number, size: number, color: string, face = 'Khand') => {
    g.fillStyle = color; g.textAlign = 'center'
    do g.font = `${face === 'Khand' ? 600 : 400} ${size}px ${face}, Mukta, sans-serif`; while (g.measureText(text).width > 840 && (size -= 4) > 20)
    g.fillText(text, W / 2, y)
  }
  g.fillStyle = '#efe2c6'; g.fillRect(0, 0, W, H)
  g.shadowColor = '#6b542455'; g.shadowBlur = 50; g.shadowOffsetY = 24; g.fillStyle = '#fffdf7'; g.fillRect(80, 90, 920, 1130); g.shadowColor = 'transparent'
  g.fillStyle = '#bb2218'; g.fillRect(80, 90, 920, 90); g.fillStyle = '#efe2c6'; for (const x of [330, 750]) { g.beginPath(); g.arc(x, 135, 17, 0, 7); g.fill() }
  const day = (o: Intl.DateTimeFormatOptions) => now.toLocaleDateString(locale(lang), o)
  put(day({ weekday: 'long' }), 280, 64, '#4a5170'); put(String(now.getDate()), 590, 380, '#bb2218'); put(day({ month: 'long', year: 'numeric' }), 680, 64, '#1b3a8a')
  put(name, 830, 64, '#4a5170'); put(line, 960, 120, '#1b3a8a'); put(count, 1060, 60, '#17633a', 'Mukta')
  put('Haan Beta', 1300, 48, '#bb2218')
  const blob = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('picture'))), 'image/png')), file = new File([blob], 'haan-beta.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(e => { if ((e as Error).name !== 'AbortError') throw e }); return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
