export interface SpeechRecognitionAlternativeLike {
  transcript: string
}

export type SpeechRecognitionResultLike = ArrayLike<SpeechRecognitionAlternativeLike>

export interface SpeechRecognitionResultEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>
}

export interface SpeechRecognitionErrorEventLike extends Event {
  error: string
}

export interface BrowserSpeechRecognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

export interface BrowserSpeechWindow extends Window {
  SpeechRecognition?: new () => BrowserSpeechRecognition
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition
}
