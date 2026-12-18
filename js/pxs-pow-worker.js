"use strict";
let stopped = false;
self.onmessage = async (event) => {
  const { challenge, difficultyBits = 16 } = event.data || {};
  if (!/^[0-9a-f]{64}$/.test(challenge || "") || difficultyBits !== 16) {
    self.postMessage({ type: "error", message: "Invalid proof challenge." });
    return;
  }
  stopped = false;
  const encoder = new TextEncoder();
  const prefix = "0".repeat(Math.ceil(difficultyBits / 4));
  const started = performance.now();
  let nonce = crypto.getRandomValues(new Uint32Array(1))[0];
  let hashes = 0;
  while (!stopped && nonce < Number.MAX_SAFE_INTEGER) {
    const candidate = String(nonce);
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(challenge + ":" + candidate));
    const bytes = new Uint8Array(digest);
    let hex = "";
    for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
    hashes++;
    if (hex.startsWith(prefix)) {
      self.postMessage({
        type: "solution",
        nonce: candidate,
        hash: hex,
        hashes,
        hashrate: Math.round(hashes / Math.max(0.001, (performance.now() - started) / 1000))
      });
      return;
    }
    nonce++;
    if ((hashes & 255) === 0) {
      const elapsed = Math.max(0.001, (performance.now() - started) / 1000);
      self.postMessage({ type: "progress", hashes, hashrate: Math.round(hashes / elapsed) });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
};
self.onmessageerror = () => self.postMessage({ type: "error", message: "Mining worker message error." });
