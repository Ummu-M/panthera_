UPDATE "User"
SET
  "membershipFeeStatus" = 'PAID',
  "paidAt" = "registrationFeePaidAt"
WHERE "registrationFeePaid" = TRUE
  AND "registrationFeeYear" = EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER
  AND "membershipFeeStatus" = 'UNPAID';
