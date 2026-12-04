/** Huella de un fichero: SHA-1 en hexadecimal, 10 caracteres. La misma que `fileHash` de `scripts/lib/offline-packs.mjs`. */
export async function contentHash(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 10)
}
