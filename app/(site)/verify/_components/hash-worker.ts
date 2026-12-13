/// <reference lib="webworker" />

/**
 * SHA-256 在 Worker 里算：几十 MB 的冻结产物会阻塞主线程，
 * 拖动与动效会明显掉帧。
 *
 * crypto.subtle.digest 不支持流式，所以超过上限的文件直接拒绝，
 * 而不是把它整个读进内存。
 */

export interface HashRequest {
  id: number;
  buffer: ArrayBuffer;
}

export interface HashResponse {
  id: number;
  sha256?: string;
  error?: 'too-large';
}

const MAX_BYTES = 64 * 1024 * 1024;

self.onmessage = (event: MessageEvent<HashRequest>): void => {
  const { id, buffer } = event.data;

  if (buffer.byteLength > MAX_BYTES) {
    const failure: HashResponse = { id, error: 'too-large' };
    self.postMessage(failure);
    return;
  }

  void crypto.subtle.digest('SHA-256', buffer).then((digest) => {
    const hex = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    const response: HashResponse = { id, sha256: hex };
    self.postMessage(response);
  });
};
