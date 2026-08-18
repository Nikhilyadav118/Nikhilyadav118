# Business rules

- **Beds:** one active occupant. Assignment runs in a transaction and rejects OCCUPIED / BLOCKED / MAINTENANCE beds.
- **Attendance:** one row per resident per date. Corrections require a different operational process (delete is not exposed).
- **Exit:** when auto-approve is off, security cannot scan an exit without a prior approved request.
- **Return:** only if presence is OUTSIDE.
- **Curfew:** hostel `curfewTime` + `graceMinutes`. Late returns create `CurfewViolation` and notify staff.
- **Food:** selections rejected after `cutoffAt`.
- **Parking:** `parkingSlotId` is unique on Vehicle.
- **Payments:** gateway success is ignored unless the webhook signature verifies.
- **Inventory:** quantity only changes through PURCHASE/IN/OUT/TRANSFER/ADJUSTMENT rows.
- **Visitors:** remain “inside” until checkout; overdue after 4 hours on the dashboard.
- **Residents** may only mutate their own attendance, meals, complaints, laundry, and visitors.
