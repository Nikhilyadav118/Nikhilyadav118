import { z } from "zod";
import { signupOwner, signupStudent } from "@/lib/auth";
import { homeForRole } from "@/lib/rbac";
import { toErrorResponse } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { originOk } from "@/lib/api";

const shared = {
  name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().min(8, "Enter a valid phone").optional().or(z.literal("")),
  password: z.string().min(8, "Use at least 8 characters"),
};

const ownerSchema = z.object({
  role: z.literal("owner"),
  ...shared,
  organizationName: z.string().min(2, "Enter your organisation or business name"),
  hostelName: z.string().min(2, "Enter your PG / hostel name"),
  city: z.string().optional(),
});

const studentSchema = z.object({
  role: z.literal("student"),
  ...shared,
  propertyCode: z.string().min(2, "Enter the property code from your PG"),
});

const schema = z.discriminatedUnion("role", [ownerSchema, studentSchema]);

export async function POST(req: Request) {
  try {
    if (!originOk(req)) return Response.json({ error: "Invalid origin" }, { status: 403 });
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!rateLimit(`signup:${ip}`, 8, 60_000)) {
      return Response.json({ error: "Too many sign-up attempts. Try again shortly." }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    if (body.role === "owner") {
      const result = await signupOwner({
        name: body.name,
        email: body.email,
        phone: body.phone || undefined,
        password: body.password,
        organizationName: body.organizationName,
        hostelName: body.hostelName,
        city: body.city,
      });
      return Response.json({
        data: {
          redirect: homeForRole(result.user.role),
          role: result.user.role,
          hostelCode: result.hostelCode,
          hostelName: result.hostelName,
        },
      });
    }
    const result = await signupStudent({
      name: body.name,
      email: body.email,
      phone: body.phone || undefined,
      password: body.password,
      propertyCode: body.propertyCode,
    });
    return Response.json({
      data: { redirect: homeForRole(result.user.role), role: result.user.role },
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
