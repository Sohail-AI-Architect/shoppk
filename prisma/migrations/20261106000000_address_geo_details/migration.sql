-- Address: richer auto-detected delivery details + coordinates
ALTER TABLE "Address" ADD COLUMN "houseNumber" TEXT;
ALTER TABLE "Address" ADD COLUMN "area" TEXT;
ALTER TABLE "Address" ADD COLUMN "block" TEXT;
ALTER TABLE "Address" ADD COLUMN "district" TEXT;
ALTER TABLE "Address" ADD COLUMN "country" TEXT;
ALTER TABLE "Address" ADD COLUMN "latitude" DOUBLE PRECISION;
ALTER TABLE "Address" ADD COLUMN "longitude" DOUBLE PRECISION;
