-- CreateEnum
CREATE TYPE "DiagnosticQuestionStage" AS ENUM ('CORE', 'FOLLOW_UP');

-- AlterEnum
ALTER TYPE "DiagnosticAttemptStatus" ADD VALUE 'FOLLOW_UP_IN_PROGRESS';

-- AlterTable
ALTER TABLE "DiagnosticQuestion" ADD COLUMN     "isScored" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "patternCode" TEXT,
ADD COLUMN     "stage" "DiagnosticQuestionStage" NOT NULL DEFAULT 'CORE';

-- AlterTable
ALTER TABLE "DiagnosticSurveyAttempt" ADD COLUMN     "coreScoringResult" JSONB,
ADD COLUMN     "coreSubmittedAt" TIMESTAMPTZ(3),
ADD COLUMN     "followUpScoringResult" JSONB,
ADD COLUMN     "followUpSelectedAt" TIMESTAMPTZ(3),
ADD COLUMN     "followUpSetVersion" INTEGER,
ADD COLUMN     "selectedFollowUpCode" TEXT;
