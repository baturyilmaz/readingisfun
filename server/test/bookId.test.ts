import assert from 'node:assert/strict'
import { test } from 'node:test'
import { slugify } from '../src/parse/epubParser.js'

const titleCases = [
  ['Hello World', 'hello-world'],
  ['1984', '1984'],
  ['可能性的艺术', '可能性的艺术'],
  ['日本語の本', '日本語の本'],
  ['한국어 책', '한국어-책'],
  ['كتاب عربي', 'كتاب-عربي'],
  ['قُرْآن', 'قُرْآن'],
  ['?! Notes — 日本語 !!!', 'notes-日本語'],
]

for (const [title, expectedId] of titleCases) {
  test(`slugify preserves letters and numbers in ${title}`, () => {
    assert.equal(slugify(title), expectedId)
  })
}

test('slugify uses the same ID for canonically equivalent titles', () => {
  assert.equal(slugify('Cafe\u0301 Español'), 'café-español')
  assert.equal(slugify('Café Español'), 'café-español')
})

test('slugify uses a deterministic SHA-256 prefix for titles without slug characters', () => {
  assert.equal(slugify('!!!'), 'e84c538e7fe25073')
  assert.equal(slugify('😀😀'), '91ad485bf369a67f')
})

test('slugify limits IDs to 80 UTF-16 code units and trims a trailing separator', () => {
  assert.equal(slugify('a'.repeat(81)), 'a'.repeat(80))
  assert.equal(slugify('a'.repeat(79) + ' b'), 'a'.repeat(79))
})

test('slugify removes a character split at the boundary and the preceding separator', () => {
  const prefix = 'a'.repeat(78)
  assert.equal(slugify(prefix + ' 𠮷'), prefix)
  assert.equal(slugify('𠮷'.repeat(41)), '𠮷'.repeat(40))
})
