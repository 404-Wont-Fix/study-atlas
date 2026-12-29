import type { Exam, Question } from "./exam";

type Listener = () => void;

let current: Exam | undefined;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

export const examStore = {
  get(): Exam | undefined {
    return current;
  },
  set(model: Exam | undefined) {
    current = model;
    emit();
  },
  patch(question: Question) {
    if (!current) return;
    current = {
      ...current,
      questions: current.questions.map((old) =>
        old.i === question.i ? question : old,
      ),
    };
    emit();
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
