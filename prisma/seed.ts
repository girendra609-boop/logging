import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function createMinimalPdfBuffer(title: string): Buffer {
  const safeText = title.replace(/[()\\]/g, "");
  const streamContent = `BT /F1 14 Tf 50 740 Td (${safeText}) Tj ET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

function ensureSamplePdfs() {
  const uploadsDir = path.join(process.cwd(), "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const sampleDocs: Array<{ filename: string; title: string }> = [
    {
      filename: "q4-inventory-guidelines.pdf",
      title: "Q4 Inventory Reconciliation Guidelines",
    },
    {
      filename: "onboarding-sop-v3.pdf",
      title: "Client Onboarding Compliance SOP v3",
    },
    {
      filename: "vendor-security-spec.pdf",
      title: "Vendor Security Specification",
    },
  ];

  for (const doc of sampleDocs) {
    const filePath = path.join(uploadsDir, doc.filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, createMinimalPdfBuffer(doc.title));
    }
  }
}

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
  const employeePasswordHash = await bcrypt.hash("Employee@123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@company.com" },
    update: {},
    create: {
      name: "Jordan Vance",
      email: "admin@company.com",
      employeeId: "EMP-001",
      phone: "+1-555-0100",
      department: "Operations",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  const alex = await prisma.user.upsert({
    where: { email: "alex.rivera@company.com" },
    update: {},
    create: {
      name: "Alex Rivera",
      email: "alex.rivera@company.com",
      employeeId: "EMP-101",
      phone: "+1-555-0101",
      department: "Logistics",
      passwordHash: employeePasswordHash,
      role: "EMPLOYEE",
      isActive: true,
    },
  });

  const priya = await prisma.user.upsert({
    where: { email: "priya.nair@company.com" },
    update: {},
    create: {
      name: "Priya Nair",
      email: "priya.nair@company.com",
      employeeId: "EMP-102",
      phone: "+1-555-0102",
      department: "Security & Compliance",
      passwordHash: employeePasswordHash,
      role: "EMPLOYEE",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "marcus.chen@company.com" },
    update: {},
    create: {
      name: "Marcus Chen",
      email: "marcus.chen@company.com",
      employeeId: "EMP-103",
      phone: "+1-555-0103",
      department: "Finance",
      passwordHash: employeePasswordHash,
      role: "EMPLOYEE",
      isActive: false,
    },
  });

  const existingTasks = await prisma.task.count();
  if (existingTasks === 0) {
    await prisma.task.createMany({
      data: [
        {
          title: "Q4 Inventory Reconciliation Report",
          description:
            "Audit warehouse stock sheets against ERP ledger balances and flag discrepancies over 2%.",
          assignedToId: alex.id,
          deadline: new Date("2026-12-12T17:00:00Z"),
          priority: "HIGH",
          status: "IN_PROGRESS",
          pdfPath: "q4-inventory-guidelines.pdf",
        },
        {
          title: "Client Onboarding Checklist Update",
          description:
            "Review attached compliance PDF and update standard onboarding SOP milestones.",
          assignedToId: alex.id,
          deadline: new Date("2026-12-18T17:00:00Z"),
          priority: "MEDIUM",
          status: "PENDING",
          pdfPath: "onboarding-sop-v3.pdf",
        },
        {
          title: "Vendor Security Questionnaire Review",
          description:
            "Complete vendor risk scoring matrix using the security specification PDF.",
          assignedToId: priya.id,
          deadline: new Date("2026-12-10T17:00:00Z"),
          priority: "URGENT",
          status: "PENDING",
          pdfPath: "vendor-security-spec.pdf",
        },
        {
          title: "Monthly Payroll Export Verification",
          description:
            "Cross-check approved overtime logs before final payroll submission.",
          assignedToId: priya.id,
          deadline: new Date("2026-12-06T17:00:00Z"),
          priority: "LOW",
          status: "COMPLETED",
          pdfPath: null,
        },
      ],
    });
  }

  ensureSamplePdfs();

  console.log("Seeded database with admin:", admin.employeeId);
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
