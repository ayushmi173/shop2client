-- Store only an HMAC hash of OTP codes. Existing rows are invalidated:
-- pending codes expire within minutes, so users simply request a new one.
ALTER TABLE "otp_verifications" DROP COLUMN "otp";
ALTER TABLE "otp_verifications" ADD COLUMN "otpHash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "otp_verifications" ALTER COLUMN "otpHash" DROP DEFAULT;
DROP INDEX IF EXISTS "otp_verifications_phone_otp_idx";
CREATE INDEX "otp_verifications_phone_otpHash_idx" ON "otp_verifications"("phone", "otpHash");
