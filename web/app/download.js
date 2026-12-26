// Bound the time waiting for headers or the next bytes, not the whole transfer.
export async function download(url, size, progress, idleMs = 30000) {
  const controller = new AbortController();
  let timer;
  const reset = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), idleMs);
  };
  reset();
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const reader = response.body.getReader();
    const buffer = size == null ? [] : new Uint8Array(size);
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value.length) continue;
      reset();
      if (size == null) buffer.push(value);
      else buffer.set(value, received);
      received += value.length;
      progress?.(received);
    }
    if (size == null) return new Uint8Array(await new Blob(buffer).arrayBuffer());
    if (received !== size) throw new Error('Incomplete model');
    return buffer;
  } finally {
    clearTimeout(timer);
  }
}
