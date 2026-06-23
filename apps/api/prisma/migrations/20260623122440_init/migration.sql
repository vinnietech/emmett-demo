-- CreateTable
CREATE TABLE "city" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "jettyNumber" INTEGER NOT NULL,
    "zone" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "city_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taxi_booking" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pax" INTEGER NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "startLocationId" INTEGER NOT NULL,
    "destinationId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "taxi_booking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "taxi_booking_startLocationId_idx" ON "taxi_booking"("startLocationId");

-- CreateIndex
CREATE INDEX "taxi_booking_destinationId_idx" ON "taxi_booking"("destinationId");

-- AddForeignKey
ALTER TABLE "taxi_booking" ADD CONSTRAINT "taxi_booking_startLocationId_fkey" FOREIGN KEY ("startLocationId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxi_booking" ADD CONSTRAINT "taxi_booking_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "city"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
