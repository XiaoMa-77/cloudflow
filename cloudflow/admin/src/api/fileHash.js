const BLOCK_SIZE = 4 * 1024 * 1024

function toHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

// Bound memory use even for multi-GB uploads or browsers without Web Crypto.
export async function computeSha256(file) {
  if (file.size <= BLOCK_SIZE && globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    return toHex(new Uint8Array(digest))
  }
  const { sha256 } = await import('@noble/hashes/sha2.js')
  const hash = sha256.create()
  for (let start = 0; start < file.size; start += BLOCK_SIZE) {
    const buffer = await file.slice(start, start + BLOCK_SIZE).arrayBuffer()
    hash.update(new Uint8Array(buffer))
  }
  return toHex(hash.digest())
}
