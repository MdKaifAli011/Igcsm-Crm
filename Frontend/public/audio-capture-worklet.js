class IgcsmPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 24000;
    this.chunkSize = 6000;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
    this.samples = new Float32Array(this.chunkSize);
    this.offset = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;

    for (let index = 0; index < input.length; index += 1) {
      this.sum += input[index];
      this.count += 1;
      this.phase += this.targetRate;
      if (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        this.samples[this.offset] = this.sum / this.count;
        this.offset += 1;
        this.sum = 0;
        this.count = 0;
        if (this.offset === this.chunkSize) {
          const chunk = this.samples;
          this.samples = new Float32Array(this.chunkSize);
          this.offset = 0;
          this.port.postMessage(chunk.buffer, [chunk.buffer]);
        }
      }
    }
    return true;
  }
}

registerProcessor("igcsm-pcm-capture", IgcsmPcmCaptureProcessor);
