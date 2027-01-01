export type Exercise =
  | { kind: 'choice'; prompt: string; options: string[]; answer: number; explanation: string }
  | { kind: 'write'; prompt: string; answer: string; strictAccent?: boolean; explanation: string }
  | { kind: 'order'; prompt: string; words: string[]; answer: string; explanation: string }

export interface Lesson { id: string; title: string; goal: string; exercises: Exercise[] }
export interface Unit { id: string; title: string; description: string; lessons: Lesson[] }

export const mc = (prompt: string, options: string[], answer: number, explanation: string): Exercise =>
  ({ kind: 'choice', prompt, options, answer, explanation })
export const wr = (prompt: string, answer: string, explanation: string, strictAccent = true): Exercise =>
  ({ kind: 'write', prompt, answer, explanation, strictAccent })
export const ord = (prompt: string, words: string[], answer: string, explanation: string): Exercise =>
  ({ kind: 'order', prompt, words, answer, explanation })
