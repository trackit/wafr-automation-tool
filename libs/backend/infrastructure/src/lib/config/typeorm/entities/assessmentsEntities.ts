import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';

import {
  Assessment,
  AssessmentFileExport,
  AssessmentFileExportStatus,
  AssessmentFileExportType,
  BestPractice,
  Pillar,
  Question,
  ServiceCost,
  SeverityType,
} from '@backend/models';

@Entity('assessments')
@Index('idx_opportunity_created_at', ['opportunityCreatedAt'], {
  where: '"opportunityCreatedAt" IS NOT NULL AND "opportunityId" IS NOT NULL',
})
export class AssessmentEntity
  implements Omit<Assessment, 'organization' | 'fileExports'>
{
  @PrimaryColumn('uuid')
  id!: string;

  @Column('varchar')
  createdBy!: string;

  @Column('varchar')
  executionArn!: string;

  @Column('timestamptz', { default: () => 'now()' })
  createdAt!: Date;

  @Column('varchar')
  name!: string;

  @Column('varchar', { nullable: true })
  questionVersion?: string;

  @Column('varchar', { nullable: false, array: true, default: [] })
  regions!: string[];

  @Column('varchar', { nullable: true })
  exportRegion?: string;

  @Column('varchar')
  roleArn!: string;

  @Column('timestamptz', { nullable: true })
  finishedAt?: Date;

  @Column('varchar', { nullable: false, array: true, default: [] })
  workflows!: string[];

  @Column({ type: 'jsonb', nullable: true })
  error?: { cause: string; error: string };

  @OneToMany(() => PillarEntity, (pillar) => pillar.assessment, {
    cascade: true,
  })
  pillars!: PillarEntity[];

  @OneToMany(() => AssessmentVersionEntity, (version) => version.assessment, {
    cascade: true,
  })
  versions!: AssessmentVersionEntity[];

  @Column('int')
  latestVersionNumber!: number;

  @OneToMany(() => FileExportEntity, (fileExport) => fileExport.assessment, {
    cascade: true,
  })
  fileExports?: FileExportEntity[];

  @Column('varchar', { nullable: true })
  wafrWorkloadArn?: string;

  @Column('varchar', { nullable: true })
  opportunityId?: string;

  @Column('timestamptz', { nullable: true })
  opportunityCreatedAt?: Date;

  @OneToOne(
    () => BillingInformationEntity,
    (billingInformation) => billingInformation.assessment,
    { cascade: true, nullable: true },
  )
  billingInformation?: BillingInformationEntity;
}

@Entity('assessmentVersions')
export class AssessmentVersionEntity {
  @PrimaryColumn('uuid')
  assessmentId!: string;

  @PrimaryColumn('int')
  version!: number;

  @ManyToOne(() => AssessmentEntity, (assessment) => assessment.versions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn([{ name: 'assessmentId', referencedColumnName: 'id' }])
  assessment!: AssessmentEntity;

  @Column('varchar')
  createdBy!: string;

  @Column('timestamptz', { default: () => 'now()' })
  createdAt!: Date;

  @OneToMany(() => PillarEntity, (pillar) => pillar.assessmentVersion, {
    cascade: true,
  })
  pillars!: PillarEntity[];

  @Column('varchar', { nullable: true })
  executionArn?: string;

  @Column('timestamptz', { nullable: true })
  finishedAt?: Date;

  @Column({ type: 'jsonb', nullable: true })
  error?: { cause: string; error: string };

  @Column('varchar', { nullable: true })
  wafrWorkloadArn?: string;

  @Column('varchar', { nullable: true })
  exportRegion?: string;
}

@Entity('pillars')
export class PillarEntity implements Omit<Pillar, 'organization'> {
  @PrimaryColumn('uuid')
  assessmentId!: string;

  @PrimaryColumn('int')
  version!: number;

  @PrimaryColumn('varchar')
  id!: string;

  @ManyToOne(
    () => AssessmentVersionEntity,
    (assessmentVersion) => assessmentVersion.pillars,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn([
    { name: 'assessmentId', referencedColumnName: 'assessmentId' },
    { name: 'version', referencedColumnName: 'version' },
  ])
  assessmentVersion!: AssessmentVersionEntity;

  @ManyToOne(() => AssessmentEntity, (assessment) => assessment.pillars, {
    onDelete: 'CASCADE',
  })
  @JoinColumn([{ name: 'assessmentId', referencedColumnName: 'id' }])
  assessment!: AssessmentEntity;

  @Column('boolean', { default: false })
  disabled!: boolean;

  @Column('varchar')
  label!: string;

  @Column('varchar')
  primaryId!: string;

  @OneToMany(() => QuestionEntity, (question) => question.pillar, {
    cascade: true,
  })
  questions!: QuestionEntity[];
}

@Entity('questions')
export class QuestionEntity implements Question {
  @PrimaryColumn('uuid')
  assessmentId!: string;

  @PrimaryColumn('int')
  version!: number;

  @PrimaryColumn('varchar')
  pillarId!: string;

  @PrimaryColumn('varchar')
  id!: string;

  @ManyToOne(() => PillarEntity, (pillar) => pillar.questions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn([
    { name: 'pillarId', referencedColumnName: 'id' },
    { name: 'version', referencedColumnName: 'version' },
    { name: 'assessmentId', referencedColumnName: 'assessmentId' },
  ])
  pillar!: PillarEntity;

  @Column('boolean', { default: false })
  disabled!: boolean;

  @Column('varchar')
  label!: string;

  @Column('boolean', { default: false })
  none!: boolean;

  @Column('text', { default: '' })
  note!: string;

  @Column('varchar')
  primaryId!: string;

  @OneToMany(() => BestPracticeEntity, (bp) => bp.question, { cascade: true })
  bestPractices!: BestPracticeEntity[];
}

@Entity('bestPractices')
export class BestPracticeEntity implements Omit<BestPractice, 'results'> {
  @PrimaryColumn('uuid')
  assessmentId!: string;

  @PrimaryColumn('int')
  version!: number;

  @PrimaryColumn('varchar')
  questionId!: string;

  @PrimaryColumn('varchar')
  pillarId!: string;

  @PrimaryColumn('varchar')
  id!: string;

  @ManyToOne(() => QuestionEntity, (question) => question.bestPractices, {
    onDelete: 'CASCADE',
  })
  @JoinColumn([
    { name: 'questionId', referencedColumnName: 'id' },
    { name: 'pillarId', referencedColumnName: 'pillarId' },
    { name: 'version', referencedColumnName: 'version' },
    { name: 'assessmentId', referencedColumnName: 'assessmentId' },
  ])
  question!: QuestionEntity;

  @Column('text')
  description!: string;

  @Column('varchar')
  label!: string;

  @Column('varchar')
  primaryId!: string;

  @Column({ type: 'enum', enum: SeverityType })
  risk!: SeverityType;

  @Column('boolean', { default: false })
  checked!: boolean;
}

@Entity('fileExports')
export class FileExportEntity implements AssessmentFileExport {
  @PrimaryColumn('uuid')
  assessmentId!: string;

  @PrimaryColumn('varchar')
  id!: string;

  @Column({ type: 'enum', enum: AssessmentFileExportType })
  type!: AssessmentFileExportType;

  @ManyToOne(() => AssessmentEntity, (assessment) => assessment.fileExports, {
    onDelete: 'CASCADE',
  })
  @JoinColumn([{ name: 'assessmentId', referencedColumnName: 'id' }])
  assessment?: AssessmentEntity;

  @Column({ type: 'enum', enum: AssessmentFileExportStatus })
  status!: AssessmentFileExportStatus;

  @Column('varchar', { nullable: true })
  error?: string;

  @Column('varchar')
  versionName!: string;

  @Column('varchar', { nullable: true })
  objectKey?: string;

  @Column('timestamptz', { default: () => 'now()' })
  createdAt!: Date;
}

@Entity('billingInformation')
export class BillingInformationEntity {
  @PrimaryColumn('uuid')
  assessmentId!: string;

  @OneToOne(
    () => AssessmentEntity,
    (assessment) => assessment.billingInformation,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn([{ name: 'assessmentId', referencedColumnName: 'id' }])
  assessment!: AssessmentEntity;

  @Column('timestamptz')
  billingPeriodStartDate!: Date;

  @Column('timestamptz')
  billingPeriodEndDate!: Date;

  @Column('varchar')
  totalCost!: string;

  @Column({ type: 'jsonb', nullable: true })
  servicesCost!: ServiceCost[];
}

export const assessmentsEntities = [
  AssessmentEntity,
  PillarEntity,
  QuestionEntity,
  BestPracticeEntity,
  FileExportEntity,
  BillingInformationEntity,
  AssessmentVersionEntity,
];
