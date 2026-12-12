import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { computeSha256 } from '../src/api/fileHash.js'

for (const size of [0, 127, 4 * 1024 ** 2, 8 * 1024 ** 2 + 1]) {
  test('SHA-256 for ' + size + ' bytes', async () => {
    const data = Buffer.alloc(size, 42)
    if (size) data[size - 1] = 31
    const file = new Blob([data])
    if (size > 4 * 1024 ** 2) {
      file.arrayBuffer = () => assert.fail('large files must be read in slices')
    }
    assert.equal(await computeSha256(file), createHash('sha256').update(data).digest('hex'))
  })
}
