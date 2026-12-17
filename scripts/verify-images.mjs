import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile } from 'node:fs/promises'

const run = promisify(execFile)
const { movies, series } = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'))
const images = [...movies, ...series].flatMap(work => [
  { id: work.id, aspect: 2/3, url: work.poster_url, variant: 'poster' },
  ...(work.backdrop_url ? [{ id: work.id, aspect: 16/9, url: work.backdrop_url, variant: 'backdrop' }] : []),
])
const args = ['-fLsS', '--max-time', '18', '--max-filesize', '5000000', ...(process.platform === 'win32' ? ['--ssl-revoke-best-effort'] : [])]
const issues = []
let scanned = 0

function jpegSize(bytes) {
  if (bytes.readUInt16BE(0) !== 0xffd8) return
  for (let i=2; i+8<bytes.length;) {
    if (bytes[i] !== 0xff) return
    const marker = bytes[i+1]
    const length = bytes.readUInt16BE(i+2)
    if ([0xc0,0xc1,0xc2,0xc3].includes(marker)) return [bytes.readUInt16BE(i+7),bytes.readUInt16BE(i+5)]
    if (length < 2) return
    i += 2 + length
  }
}

await Promise.all(Array.from({ length: 6 }, async () => {
  while (scanned < images.length) {
    const image = images[scanned++]
    try {
      if (!image.url) throw new Error('no verified URL')
      const { stdout } = await run('curl', [...args, '--write-out', '\nMCU:%{http_code}:%{content_type}', image.url], { maxBuffer: 6_000_000, encoding: 'buffer' })
      const marker = stdout.lastIndexOf(Buffer.from('\nMCU:'))
      if (marker < 0 || !stdout.subarray(marker).toString().startsWith('\nMCU:200:image/jpeg')) throw new Error('expected HTTP 200 image/jpeg')
      const size = jpegSize(stdout.subarray(0,marker))
      if (!size || size[0] < 350 || Math.abs(size[0]/size[1] - image.aspect) > (image.variant === 'poster' ? .095 : .26)) {
        throw new Error('unexpected dimensions: ' + (size?.join('x') ?? 'unknown'))
      }
    } catch (error) {
      issues.push({ ...image, error: String(error.message).split('\n')[0] })
    }
  }
}))
console.log(JSON.stringify({ checked: images.length, passed: images.length - issues.length, issues }, null, 2))
if (issues.length) process.exitCode = 1
