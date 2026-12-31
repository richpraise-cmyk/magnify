// Optional online listening: the microphone is streamed to Deepgram (Nova-3) and the text that comes back
// goes through the same scripture matching as the offline engine. Needs internet and a Deepgram API key.
export interface DeepgramHandle { stop(): void }

const KEYTERMS = ['Habakkuk', 'Zephaniah', 'Haggai', 'Obadiah', 'Philemon', 'Thessalonians', 'Corinthians', 'Colossians', 'Ephesians', 'Galatians', 'Deuteronomy', 'Leviticus', 'Ecclesiastes', 'Lamentations', 'Nehemiah', 'Selah']

export function deepgramUrl(base = 'wss://api.deepgram.com'): string {
  const q = ['model=nova-3', 'language=en', 'encoding=linear16', 'sample_rate=16000', 'channels=1', 'interim_results=true', 'smart_format=true', 'punctuate=true', 'endpointing=400', ...KEYTERMS.map((k) => `keyterm=${k}`)]
  return `${base}/v1/listen?${q.join('&')}`
}

/** Open the stream. Resolves once Deepgram has accepted the connection. */
export function openDeepgram(
  key: string,
  onText: (text: string, final: boolean) => void,
  onDown: (why: string) => void,
  base?: string
): Promise<{ send(pcm: Float32Array): void; stop(): void }> {
  return new Promise((resolve, reject) => {
    let opened = false
    let closedByUs = false
    const ws = new WebSocket(deepgramUrl(base), ['token', key])
    ws.binaryType = 'arraybuffer'
    const timer = setTimeout(() => { if (!opened) { ws.close(); reject(new Error('Deepgram did not answer. Check the internet connection.')) } }, 10_000)
    ws.onopen = () => {
      opened = true
      clearTimeout(timer)
      resolve({
        send(pcm) {
          if (ws.readyState !== WebSocket.OPEN) return
          const out = new Int16Array(pcm.length)
          for (let i = 0; i < pcm.length; i++) out[i] = Math.max(-1, Math.min(1, pcm[i])) * 0x7fff
          ws.send(out.buffer)
        },
        stop() {
          closedByUs = true
          try { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'CloseStream' })) } catch { /* closing anyway */ }
          ws.close()
        }
      })
    }
    ws.onmessage = (e) => {
      try {
        const m = JSON.parse(String(e.data))
        if (m.type !== 'Results') return
        const t = String(m.channel?.alternatives?.[0]?.transcript ?? '').trim()
        if (t) onText(t, !!m.is_final)
      } catch { /* ignore malformed packets */ }
    }
    ws.onerror = () => { if (!opened) { clearTimeout(timer); reject(new Error('Deepgram refused the connection. Check the API key and the internet connection.')) } }
    ws.onclose = () => { if (opened && !closedByUs) onDown('The online connection dropped.') }
  })
}
