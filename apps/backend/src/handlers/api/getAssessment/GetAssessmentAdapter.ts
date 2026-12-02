import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { z, type ZodType } from 'zod';

import type { Assessment } from '@backend/models';
import {
  type BestPracticesFindingCounts,
  tokenGetAssessmentUseCase,
} from '@backend/useCases';
import type { operations } from '@shared/api-schema';
import { inject } from '@shared/di-container';

import { getUserFromEvent } from '../../../utils/api/getUserFromEvent/getUserFromEvent';
import { handleHttpRequest } from '../../../utils/api/handleHttpRequest';
import { parseApiEvent } from '../../../utils/api/parseApiEvent/parseApiEvent';

const GetAssessmentPathSchema = z.object({
  assessmentId: z.uuid(),
}) satisfies ZodType<operations['getAssessment']['parameters']['path']>;

const GetAssessmentQueryArgsSchema = z.object({
  version: z.coerce.number().int().optional(),
}) satisfies ZodType<operations['getAssessment']['parameters']['query']>;

export class GetAssessmentAdapter {
  private readonly useCase = inject(tokenGetAssessmentUseCase);

  public async handle(
    event: APIGatewayProxyEvent,
  ): Promise<APIGatewayProxyResult> {
    return handleHttpRequest({
      event,
      func: this.processRequest.bind(this),
      statusCode: 200,
    });
  }

  private toGetAssessmentResponse(
    assessment: Assessment,
    bestPracticesFindingsAmount: BestPracticesFindingCounts,
  ): operations['getAssessment']['responses'][200]['content']['application/json'] {
    return {
      createdAt: assessment.createdAt.toISOString(),
      createdBy: assessment.createdBy,
      pillars:
        assessment.pillars?.map((pillar) => ({
          disabled: pillar.disabled,
          id: pillar.id,
          label: pillar.label,
          questions: pillar.questions.map((question) => ({
            bestPractices: question.bestPractices.map((bestPractice) => ({
              description: bestPractice.description,
              id: bestPractice.id,
              label: bestPractice.label,
              findingAmount:
                bestPracticesFindingsAmount[pillar.id]?.[question.id]?.[
                  bestPractice.id
                ],
              risk: bestPractice.risk,
              checked: bestPractice.checked,
            })),
            disabled: question.disabled,
            id: question.id,
            label: question.label,
            none: question.none,
            note: question.note,
          })),
        })) ?? [],
      id: assessment.id,
      name: assessment.name,
      latestVersion: assessment.latestVersionNumber,
      organization: assessment.organization,
      questionVersion: assessment.questionVersion,
      regions: assessment.regions,
      exportRegion: assessment.exportRegion,
      roleArn: assessment.roleArn,
      finishedAt: assessment.finishedAt?.toISOString(),
      workflows: assessment.workflows,
      error: assessment.error,
      wafrWorkloadArn: assessment.wafrWorkloadArn,
      opportunityId: assessment.opportunityId,
      billingInformation: assessment.billingInformation
        ? {
            ...assessment.billingInformation,
            billingPeriodStartDate:
              assessment.billingInformation.billingPeriodStartDate.toISOString(),
            billingPeriodEndDate:
              assessment.billingInformation.billingPeriodEndDate.toISOString(),
          }
        : undefined,
    };
  }

  private async processRequest(
    event: APIGatewayProxyEvent,
  ): Promise<
    operations['getAssessment']['responses'][200]['content']['application/json']
  > {
    const { pathParameters, queryStringParameters } = parseApiEvent(event, {
      pathSchema: GetAssessmentPathSchema,
      querySchema: GetAssessmentQueryArgsSchema,
    });
    const { assessmentId } = pathParameters;

    const user = getUserFromEvent(event);

    const { assessment, bestPracticesFindingsAmount } =
      await this.useCase.getAssessment({
        organizationDomain: user.organizationDomain,
        assessmentId,
        version: queryStringParameters?.version,
      });

    return this.toGetAssessmentResponse(
      assessment,
      bestPracticesFindingsAmount,
    );
  }
}
