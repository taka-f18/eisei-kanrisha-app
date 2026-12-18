import rawQuestionsData from './questions.json';
import type { Question } from '../types/exam';
import { validateQuestionEntry } from '../utils/storage';

function loadBuiltinQuestions(): Question[] {
  const rawList = Array.isArray(rawQuestionsData?.questions)
    ? rawQuestionsData.questions
    : [];
  const validated: Question[] = [];
  for (const item of rawList) {
    const res = validateQuestionEntry(item, 'builtin');
    if (res.question) {
      validated.push(res.question);
    }
  }
  return validated;
}

export const BUILTIN_QUESTIONS: Question[] = loadBuiltinQuestions();
