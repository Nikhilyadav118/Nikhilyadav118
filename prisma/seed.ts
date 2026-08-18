import {
  AttendanceMethod,
  AttendanceStatus,
  BedStatus,
  ComplaintCategory,
  ExpenseCategory,
  InventoryTxnType,
  MealChoice,
  MealType,
  MovementReason,
  MovementType,
  PaymentMethod,
  PresenceStatus,
  PrismaClient,
  RequestPriority,
  ResidentStatus,
  Role,
  UserStatus,
  VehicleType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.emergencyAlert.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.inventoryTransaction.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.staffAttendance.deleteMany();
  await prisma.task.deleteMany();
  await prisma.requestComment.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.maintenanceRequest.deleteMany();
  await prisma.laundryRequest.deleteMany();
  await prisma.visitor.deleteMany();
  await prisma.vehicleMovement.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.parkingSlot.deleteMany();
  await prisma.mealSelection.deleteMany();
  await prisma.foodMenu.deleteMany();
  await prisma.meal.deleteMany();
  await prisma.curfewViolation.deleteMany();
  await prisma.movement.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.roomTransfer.deleteMany();
  await prisma.residentAssignment.deleteMany();
  await prisma.emergencyContact.deleteMany();
  await prisma.residentDocument.deleteMany();
  await prisma.resident.deleteMany();
  await prisma.staffProfile.deleteMany();
  await prisma.session.deleteMany();
  await prisma.otpChallenge.deleteMany();
  await prisma.passwordReset.deleteMany();
  await prisma.emailVerification.deleteMany();
  await prisma.userPropertyAccess.deleteMany();
  await prisma.qrNonce.deleteMany();
  await prisma.bed.deleteMany();
  await prisma.room.deleteMany();
  await prisma.floor.deleteMany();
  await prisma.building.deleteMany();
  await prisma.user.deleteMany();
  await prisma.hostel.deleteMany();
  await prisma.organization.deleteMany();

  const passwordHash = await bcrypt.hash("Demo@1234", 10);
  const org = await prisma.organization.create({
    data: { name: "Sunrise Hostels", slug: "sunrise-hostels" },
  });
  const hostel = await prisma.hostel.create({
    data: {
      organizationId: org.id,
      name: "Rentify Demo PG",
      code: "RD",
      address: "12 College Road, Hyderabad",
      city: "Hyderabad",
      curfewTime: "22:30",
      graceMinutes: 15,
      autoApproveExit: true,
      rules: "1. Be back by curfew.\n2. Visitors must be registered.\n3. Keep rooms clean.\n4. No cooking in rooms.",
    },
  });

  const building = await prisma.building.create({
    data: { hostelId: hostel.id, name: "Building A", code: "A" },
  });

  const floors = [];
  for (let n = 1; n <= 4; n++) {
    floors.push(
      await prisma.floor.create({ data: { buildingId: building.id, number: n, name: `Floor ${n}` } }),
    );
  }

  const rooms = [];
  for (const floor of floors) {
    for (let r = 1; r <= 5; r++) {
      const number = `${floor.number}0${r}`;
      const room = await prisma.room.create({
        data: {
          floorId: floor.id,
          number,
          type: r % 2 === 0 ? "Triple" : "Double",
          capacity: r % 2 === 0 ? 3 : 2,
          monthlyRent: r % 2 === 0 ? 7000 : 8500,
          facilities: ["WiFi", "Attached bath", "Cupboard"],
        },
      });
      const labels = r % 2 === 0 ? ["A", "B", "C"] : ["A", "B"];
      for (const label of labels) {
        await prisma.bed.create({ data: { roomId: room.id, label, status: BedStatus.AVAILABLE } });
      }
      rooms.push(room);
    }
  }

  for (let i = 1; i <= 24; i++) {
    await prisma.parkingSlot.create({
      data: {
        hostelId: hostel.id,
        buildingId: building.id,
        zone: "A",
        number: String(i).padStart(2, "0"),
      },
    });
  }

  async function staff(name: string, email: string, role: Role, phone: string) {
    const u = await prisma.user.create({
      data: {
        organizationId: org.id,
        hostelId: hostel.id,
        name,
        email,
        phone,
        passwordHash,
        role,
        status: UserStatus.ACTIVE,
        emailVerified: new Date(),
      },
    });
    await prisma.userPropertyAccess.create({ data: { userId: u.id, hostelId: hostel.id } });
    if (role !== Role.OWNER) {
      await prisma.staffProfile.create({
        data: { userId: u.id, salary: role === Role.ADMIN ? 45000 : 25000, designation: role },
      });
    }
    return u;
  }

  const owner = await staff("Ananya Sharma", "owner@rentify.test", Role.OWNER, "9000000001");
  const admin = await staff("Nikhil Admin", "admin@rentify.test", Role.ADMIN, "9000000002");
  const warden = await staff("Kiran Warden", "warden@rentify.test", Role.WARDEN, "9000000003");
  const accountant = await staff("Meera Accounts", "accounts@rentify.test", Role.ACCOUNTANT, "9000000004");
  const security = await staff("Ravi Security", "security@rentify.test", Role.SECURITY, "9000000005");
  const kitchen = await staff("Lakshmi Kitchen", "kitchen@rentify.test", Role.KITCHEN_STAFF, "9000000006");
  const maint = await staff("Suresh Maintenance", "maintenance@rentify.test", Role.MAINTENANCE_STAFF, "9000000007");
  const cleaner = await staff("Priya Cleaning", "cleaning@rentify.test", Role.CLEANING_STAFF, "9000000008");
  void owner;
  void accountant;
  void cleaner;

  const names = [
    "Rahul Yadav",
    "Aisha Khan",
    "Vikram Rao",
    "Sneha Patel",
    "Arjun Nair",
    "Diya Reddy",
    "Kabir Singh",
    "Isha Gupta",
    "Rohan Das",
    "Naina Joshi",
    "Aditya Menon",
    "Pooja Iyer",
    "Farhan Ali",
    "Tara Kapoor",
    "Harsh Vardhan",
  ];

  const beds = await prisma.bed.findMany({ orderBy: { id: "asc" } });
  const residents = [];
  for (let i = 0; i < names.length; i++) {
    const bed = beds[i];
    const u = await prisma.user.create({
      data: {
        organizationId: org.id,
        hostelId: hostel.id,
        name: names[i],
        email: `resident${i + 1}@rentify.test`,
        phone: `91${8000000000 + i}`,
        passwordHash,
        role: Role.RESIDENT,
        status: UserStatus.ACTIVE,
        emailVerified: new Date(),
      },
    });
    const r = await prisma.resident.create({
      data: {
        userId: u.id,
        hostelId: hostel.id,
        residentCode: `RD-${String(i + 1).padStart(4, "0")}`,
        status: ResidentStatus.CHECKED_IN,
        presence: i === 1 || i === 4 ? PresenceStatus.OUTSIDE : PresenceStatus.INSIDE,
        foodPlan: i % 3 === 0 ? null : "Veg",
        monthlyRent: 8500,
        securityDeposit: 10000,
        bedId: bed.id,
      },
    });
    await prisma.bed.update({ where: { id: bed.id }, data: { status: BedStatus.OCCUPIED } });
    await prisma.residentAssignment.create({ data: { residentId: r.id, bedId: bed.id } });
    await prisma.emergencyContact.create({
      data: { residentId: r.id, name: "Parent", phone: "9898989898", relation: "Parent" },
    });
    residents.push(r);
  }

  const today = new Date();
  const dateOnly = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

  for (let i = 0; i < residents.length; i++) {
    const status =
      i === 12 ? AttendanceStatus.LEAVE : i === 13 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
    if (i !== 14) {
      await prisma.attendance.create({
        data: {
          residentId: residents[i].id,
          date: dateOnly,
          status,
          method: i < 8 ? AttendanceMethod.QR : AttendanceMethod.MANUAL,
          recordedById: security.id,
        },
      });
    }
  }

  await prisma.movement.create({
    data: {
      residentId: residents[1].id,
      type: MovementType.EXIT,
      reason: MovementReason.COLLEGE,
      expectedReturn: new Date(Date.now() + 2 * 3600 * 1000),
      approved: true,
      recordedById: security.id,
    },
  });
  await prisma.movement.create({
    data: {
      residentId: residents[4].id,
      type: MovementType.EXIT,
      reason: MovementReason.HOME,
      expectedReturn: new Date(Date.now() - 30 * 60 * 1000),
      approved: true,
      recordedById: security.id,
    },
  });

  const meals: MealType[] = [MealType.BREAKFAST, MealType.LUNCH, MealType.SNACKS, MealType.DINNER];
  const menus: Record<MealType, string> = {
    BREAKFAST: "Idly + Sambar",
    LUNCH: "Rice + Dal + Curry",
    SNACKS: "Samosa + Tea",
    DINNER: "Chapati + Paneer",
  };
  for (const type of meals) {
    const meal = await prisma.meal.create({
      data: {
        hostelId: hostel.id,
        date: dateOnly,
        type,
        cutoffAt: new Date(Date.now() + 6 * 3600 * 1000),
      },
    });
    await prisma.foodMenu.create({
      data: { hostelId: hostel.id, mealId: meal.id, items: menus[type] },
    });
    for (let i = 0; i < residents.length; i++) {
      if (i % 7 === 0) continue;
      await prisma.mealSelection.create({
        data: {
          mealId: meal.id,
          residentId: residents[i].id,
          choice: i % 5 === 0 ? MealChoice.NOT_TAKING : MealChoice.TAKING,
        },
      });
    }
  }

  const slots = await prisma.parkingSlot.findMany({ take: 10 });
  for (let i = 0; i < 8; i++) {
    await prisma.vehicle.create({
      data: {
        residentId: residents[i].id,
        type: VehicleType.BIKE,
        registrationNo: `TS09AB${1200 + i}`,
        brand: "Honda",
        model: "Activa",
        color: "Blue",
        parkingSlotId: slots[i].id,
        inside: i !== 2,
      },
    });
    await prisma.parkingSlot.update({
      where: { id: slots[i].id },
      data: { status: i === 2 ? "AVAILABLE" : "OCCUPIED" },
    });
  }

  await prisma.visitor.create({
    data: {
      hostelId: hostel.id,
      residentId: residents[0].id,
      name: "Amit Visitor",
      phone: "9111111111",
      purpose: "Family",
      recordedById: security.id,
    },
  });

  await prisma.maintenanceRequest.create({
    data: {
      hostelId: hostel.id,
      residentId: residents[2].id,
      category: "ELECTRICAL",
      title: "Fan not working — Room 204",
      description: "Ceiling fan makes noise and stops.",
      priority: RequestPriority.HIGH,
      assignedToId: maint.id,
    },
  });
  await prisma.complaint.create({
    data: {
      residentId: residents[3].id,
      category: ComplaintCategory.FOOD,
      title: "Lunch was too spicy",
      description: "Please reduce chilli in weekday lunches.",
    },
  });
  await prisma.laundryRequest.create({
    data: { residentId: residents[0].id, itemCount: 6, status: "WASHING" },
  });

  for (const r of residents.slice(0, 12)) {
    const number = `INV-SEED-${r.residentCode}`;
    const inv = await prisma.invoice.create({
      data: {
        residentId: r.id,
        periodStart: new Date(today.getFullYear(), today.getMonth(), 1),
        periodEnd: new Date(today.getFullYear(), today.getMonth() + 1, 0),
        dueDate: new Date(today.getFullYear(), today.getMonth(), 7),
        rent: 8500,
        food: 2500,
        total: 11000,
        number,
        status: r.residentCode.endsWith("01") || r.residentCode.endsWith("02") || r.residentCode.endsWith("03")
          ? "PAID"
          : "ISSUED",
        paidAmount: r.residentCode.endsWith("01") || r.residentCode.endsWith("02") || r.residentCode.endsWith("03")
          ? 11000
          : 0,
      },
    });
    if (Number(inv.paidAmount) > 0) {
      const p = await prisma.payment.create({
        data: {
          residentId: r.id,
          invoiceId: inv.id,
          amount: 11000,
          method: PaymentMethod.UPI,
          status: "PAID",
          paidAt: new Date(),
          reference: "UPI-DEMO",
        },
      });
      await prisma.paymentTransaction.create({
        data: { paymentId: p.id, provider: "manual", verified: true, providerRef: "UPI-DEMO" },
      });
    }
  }

  await prisma.expense.create({
    data: {
      hostelId: hostel.id,
      category: ExpenseCategory.FOOD,
      amount: 18500,
      date: dateOnly,
      vendorName: "City Kirana",
      notes: "Weekly groceries",
    },
  });

  const rice = await prisma.inventoryItem.create({
    data: {
      hostelId: hostel.id,
      name: "Rice",
      category: "Food Items",
      quantity: 40,
      unit: "kg",
      reorderLevel: 20,
    },
  });
  await prisma.inventoryTransaction.create({
    data: { itemId: rice.id, type: InventoryTxnType.PURCHASE, quantity: 40, notes: "Opening stock" },
  });
  await prisma.inventoryItem.create({
    data: {
      hostelId: hostel.id,
      name: "Bedsheets",
      category: "Bedsheets",
      quantity: 8,
      unit: "pcs",
      reorderLevel: 10,
    },
  });

  await prisma.task.create({
    data: {
      hostelId: hostel.id,
      title: "Replace corridor lights",
      description: "Floor 2 near stairs",
      assignedToId: maint.id,
      createdById: warden.id,
      deadline: new Date(Date.now() + 2 * 86400 * 1000),
    },
  });

  await prisma.announcement.create({
    data: {
      hostelId: hostel.id,
      title: "Wi-Fi maintenance tonight",
      body: "Internet may be down from 11 PM to 12 AM.",
      createdById: admin.id,
    },
  });

  await prisma.activityLog.createMany({
    data: [
      { hostelId: hostel.id, type: "ATTENDANCE_MARKED", message: "Rahul Yadav checked in" },
      { hostelId: hostel.id, type: "FOOD_SELECTED", message: "Breakfast selections recorded" },
      { hostelId: hostel.id, type: "MAINTENANCE_CREATED", message: "Maintenance request created — Room 204" },
      { hostelId: hostel.id, type: "PAYMENT_RECEIVED", message: "Rent payment received" },
      { hostelId: hostel.id, type: "VEHICLE_EXIT", message: "Bike exited — TS09AB1202" },
      { hostelId: hostel.id, type: "VISITOR_ENTRY", message: "Visitor checked in" },
    ],
  });

  console.log("Seeded Rentify Demo PG");
  console.log("Login: admin@rentify.test / Demo@1234");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
