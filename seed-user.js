const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
    const passwordHash = await bcrypt.hash("123456", 10);

    await prisma.user.deleteMany({
        where: { username: "othman" },
    });

    await prisma.user.create({
        data: {
            username: "othman",
            password: passwordHash,
            role: "مالك النظام",
            employeeNumber: "EMP001",
            name: "عثمان العصيمي",
            email: "admin@example.com",
            accountStatus: "نشط",
            employmentStatus: "على رأس العمل",
            phoneVerified: true,
            firstLoginCompleted: true,
            mustChangePassword: false,
        },
    });

    console.log("✅ تم إنشاء المستخدم بنجاح");
    console.log("username: othman");
    console.log("password: 123456");
    console.log("role: مالك النظام");
}

main()
    .catch((error) => {
        console.error("❌ خطأ:", error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });