export function preventRatingInput(element) {
    element.addEventListener("keydown", event => {
        if (element.dataset.ratingEnabled === "true" && /^[1-5]$/.test(event.key))
            event.preventDefault();
    });
}

export function scrollToBottom(element) {
    element.scrollTop = element.scrollHeight;
}

const speech = new URL("../speech/", import.meta.url);
let speechModel;
let commonWords;
let activeVoice;

function loadSpeech() {
    speechModel ??= (async () => {
        await import(new URL("vosk.js", speech).href);
        // Vosk caches by URL in IndexedDB; change the fragment when replacing the model.
        const model = new globalThis.Vosk.Model(new URL("vosk-model-small-en-us-0.15.tar.gz#bible-v1", speech).href, -2);
        await new Promise((resolve, reject) => {
            model.on("load", message => message.result ? resolve() : reject(new Error("Model failed to load.")));
            model.on("error", message => reject(new Error(message.error)));
        });
        return model;
    })().catch(error => {
        speechModel = null;
        throw error;
    });
    commonWords ??= fetch(new URL("common-words.txt", speech)).then(response => response.text());
    return Promise.all([speechModel, commonWords]);
}

function grammar(vocabulary, words) {
    return JSON.stringify([...new Set([...vocabulary, ...words.trim().split(" "), "[unk]"])]);
}

export async function startVoiceInput(callback, vocabulary) {
    stopVoiceInput();
    const voice = activeVoice = { updates: [] };
    try {
        const [model, words] = await loadSpeech();
        voice.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        try {
            voice.context = new AudioContext({ sampleRate: 16000 });
        } catch {
            voice.context = new AudioContext();
        }
        await voice.context.audioWorklet.addModule(new URL("../js/voice-processor.js", import.meta.url));
        if (activeVoice !== voice) {
            release(voice);
            return null;
        }

        const recognizer = voice.recognizer = new model.KaldiRecognizer(voice.context.sampleRate, grammar(vocabulary, words));
        const send = (text, isFinal) => {
            const update = { text: text ?? "", isFinal };
            // Replace pending partials, but keep finals so each utterance resets the word cursor.
            if (voice.updates.at(-1)?.isFinal === false)
                voice.updates[voice.updates.length - 1] = update;
            else
                voice.updates.push(update);
            voice.sending ??= (async () => {
                while (activeVoice === voice && voice.updates.length > 0) {
                    const { text, isFinal } = voice.updates.shift();
                    await callback.invokeMethodAsync("ReceiveVoiceInput", text, isFinal).catch(console.error);
                }
                voice.sending = null;
            })();
        };
        recognizer.on("result", event => send(event.result?.text?.trim(), true));
        recognizer.on("partialresult", event => send(event.result?.partial?.trim(), false));
        voice.processor = new AudioWorkletNode(voice.context, "memverse-voice-capture");
        voice.processor.port.onmessage = event => {
            if (event.data?.type === "audio")
                recognizer.acceptWaveformFloat(event.data.samples, voice.context.sampleRate);
        };
        voice.context.createMediaStreamSource(voice.stream).connect(voice.processor);
        voice.processor.connect(voice.context.destination);
        return null;
    } catch (error) {
        console.error("Voice input failed.", error);
        release(voice);
        if (activeVoice !== voice)
            return null;
        activeVoice = null;
        return error?.name === "NotAllowedError" ? "Allow microphone access, or type." : "Voice input failed. Try again or type.";
    }
}

export function stopVoiceInput() {
    release(activeVoice);
    activeVoice = null;
}

function release(voice) {
    voice?.stream?.getTracks().forEach(track => track.stop());
    voice?.processor?.disconnect();
    voice?.context?.close().catch(() => { });
    voice?.recognizer?.remove();
}