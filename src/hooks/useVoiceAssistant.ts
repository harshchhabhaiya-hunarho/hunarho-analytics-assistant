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
  const chunksRef = useRef<Blob[]>([]);
  const isLockedRef = useRef(false);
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

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const transcribeAudio = async (blob: Blob) => {
    if (blob.size < 1000) return;
    try {
      const formData = new FormData();
      formData.append("audio", blob, "recording.webm");
      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        setError("Voice transcription failed. Please try again.");
        return;
      }
      const data = (await res.json()) as { text?: string };
      if (data.text) {
        onTranscriptRef.current(data.text);
      }
    } catch {
      setError("Could not reach transcription service.");
    }
  };

  const startListening = useCallback(async (lock = false) => {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;

    try {
      window.speechSynthesis?.cancel();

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
        void transcribeAudio(blob);
      };

      mediaRecorderRef.current = recorder;
      setIsLocked(lock);
      isLockedRef.current = lock;
      setIsListening(true);
      recorder.start();
    } catch {
      setError("Microphone permission denied.");
      setIsListening(false);
      setIsLocked(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    setIsLocked(false);
    isLockedRef.current = false;
    setIsListening(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    } else {
      stopStream();
    }
  }, []);

  const toggleLock = useCallback(() => {
    if (isLockedRef.current) {
      stopListening();
    } else {
      void startListening(true);
    }
  }, [startListening, stopListening]);

  const speak = useCallback(async (text: string) => {
    if (typeof window === "undefined") return;
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        setLastAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onplay = () => setIsSpeaking(true);
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => setIsSpeaking(false);
        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser speechSynthesis
    }

    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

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
