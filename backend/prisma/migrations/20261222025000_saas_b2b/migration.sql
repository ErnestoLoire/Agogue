-- CreateEnum
CREATE TYPE "SaasSubscriptionEventType" AS ENUM ('PLAN_ASSIGNED', 'STATUS_CHANGED', 'PAYMENT_RECORDED', 'RENEWED', 'BONUS_DAYS_GRANTED');

-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "saas_plan_id" TEXT,
ADD COLUMN     "subscriptionStartedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "saas_plans" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saas_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saas_billing_config" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "alias" TEXT NOT NULL,
    "cbu" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "updated_by_user_id" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saas_billing_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saas_payments" (
    "id" TEXT NOT NULL,
    "gym_id" TEXT NOT NULL,
    "saas_plan_id" TEXT NOT NULL,
    "plan_name" TEXT NOT NULL,
    "plan_duration_days" INTEGER NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "paid_at" TIMESTAMP(3) NOT NULL,
    "transfer_reference" TEXT NOT NULL,
    "note" TEXT,
    "recorded_by_user_id" TEXT NOT NULL,
    "applied_at" TIMESTAMP(3),
    "period_started_at" TIMESTAMP(3),
    "period_ends_at" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saas_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saas_subscription_events" (
    "id" TEXT NOT NULL,
    "gym_id" TEXT NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "event_type" "SaasSubscriptionEventType" NOT NULL,
    "previous_plan_id" TEXT,
    "new_plan_id" TEXT,
    "previous_status" "GymSubscriptionStatus",
    "new_status" "GymSubscriptionStatus",
    "saas_payment_id" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saas_subscription_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "saas_plans_name_key" ON "saas_plans"("name");

-- CreateIndex
CREATE UNIQUE INDEX "saas_payments_transfer_reference_key" ON "saas_payments"("transfer_reference");

-- CreateIndex
CREATE INDEX "saas_payments_gym_id_paid_at_idx" ON "saas_payments"("gym_id", "paid_at");

-- CreateIndex
CREATE INDEX "saas_payments_gym_id_applied_at_idx" ON "saas_payments"("gym_id", "applied_at");

-- CreateIndex
CREATE INDEX "saas_subscription_events_gym_id_createdAt_idx" ON "saas_subscription_events"("gym_id", "createdAt");

-- CreateIndex
CREATE INDEX "saas_subscription_events_saas_payment_id_idx" ON "saas_subscription_events"("saas_payment_id");

-- CreateIndex
CREATE INDEX "Gym_saas_plan_id_idx" ON "Gym"("saas_plan_id");

-- AddForeignKey
ALTER TABLE "Gym" ADD CONSTRAINT "Gym_saas_plan_id_fkey" FOREIGN KEY ("saas_plan_id") REFERENCES "saas_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_billing_config" ADD CONSTRAINT "saas_billing_config_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_payments" ADD CONSTRAINT "saas_payments_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_payments" ADD CONSTRAINT "saas_payments_saas_plan_id_fkey" FOREIGN KEY ("saas_plan_id") REFERENCES "saas_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_payments" ADD CONSTRAINT "saas_payments_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_subscription_events" ADD CONSTRAINT "saas_subscription_events_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_subscription_events" ADD CONSTRAINT "saas_subscription_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_subscription_events" ADD CONSTRAINT "saas_subscription_events_previous_plan_id_fkey" FOREIGN KEY ("previous_plan_id") REFERENCES "saas_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_subscription_events" ADD CONSTRAINT "saas_subscription_events_new_plan_id_fkey" FOREIGN KEY ("new_plan_id") REFERENCES "saas_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saas_subscription_events" ADD CONSTRAINT "saas_subscription_events_saas_payment_id_fkey" FOREIGN KEY ("saas_payment_id") REFERENCES "saas_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
