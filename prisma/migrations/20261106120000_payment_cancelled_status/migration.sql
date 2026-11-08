-- Payment cancellation: orders cancelled BEFORE any payment was captured
-- should not be recorded as REFUNDED (no money to return).
ALTER TYPE "PaymentStatus" ADD VALUE 'CANCELLED';
