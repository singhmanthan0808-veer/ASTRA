-- AlterTable
ALTER TABLE "DiagnosticAnswer" ADD COLUMN     "scorePoints" INTEGER,
ADD COLUMN     "signalCode" TEXT;

-- AlterTable
ALTER TABLE "DiagnosticOption" ADD COLUMN     "scorePoints" INTEGER,
ADD COLUMN     "signalCode" TEXT;
