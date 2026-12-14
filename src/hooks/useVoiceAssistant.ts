"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useVoiceAssistant(onTranscript: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const isLockedRef = useRef(false);
  const audioUnlockedRef = useRef(false);
  const abortedRef = useRef(false);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== "undefined"
    ) {
      setSupported(true);
    }
  }, []);

  const stopVad = () => {
    if (vadRafRef.current !== null) {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const stopStream = () => {
    stopVad();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const transcribeAudio = async (blob: Blob) => {
    if (blob.size < 1000 || abortedRef.current) return;
    try {
      const formData = new FormData();
      formData.append("audio", blob, "recording.webm");
      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });
      if (!res.ok || abortedRef.current) {
        if (!abortedRef.current) setError("Voice transcription failed. Please try again.");
        return;
      }
      const data = (await res.json()) as { text?: string };
      if (data.text && !abortedRef.current) {
        onTranscriptRef.current(data.text);
      }
    } catch {
      setError("Could not reach transcription service.");
    }
  };

  const startListening = useCallback(async (lock = false) => {
    setError(null);
    abortedRef.current = false;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;

    // Unlock mobile audio element once on user gesture for hands-free autoplay
    if (typeof window !== "undefined" && !audioUnlockedRef.current) {
      audioUnlockedRef.current = true;
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      audioRef.current.src =
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      void audioRef.current.play().catch(() => {});
    }

    try {
      window.speechSynthesis?.cancel();
      audioRef.current?.pause();

      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        setIsLocked(lock);
        isLockedRef.current = lock;
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        stopStream();
        setIsListening(false);
        if (!abortedRef.current) {
          void transcribeAudio(blob);
        }
      };

      mediaRecorderRef.current = recorder;
      setIsLocked(lock);
      isLockedRef.current = lock;
      setIsListening(true);
      recorder.start();

      // Automatic silence detection (VAD) when in hands-free / locked mode
      if (lock && typeof AudioContext !== "undefined") {
        const ctx = new AudioContext();
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);
        let hasSpoken = false;
        let silenceStart: number | null = null;
        const RMS_THRESHOLD = 0.025;
        const SILENCE_DURATION_MS = 1200;

        const checkVolume = () => {
          if (recorder.state !== "recording") return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);

          if (rms > RMS_THRESHOLD) {
            hasSpoken = true;
            silenceStart = null;
          } else if (hasSpoken) {
            if (silenceStart === null) {
              silenceStart = Date.now();
            } else if (Date.now() - silenceStart >= SILENCE_DURATION_MS) {
              recorder.stop();
              return;
            }
          }
          vadRafRef.current = requestAnimationFrame(checkVolume);
        };
        vadRafRef.current = requestAnimationFrame(checkVolume);
      }
    } catch {
      setError("Microphone permission denied.");
      setIsListening(false);
      setIsLocked(false);
    }
  }, []);

  const stopSpeaking = useCallback((abort = false) => {
    if (abort) abortedRef.current = true;
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      if (abort) audioRef.current.src = "";
    }
    setIsSpeaking(false);
  }, []);

  const stopListening = useCallback(
    (abort = false) => {
      setIsLocked(false);
      isLockedRef.current = false;
      setIsListening(false);
      stopSpeaking(abort);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      } else {
        stopStream();
      }
    },
    [stopSpeaking]
  );

  const toggleLock = useCallback(() => {
    if (isLockedRef.current) {
      stopListening();
    } else {
      void startListening(true);
    }
  }, [startListening, stopListening]);

  const speak = useCallback(
    async (text: string) => {
      if (typeof window === "undefined" || abortedRef.current) return;
      window.speechSynthesis?.cancel();
      audioRef.current?.pause();

      const resumeIfLocked = () => {
        setIsSpeaking(false);
        if (isLockedRef.current && !abortedRef.current) {
          void startListening(true);
        }
      };

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (abortedRef.current) return;

        if (res.ok) {
          const blob = await res.blob();
          if (abortedRef.current) return;
          const url = URL.createObjectURL(blob);
          setLastAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
          const audio = audioRef.current ?? new Audio();
          audioRef.current = audio;
          audio.src = url;
          audio.onplay = () => setIsSpeaking(true);
          audio.onended = resumeIfLocked;
          audio.onerror = resumeIfLocked;
          if (!abortedRef.current) {
            await audio.play();
          }
          return;
        }
      } catch {
        // Fall back to browser speechSynthesis
      }

      if (abortedRef.current || !("speechSynthesis" in window)) {
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = resumeIfLocked;
      utterance.onerror = resumeIfLocked;
      window.speechSynthesis.speak(utterance);
    },
    [startListening]
  );

  return {
    supported,
    isListening,
    isLocked,
    isSpeaking,
    lastAudioUrl,
    error,
    startListening,
    stopListening,
    toggleLock,
    speak,
  };
}
