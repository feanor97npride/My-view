export type SpeechRate = 1 | 1.25 | 1.5 | 2;

export type SpeechState = {
  active: boolean;
  paused: boolean;
  preparing: boolean;
  title: string;
  chunkIndex: number;
  chunkTotal: number;
  rate: SpeechRate;
};

const RATE_STORAGE_KEY = "myview:speech-rate";

function readInitialRate(): SpeechRate {
  if (typeof window === "undefined") return 1;
  try {
    const raw = Number(localStorage.getItem(RATE_STORAGE_KEY));
    if (raw === 1 || raw === 1.25 || raw === 1.5 || raw === 2) return raw;
  } catch {
    // ignore storage errors
  }
  return 1;
}

let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let speechSeq = 0;
let currentRate: SpeechRate = readInitialRate();

let state: SpeechState = {
  active: false,
  paused: false,
  preparing: false,
  title: "",
  chunkIndex: 0,
  chunkTotal: 0,
  rate: currentRate,
};

const listeners = new Set<() => void>();
const audioCache = new Map<string, Blob>();
const inflightCache = new Map<string, Promise<Blob | null>>();
const MAX_CACHE_ITEMS = 30;

function emit(patch: Partial<SpeechState>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

export function getSpeechState(): SpeechState {
  return state;
}

export function subscribeSpeech(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setSpeechRate(rate: SpeechRate): void {
  currentRate = rate;
  try {
    localStorage.setItem(RATE_STORAGE_KEY, String(rate));
  } catch {
    // ignore storage errors
  }
  if (currentAudio) {
    currentAudio.playbackRate = rate;
  }
  emit({ rate });
}

export function seekSpeech(deltaSeconds: number): void {
  if (!currentAudio || !Number.isFinite(currentAudio.duration)) return;
  const next = Math.max(0, Math.min(currentAudio.duration - 0.1, currentAudio.currentTime + deltaSeconds));
  currentAudio.currentTime = next;
}

export function togglePauseSpeech(): void {
  if (!state.active) return;
  if (currentAudio) {
    if (currentAudio.paused) {
      void currentAudio.play();
      emit({ paused: false });
    } else {
      currentAudio.pause();
      emit({ paused: true });
    }
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      emit({ paused: false });
    } else {
      window.speechSynthesis.pause();
      emit({ paused: true });
    }
  }
}

export function canSpeak(): boolean {
  return typeof window !== "undefined";
}

export function stopSpeaking(): void {
  speechSeq++;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (state.active || state.preparing || state.paused) {
    emit({ active: false, paused: false, preparing: false, title: "", chunkIndex: 0, chunkTotal: 0 });
  }
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/&/g, " e ")
    .replace(/[#*_`~>•<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitLongPiece(piece: string, maxLen: number): string[] {
  if (piece.length <= maxLen) return [piece];
  const out: string[] = [];
  let rest = piece;
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf(", ", maxLen);
    if (cut < maxLen * 0.4) cut = rest.lastIndexOf(" ", maxLen);
    if (cut < maxLen * 0.3) cut = maxLen;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).replace(/^,\s*/, "").trim();
  }
  if (rest) out.push(rest);
  return out;
}

// Splits text so the first chunk is short (fast start) and subsequent chunks stay under 450 chars for reliable Neural TTS.
function splitSpeechChunks(text: string): string[] {
  const rawSentences = text
    .split(/(?<=[.!?;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentences = rawSentences.flatMap((s) => splitLongPiece(s, 420));
  if (sentences.length <= 1) return splitLongPiece(text, 420);

  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    const targetMax = chunks.length === 0 ? 160 : 420;
    if (!current) {
      current = s;
    } else if (current.length + 1 + s.length <= targetMax) {
      current = `${current} ${s}`;
    } else {
      chunks.push(current);
      current = s;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function rememberAudio(key: string, blob: Blob) {
  if (audioCache.size >= MAX_CACHE_ITEMS) {
    const oldest = audioCache.keys().next().value;
    if (oldest !== undefined) audioCache.delete(oldest);
  }
  audioCache.set(key, blob);
}

function fetchTtsBlob(chunk: string): Promise<Blob | null> {
  const cached = audioCache.get(chunk);
  if (cached) return Promise.resolve(cached);
  const inflight = inflightCache.get(chunk);
  if (inflight) return inflight;

  const p = (async () => {
    try {
      const delays = [0, 350, 900];
      for (let attempt = 0; attempt < delays.length; attempt++) {
        if (delays[attempt] > 0) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
        }
        try {
          const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: chunk }),
          });
          if (res.status === 200 && res.headers.get("content-type")?.includes("audio")) {
            const blob = await res.blob();
            if (blob.size > 0) {
              rememberAudio(chunk, blob);
              return blob;
            }
          }
          // 400/401/429 won't succeed on retry
          if (res.status === 400 || res.status === 401 || res.status === 429) return null;
        } catch {
          // retry on transient network error
        }
      }
      return null;
    } finally {
      inflightCache.delete(chunk);
    }
  })();

  inflightCache.set(chunk, p);
  return p;
}

export function prefetchSpeech(text: string): void {
  if (!canSpeak()) return;
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return;
  const first = splitSpeechChunks(cleaned)[0];
  if (first && !audioCache.has(first)) {
    void fetchTtsBlob(first);
  }
}

function pickPtBrVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const ptBr = voices.filter((v) => v.lang.toLowerCase().startsWith("pt-br"));
  return (
    ptBr.find((v) => /google|natural|neural|francisca|maria|antonio|luciana/i.test(v.name)) ??
    ptBr[0] ??
    voices.find((v) => v.lang.toLowerCase().startsWith("pt")) ??
    null
  );
}

function speakBrowser(
  cleaned: string,
  seq: number,
  opts?: { title?: string; onStart?: () => void; onReady?: () => void; onEnd?: () => void },
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    emit({ active: false, paused: false, preparing: false });
    opts?.onEnd?.();
    return false;
  }
  if (seq !== speechSeq) return false;
  const utter = new SpeechSynthesisUtterance(cleaned);
  utter.lang = "pt-BR";
  utter.rate = currentRate;
  utter.pitch = 1;
  const voice = pickPtBrVoice();
  if (voice) utter.voice = voice;
  utter.onstart = () => {
    if (seq === speechSeq) {
      emit({ active: true, paused: false, preparing: false });
      opts?.onReady?.();
      opts?.onStart?.();
    }
  };
  utter.onend = () => {
    if (seq === speechSeq) {
      emit({ active: false, paused: false, preparing: false, title: "", chunkIndex: 0, chunkTotal: 0 });
      opts?.onEnd?.();
    }
  };
  utter.onerror = () => {
    if (seq === speechSeq) {
      emit({ active: false, paused: false, preparing: false, title: "", chunkIndex: 0, chunkTotal: 0 });
      opts?.onEnd?.();
    }
  };
  window.speechSynthesis.speak(utter);
  return true;
}

function playBlob(blob: Blob, seq: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (seq !== speechSeq) {
      resolve(false);
      return;
    }
    const url = URL.createObjectURL(blob);
    currentUrl = url;
    const audio = new Audio(url);
    audio.playbackRate = currentRate;
    currentAudio = audio;
    const cleanup = (ok: boolean) => {
      if (currentUrl === url) {
        URL.revokeObjectURL(url);
        currentUrl = null;
      }
      if (currentAudio === audio) {
        currentAudio = null;
      }
      resolve(ok);
    };
    audio.onended = () => cleanup(true);
    audio.onerror = () => cleanup(false);
    audio.play().catch(() => cleanup(false));
  });
}

export function speakPtBr(
  text: string,
  opts?: { title?: string; onStart?: () => void; onReady?: () => void; onEnd?: () => void },
): boolean {
  if (!canSpeak()) return false;
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;
  stopSpeaking();
  const seq = speechSeq;
  const chunks = splitSpeechChunks(cleaned);
  const label = opts?.title?.trim() || cleaned.slice(0, 56);

  emit({
    active: true,
    paused: false,
    preparing: true,
    title: label,
    chunkIndex: 1,
    chunkTotal: chunks.length,
    rate: currentRate,
  });
  opts?.onStart?.();

  void (async () => {
    let nextPromise = fetchTtsBlob(chunks[0]);
    for (let i = 0; i < chunks.length; i++) {
      if (seq !== speechSeq) return;
      emit({ chunkIndex: i + 1, chunkTotal: chunks.length });
      const blob = await nextPromise;
      if (seq !== speechSeq) return;

      // Prefetch next chunk in parallel while current chunk plays
      if (i + 1 < chunks.length) {
        nextPromise = fetchTtsBlob(chunks[i + 1]);
      }

      if (!blob) {
        // If chunk 0 itself failed completely (TTS unavailable), fall back to browser speech.
        if (i === 0) {
          const remaining = chunks.slice(i).join(" ");
          speakBrowser(remaining, seq, opts);
          return;
        }
        // Mid-newsletter: try splitting this chunk into smaller pieces with Neural TTS so we keep the same natural voice!
        const subPieces = splitLongPiece(chunks[i], 180);
        for (const sub of subPieces) {
          if (seq !== speechSeq) return;
          const subBlob = await fetchTtsBlob(sub);
          if (seq !== speechSeq) return;
          if (subBlob) {
            await playBlob(subBlob, seq);
          }
        }
        continue;
      }

      if (i === 0) {
        emit({ preparing: false, paused: false });
        opts?.onReady?.();
      }
      const played = await playBlob(blob, seq);
      if (seq !== speechSeq) return;
      if (!played && i === 0) {
        const remaining = chunks.slice(i).join(" ");
        speakBrowser(remaining, seq, opts);
        return;
      }
    }
    if (seq === speechSeq) {
      emit({ active: false, paused: false, preparing: false, title: "", chunkIndex: 0, chunkTotal: 0 });
      opts?.onEnd?.();
    }
  })();

  return true;
}
