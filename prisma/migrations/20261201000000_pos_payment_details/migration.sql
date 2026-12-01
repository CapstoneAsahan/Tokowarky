ALTER TABLE "transactions"
  ADD COLUMN "cash_received" INTEGER,
  ADD COLUMN "change_amount" INTEGER,
  ADD COLUMN "payment_confirmed" BOOLEAN,
  ADD COLUMN "idempotency_key" VARCHAR(100);

CREATE UNIQUE INDEX "transactions_idempotency_key_key"
  ON "transactions"("idempotency_key");
