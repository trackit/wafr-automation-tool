import { type operations } from '@shared/api-schema';

import { apiClient } from './client';

export const updateQuestion = async ({
  assessmentId,
  pillarId,
  questionId,
  none,
  disabled,
  note,
}: {
  assessmentId: string;
  pillarId: string;
  questionId: string;
  none?: boolean;
  disabled?: boolean;
  note?: string;
}): Promise<operations['updateQuestion']['responses']['200']['content']> => {
  return apiClient.put(
    `/assessments/${assessmentId}/pillars/${pillarId}/questions/${questionId}`,
    {
      none,
      disabled,
      note,
    },
  );
};
