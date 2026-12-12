const FRAME_SECONDS = 0.256;

class MemverseVoiceCapture extends AudioWorkletProcessor {
    constructor() {
        super();
        this.frameSize = Math.round(sampleRate * FRAME_SECONDS);
        this.frame = new Float32Array(this.frameSize);
        this.frameLength = 0;
        this.port.onmessage = event => {
            if (event.data?.type !== "flush")
                return;

            if (this.frameLength > 0) {
                const samples = this.frame.slice(0, this.frameLength);
                this.port.postMessage({ type: "audio", samples }, [samples.buffer]);
                this.frame = new Float32Array(this.frameSize);
                this.frameLength = 0;
            }
            this.port.postMessage({ type: "flushed" });
        };
    }

    process(inputs, outputs) {
        const output = outputs[0]?.[0];
        output?.fill(0);

        const input = inputs[0]?.[0];
        if (!input)
            return true;

        let offset = 0;
        while (offset < input.length) {
            const length = Math.min(input.length - offset, this.frameSize - this.frameLength);
            this.frame.set(input.subarray(offset, offset + length), this.frameLength);
            this.frameLength += length;
            offset += length;

            if (this.frameLength === this.frameSize) {
                const samples = this.frame;
                this.frame = new Float32Array(this.frameSize);
                this.frameLength = 0;
                this.port.postMessage({ type: "audio", samples }, [samples.buffer]);
            }
        }

        return true;
    }
}

registerProcessor("memverse-voice-capture", MemverseVoiceCapture);
