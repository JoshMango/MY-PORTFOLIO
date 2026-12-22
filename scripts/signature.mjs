// Josh Signature is a four-letter display face. The letterforms are drawn in
// the signature's 840 x 360 coordinate space so the pen masks can follow them.
import opentype from 'opentype.js'
import { writeFileSync } from 'node:fs'

const letters = [
  ['J', 0, 326, `
    M 230 72
    C 239 32 251 40 249 77
    C 246 166 184 258 99 315
    C 36 358 31 331 86 282
    C 145 228 276 145 317 119
    Q 334 109 343 114
    Q 332 115 318 124
    C 267 158 150 234 91 288
    C 37 339 50 344 96 311
    C 178 253 238 143 239 65
    Q 239 50 230 72 Z`],
  ['o', 326, 61, `
    M 328 116
    C 349 92 373 99 359 124
    C 341 156 304 154 320 125
    C 325 115 337 107 346 106
    C 335 114 322 136 330 139
    C 341 144 368 108 354 106
    Q 345 103 328 116 Z
    M 358 107
    C 345 121 365 128 391 104
    L 392 108
    C 362 137 338 121 358 107 Z`],
  ['s', 387, 44, `
    M 382 112
    Q 397 99 403 88
    C 405 84 411 83 409 88
    C 394 111 413 134 382 139
    C 361 142 364 124 376 125
    C 370 132 378 138 386 132
    C 397 124 394 111 401 97
    L 385 115 Z
    M 383 135
    Q 405 132 433 99
    L 433 105
    Q 403 140 378 139 Z`],
  ['h', 431, 243, `
    M 425 110
    C 443 87 491 19 472 41
    C 459 56 431 122 423 139
    Q 420 144 413 142
    Q 407 141 411 134
    C 427 101 457 34 473 31
    C 497 26 457 79 429 113 Z
    M 416 132
    C 452 94 471 86 456 112
    C 438 145 466 120 485 95
    Q 490 89 494 93
    C 464 149 428 188 404 213
    Q 396 221 400 209
    C 440 148 571 71 651 14
    Q 661 8 663 8
    C 601 61 462 132 410 208
    C 443 163 456 146 477 110
    C 452 144 426 144 444 114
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
