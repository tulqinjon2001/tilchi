-- CreateTable
CREATE TABLE "DrillRun" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "correct" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,

    CONSTRAINT "DrillRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DrillRun_learnerId_day_idx" ON "DrillRun"("learnerId", "day");

-- AddForeignKey
ALTER TABLE "DrillRun" ADD CONSTRAINT "DrillRun_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "LanguageLearner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

