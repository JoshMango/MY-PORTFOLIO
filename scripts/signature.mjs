// Josh Signature is a four-letter display face. The letterforms are drawn in
// the signature's 840 x 360 coordinate space so the pen masks can follow them.
import opentype from 'opentype.js'
import { writeFileSync } from 'node:fs'

const letters = [
  ['J', 0, 326, `
    M 230 72
    C 239 32 249 42 247 77
    C 244 164 183 256 99 314
    C 37 357 33 332 87 283
    C 145 228 276 145 317 119
    Q 334 109 343 114
    Q 332 115 318 123
    C 267 157 149 233 90 287
    C 35 338 48 346 96 312
    C 180 255 240 145 241 65
    Q 239 50 230 72 Z`],
  ['o', 326, 61, `
    M 328 116
    C 349 92 373 99 359 124
    C 341 155 307 153 322 125
    C 325 115 337 107 346 106
    C 334 114 319 136 329 140
    C 342 145 369 107 354 105
    Q 345 103 328 116 Z
    M 358 107
    C 345 121 365 128 391 104
    L 392 108
    C 362 135 341 121 358 107 Z`],
  ['s', 387, 44, `
    M 382 112
    Q 397 99 403 88
    C 405 84 411 83 409 88
    C 393 111 411 134 382 139
    C 361 142 364 124 376 125
    C 370 132 378 138 386 132
    C 398 124 395 111 401 97
    L 385 115 Z
    M 383 135
    Q 405 132 433 99
    L 433 105
    Q 403 140 378 139 Z`],
  ['h', 431, 243, `
    M 425 110
    C 443 87 491 19 472 41
    C 458 56 429 122 421 139
    Q 420 144 413 142
    Q 407 141 411 134
    C 430 101 457 34 473 31
    C 497 26 457 79 429 113 Z
    M 416 132
    C 452 94 469 86 454 112
    C 436 145 466 120 485 95
    Q 490 89 494 93
    C 464 149 428 188 404 213
    Q 396 221 400 209
    C 440 148 571 71 651 14
    Q 661 8 663 8
    C 601 61 462 132 410 208
    C 443 163 456 146 477 110
    C 452 144 429 144 446 114
    Q 451 101 420 137 Z`]
]

function glyph([name, origin, advanceWidth, commands]) {
  const path = new opentype.Path()
  for (const segment of commands.trim().split(/(?=[MLQCZ])/)) {
    const [cmd,...args] = segment.trim().split(/\s+/)
    const coords = args.map((n,i)=>i%2 ? 144-Number(n) : Number(n)-origin)
    path[{M:'moveTo', L:'lineTo', Q:'quadraticCurveTo', C:'curveTo', Z:'close'}[cmd]](...coords)
  }
  return new opentype.Glyph({name, unicode:name.charCodeAt(0),advanceWidth,path})
}

const font = new opentype.Font({
  familyName:'Josh Signature', styleName:'Regular',
  unitsPerEm:1000, ascender:720, descender:-280,
  glyphs:[new opentype.Glyph({name:'.notdef',advanceWidth:500,path:new opentype.Path()}),...letters.map(glyph)]
})
writeFileSync(new URL('../src/assets/josh-signature.otf',import.meta.url),new Uint8Array(font.toArrayBuffer()))
