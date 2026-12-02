import type { BestPractice } from '../BestPractice';

export interface Question {
  bestPractices: BestPractice[];
  disabled: boolean;
  id: string;
  label: string;
  none: boolean;
  note: string;
  primaryId: string;
}

export interface QuestionBody {
  disabled?: boolean;
  none?: boolean;
  note?: string;
}
