// Microphone capture for "listen for scripture": mono 16 kHz audio is sent to the main process in ~0.25 s pieces.
export class Mic {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private node: ScriptProcessorNode | null = null

  async start(deviceId: string | undefined, onLevel: (v: number) => void, sink: (s: Float32Array) => void = (s) => window.lumina.listenAudio(s)): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true
      }
    })
    this.ctx = new AudioContext({ sampleRate: 16000 })
    const src = this.ctx.createMediaStreamSource(this.stream)
    this.node = this.ctx.createScriptProcessor(4096, 1, 1)
    this.node.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0)
      let sum = 0
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i]
      onLevel(Math.min(1, Math.sqrt(sum / input.length) * 6))
      sink(new Float32Array(input)) // copy: the browser reuses its buffer
    }
    const mute = this.ctx.createGain()
    mute.gain.value = 0
    src.connect(this.node)
    this.node.connect(mute)
    mute.connect(this.ctx.destination)
  }

  stop(): void {
    this.node?.disconnect()
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.node = null
    this.stream = null
    this.ctx = null
  }
}

/** Microphones and USB audio inputs. Names only appear after the first permission, so ask once. */
export async function listInputs(): Promise<MediaDeviceInfo[]> {
  try {
    const probe = await navigator.mediaDevices.getUserMedia({ audio: true })
    probe.getTracks().forEach((t) => t.stop())
  } catch {
    /* permission refused: the list may come back without names */
  }
  return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput')
}
