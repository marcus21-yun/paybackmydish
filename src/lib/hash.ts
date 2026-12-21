/** 촬영 파일 바이트의 SHA-256 → 64자 hex (Web Crypto) */
export async function sha256Hex(blob: Blob): Promise<string> {
  if (!crypto.subtle) throw new Error('SHA-256 계산을 위해 HTTPS 연결이 필요합니다');
  const buf = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
