// Offline speech recognition for "listen for scripture". Nothing is sent anywhere: a small speech model
// (downloaded once) runs on this computer through sherpa-onnx, fed by the microphone in the operator window.
import { createWriteStream, promises as fs } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import * as tar from 'tar-stream'
import unbzip2 from 'unbzip2-stream'

export type ModelId = 'standard' | 'small' | 'accent' | 'accent-lite'
export interface AsrModel {
  id: ModelId
  name: string
  note: string
  url: string
  sizeMB: number
  /** streaming: [encoder, decoder, joiner, tokens]; whisper: [encoder, decoder, tokens] */
  files: string[]
  kind: 'stream' | 'whisper'
}
const REL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/'
const VAD_URL = REL + 'silero_vad.onnx'
export const ASR_MODELS: Record<ModelId, AsrModel> = {
  accent: {
    id: 'accent',
    name: 'Accent-friendly (recommended for African / Nigerian English)',
    note: 'Whisper model trained on many accents. Waits for you to finish a sentence, then shows the match after about 1–3 seconds.',
    url: REL + 'sherpa-onnx-whisper-small.en.tar.bz2',
    sizeMB: 640,
    kind: 'whisper',
    files: ['small.en-encoder.int8.onnx', 'small.en-decoder.int8.onnx', 'small.en-tokens.txt']
  },
  'accent-lite': {
    id: 'accent-lite',
    name: 'Accent-friendly, lighter',
    note: 'Same idea, smaller and faster, a little less accurate.',
    url: REL + 'sherpa-onnx-whisper-base.en.tar.bz2',
    sizeMB: 210,
    kind: 'whisper',
    files: ['base.en-encoder.int8.onnx', 'base.en-decoder.int8.onnx', 'base.en-tokens.txt']
  },
  standard: {
    id: 'standard',
    name: 'Accurate (American English)',
    note: 'Better with hard names like Habakkuk. Needs a modern laptop.',
    url: REL + 'sherpa-onnx-streaming-zipformer-en-2023-06-26.tar.bz2',
    sizeMB: 310,
    kind: 'stream',
    files: [
      'encoder-epoch-99-avg-1-chunk-16-left-128.int8.onnx',
      'decoder-epoch-99-avg-1-chunk-16-left-128.int8.onnx',
      'joiner-epoch-99-avg-1-chunk-16-left-128.int8.onnx',
      'tokens.txt'
    ]
  },
  small: {
    id: 'small',
    name: 'Small and light',
    note: 'Smaller download, runs on older computers, makes more mistakes.',
    url: REL + 'sherpa-onnx-streaming-zipformer-en-20M-2023-02-17.tar.bz2',
    sizeMB: 128,
    kind: 'stream',
    files: ['encoder-epoch-99-avg-1.int8.onnx', 'decoder-epoch-99-avg-1.int8.onnx', 'joiner-epoch-99-avg-1.int8.onnx', 'tokens.txt']
  }
}

export interface ListenStatus {
  engine: boolean // the speech library loaded
  engineError?: string
  models: { id: ModelId; name: string; note: string; sizeMB: number; ready: boolean }[]
  running: boolean
}

type Sherpa = {
  OfflineRecognizer: new (cfg: unknown) => {
    createStream(): { acceptWaveform(w: { samples: Float32Array; sampleRate: number }): void }
    decodeAsync(s: unknown): Promise<{ text: string }>
  }
  Vad: new (cfg: unknown, bufferSeconds: number) => {
    acceptWaveform(s: Float32Array): void
    isEmpty(): boolean
    front(external?: boolean): { samples: Float32Array }
    pop(): void
    flush(): void
    clear(): void
  }
  OnlineRecognizer: new (cfg: unknown) => {
    createStream(): { acceptWaveform(w: { samples: Float32Array; sampleRate: number }): void }
    isReady(s: unknown): boolean
    decode(s: unknown): void
    getResult(s: unknown): { text: string }
    isEndpoint(s: unknown): boolean
    reset(s: unknown): void
  }
}

export class Listener {
  private sherpa: Sherpa | null = null
  private engineError: string | undefined
  private rec: InstanceType<Sherpa['OnlineRecognizer']> | null = null
  private stream: ReturnType<InstanceType<Sherpa['OnlineRecognizer']>['createStream']> | null = null
  private lastText = ''
  private off: InstanceType<Sherpa['OfflineRecognizer']> | null = null
  private vad: InstanceType<Sherpa['Vad']> | null = null
  private queue: Promise<void> = Promise.resolve()
  private gen = 0
  private downloading = false

  constructor(private modelsDir: string, private onText: (text: string, final: boolean) => void) {}

  private dir(id: ModelId): string {
    return join(this.modelsDir, `asr-${id}`)
  }

  private loadEngine(): Sherpa | null {
    if (this.sherpa || this.engineError) return this.sherpa
    try {
      // loaded lazily so the app still starts if the native part is missing on some machine
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      this.sherpa = require('sherpa-onnx-node') as Sherpa
    } catch (e) {
      this.engineError = (e as Error).message
    }
    return this.sherpa
  }

  async modelReady(id: ModelId): Promise<boolean> {
    try {
      for (const f of ASR_MODELS[id].files) await fs.access(join(this.dir(id), f))
      if (ASR_MODELS[id].kind === 'whisper') await fs.access(join(this.dir(id), 'silero_vad.onnx'))
      return true
    } catch {
      return false
    }
  }

  async status(): Promise<ListenStatus> {
    const engine = !!this.loadEngine()
    const models = await Promise.all(
      Object.values(ASR_MODELS).map(async (m) => ({ id: m.id, name: m.name, note: m.note, sizeMB: m.sizeMB, ready: await this.modelReady(m.id) }))
    )
    return { engine, engineError: this.engineError, models, running: !!this.rec || !!this.off }
  }

  /** One-time download (GitHub release), unpacked straight into the app's data folder. */
  async download(id: ModelId, fetchFn: typeof fetch, progress: (pct: number) => void): Promise<void> {
    const M = ASR_MODELS[id]
    if (this.downloading) throw new Error('Already downloading.')
    this.downloading = true
    const target = this.dir(id)
    const tmp = `${target}.part`
    try {
      await fs.rm(tmp, { recursive: true, force: true })
      await fs.mkdir(tmp, { recursive: true })
      const res = await fetchFn(M.url)
      if (!res.ok || !res.body) throw new Error(`Download failed (HTTP ${res.status}).`)
      const total = Number(res.headers.get('content-length')) || M.sizeMB * 1e6
      let got = 0
      const src = Readable.fromWeb(res.body as never)
      src.on('data', (c: Buffer) => {
        got += c.length
        progress(Math.min(99, Math.round((got / total) * 100)))
      })
      const extract = tar.extract()
      const wanted = new Set<string>(M.files)
      const saved: Promise<void>[] = []
      extract.on('entry', (header, stream, next) => {
        const base = header.name.split('/').pop() ?? ''
        if (header.type === 'file' && wanted.has(base)) {
          saved.push(pipeline(stream, createWriteStream(join(tmp, base))))
          stream.on('end', next)
        } else {
          stream.on('end', next)
          stream.resume()
        }
      })
      await pipeline(src, unbzip2(), extract)
      await Promise.all(saved)
      if (M.kind === 'whisper') {
        const v = await fetchFn(VAD_URL)
        if (!v.ok) throw new Error(`Download failed (HTTP ${v.status}).`)
        await fs.writeFile(join(tmp, 'silero_vad.onnx'), Buffer.from(await v.arrayBuffer()))
      }
      for (const f of M.files) await fs.access(join(tmp, f))
      await fs.rm(target, { recursive: true, force: true })
      await fs.rename(tmp, target)
      progress(100)
    } catch (e) {
      await fs.rm(tmp, { recursive: true, force: true })
      throw e
    } finally {
      this.downloading = false
    }
  }

  start(id: ModelId): void {
    const M = ASR_MODELS[id]
    const sherpa = this.loadEngine()
    if (!sherpa) throw new Error(`Speech engine could not load: ${this.engineError ?? 'unknown error'}`)
    if (this.rec || this.off) return
    const d = this.dir(id)
    if (M.kind === 'whisper') {
      this.off = new sherpa.OfflineRecognizer({
        featConfig: { sampleRate: 16000, featureDim: 80 },
        modelConfig: {
          whisper: { encoder: join(d, M.files[0]), decoder: join(d, M.files[1]), language: 'en', task: 'transcribe', tailPaddings: -1 },
          tokens: join(d, M.files[2]),
          numThreads: 3,
          provider: 'cpu',
          debug: 0
        }
      })
      this.vad = new sherpa.Vad(
        { sileroVad: { model: join(d, 'silero_vad.onnx'), threshold: 0.45, minSilenceDuration: 0.6, minSpeechDuration: 0.3, maxSpeechDuration: 15, windowSize: 512 }, sampleRate: 16000, numThreads: 1, debug: 0 },
        60
      )
      this.gen++
      return
    }
    this.rec = new sherpa.OnlineRecognizer({
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig: {
        transducer: {
          encoder: join(d, M.files[0]),
          decoder: join(d, M.files[1]),
          joiner: join(d, M.files[2])
        },
        tokens: join(d, M.files[3]),
        numThreads: 2,
        provider: 'cpu',
        debug: 0
      },
      decodingMethod: 'greedy_search',
      enableEndpoint: 1,
      rule1MinTrailingSilence: 2.0,
      rule2MinTrailingSilence: 0.8,
      rule3MinUtteranceLength: 18
    })
    this.stream = this.rec.createStream()
    this.lastText = ''
  }

  /** Feed microphone audio (mono floats in -1..1). */
  accept(samples: Float32Array, sampleRate = 16000): void {
    if (this.off && this.vad) {
      this.vad.acceptWaveform(samples)
      while (!this.vad.isEmpty()) {
        const seg = this.vad.front(false).samples
        this.vad.pop()
        if (seg.length < 16000 * 0.5) continue
        const gen = this.gen
        const rec = this.off
        // decode one sentence at a time, off the main thread, in order
        this.queue = this.queue.then(async () => {
          if (gen !== this.gen) return
          const st = rec.createStream()
          st.acceptWaveform({ samples: seg, sampleRate: 16000 })
          const text = (await rec.decodeAsync(st)).text.trim()
          if (text && gen === this.gen) this.onText(text, true)
        }).catch(() => undefined)
      }
      return
    }
    if (!this.rec || !this.stream) return
    this.stream.acceptWaveform({ samples, sampleRate })
    while (this.rec.isReady(this.stream)) this.rec.decode(this.stream)
    const text = this.rec.getResult(this.stream).text.trim()
    if (this.rec.isEndpoint(this.stream)) {
      if (text) this.onText(text, true)
      this.rec.reset(this.stream)
      this.lastText = ''
    } else if (text && text !== this.lastText) {
      this.lastText = text
      this.onText(text, false)
    }
  }

  stop(): void {
    this.gen++
    this.off = null
    this.vad = null
    this.rec = null
    this.stream = null
  }
}
