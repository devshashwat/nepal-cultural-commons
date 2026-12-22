// Run from the repository root with Node.js and ImageMagick.
// Each preview retains its source file's name, attribution and license.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
const sourceFolders = ['assets/objects', 'assets/photos', 'assets/history', 'data/media']
const out = 'assets/thumbs'
mkdirSync(out, { recursive: true })
const seen = new Set()
for (const folder of sourceFolders) {
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.webp'))) {
    if (seen.has(file)) throw Error('Ambiguous preview name: ' + file)
    seen.add(file)
    execFileSync('convert', [
      folder + '/' + file,
      '-resize',
      '560x620>',
      '-quality',
      '80',
      out + '/' + file,
    ])
  }
}
console.log(seen.size, 'thumbnails resized')
