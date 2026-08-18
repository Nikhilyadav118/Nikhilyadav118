# Database

PostgreSQL via Prisma (`prisma/schema.prisma`).

## Core graphs

- Property: Organization, Hostel, Building, Floor, Room, Bed
- People: User, Resident, StaffProfile, emergency contacts, documents, assignments
- Ops: Attendance (unique resident+date), Movement, CurfewViolation
- Food: Meal, FoodMenu, MealSelection (unique meal+resident)
- Parking: ParkingSlot, Vehicle (optional unique slot), VehicleMovement
- Ops tickets: MaintenanceRequest, Complaint, LaundryRequest, Task, Visitor
- Finance: Invoice, Payment, PaymentTransaction, Expense
- Inventory: InventoryItem + InventoryTransaction (never overwrite without a txn)
- Comms: Announcement, Notification, EmergencyAlert
- Audit: ActivityLog, AuditLog (append-only from the app)

## Constraints to know

- `Attendance` unique `(residentId, date)`
- `Vehicle.parkingSlotId` unique
- `Meal` unique `(hostelId, date, type)`
- Bed occupancy is enforced in a transaction: a bed must be AVAILABLE before OCCUPIED

After `prisma migrate dev`, apply operational indexes if you add high volume.
