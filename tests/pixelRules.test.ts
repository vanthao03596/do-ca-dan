import { expect, test } from 'vitest'

const sources = import.meta.glob<string>(
  ['../src/scenes/Game.ts', '../src/view/*.ts'], { query: '?raw', import: 'default', eager: true },
)
const files = Object.entries(sources)

/** Anything that would scale, turn, fade or smooth a picture, or draw a shape that is not a rectangle. */
const BANNED = /\.setScale\(|\bscale:|\.setRotation\(|\.setAngle\(|\b(rotation|angle|alpha):|\.setAlpha\(|\.add\.text\(|fill(Circle|RoundedRect|Triangle|Points)|stroke\w+\(|lineStyle|lineBetween|setRounded|enableFilters|fillStyle\([^)]*,/

test('reads the sources', () => {
  expect(files.map(([name]) => name)).toEqual(expect.arrayContaining(['../src/scenes/Game.ts', '../src/view/HudView.ts']))
})

test.each(files)('%s keeps to the pixel grid', (_name, source) => {
  expect(source.split('\n').filter((line) => BANNED.test(line))).toEqual([])
})

test('colours come from the palette, except the two tints of the customers behind', () => {
  const literals = files
    .filter(([name]) => name.includes('/view/') && !name.endsWith('/draw.ts'))
    .flatMap(([, source]) => source.match(/\b0x[0-9a-f]+/gi) ?? [])
  expect(literals.sort()).toEqual(['0x9a9298', '0xc8c0b8'])
})
