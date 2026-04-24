import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcryptjs";

const prisma = new PrismaClient();

const password = hashSync("123456", 12);

async function seedUsers() {
  const users = [
    {
      employeeNumber: "EMP-0001",
      name: "عثمان العصيمي",
      username: "othman",
      password,
      phone: "770000001",
      email: "othman@humanity.local",
      role: "مالك النظام",
      jobTitle: "مالك النظام",
      branch: "حجة",
      department: "الإدارة العليا",
      employmentStatus: "على رأس العمل",
      accountStatus: "نشط",
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: false,
      approvalNotes: "حساب تأسيسي معتمد.",
    },
    {
      employeeNumber: "EMP-0002",
      name: "محمد غالب العصيمي",
      username: "mohammed",
      password,
      phone: "770000002",
      email: "mohammed@humanity.local",
      role: "مدير النظام",
      jobTitle: "مدير النظام",
      branch: "حجة",
      department: "الإدارة التنفيذية",
      employmentStatus: "على رأس العمل",
      accountStatus: "نشط",
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: false,
      approvalNotes: "مدير النظام المعتمد.",
    },
    {
      employeeNumber: "EMP-0003",
      name: "سامي العنسي",
      username: "deputy",
      password,
      phone: "770000003",
      role: "نائب المدير",
      jobTitle: "نائب المدير",
      branch: "تعز",
      department: "المتابعة",
      employmentStatus: "على رأس العمل",
      accountStatus: "نشط",
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: false,
    },
    {
      employeeNumber: "EMP-0004",
      name: "محاسب المؤسسة",
      username: "accountant",
      password,
      phone: "770000004",
      role: "محاسب",
      jobTitle: "محاسب",
      branch: "حجة",
      department: "المالية",
      employmentStatus: "على رأس العمل",
      accountStatus: "نشط",
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: false,
    },
    {
      employeeNumber: "EMP-0005",
      name: "صيدلي المؤسسة",
      username: "pharmacy",
      password,
      phone: "770000005",
      role: "صيدلي",
      jobTitle: "صيدلي",
      branch: "حجة",
      department: "الصيدلية",
      employmentStatus: "على رأس العمل",
      accountStatus: "نشط",
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: false,
    },
    {
      employeeNumber: "EMP-0006",
      name: "إداري الاستقبال",
      username: "admin",
      password,
      phone: "770000006",
      role: "إداري",
      jobTitle: "إداري",
      branch: "حجة",
      department: "الاستقبال",
      employmentStatus: "على رأس العمل",
      accountStatus: "نشط",
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: false,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: user,
      create: user,
    });
  }
}

async function seedCases() {
  if ((await prisma.case.count()) > 0) return;

  await prisma.case.createMany({
    data: [
      {
        caseNumber: "CASE-1001",
        name: "عبدالله محمد",
        caseType: "مريض",
        hospital: "هيئة المستشفى الجمهوري بحجة",
        branch: "حجة",
        diagnosis: "كسر في الساق ومتابعة علاج طبيعي",
        approvedType: "اعتماد محدود بسقف",
        approvedAmount: 100000,
        usedAmount: 82500,
        notes: "حالة متابعة علاجية داخل الجمهوري.",
        beneficiaryStatus: "نشط",
      },
      {
        caseNumber: "CASE-1002",
        name: "سميرة عبدالرحمن",
        caseType: "حالة إنسانية",
        hospital: "مستشفى آخر",
        branch: "تعز",
        diagnosis: "فشل كلوي وجلسات متكررة",
        approvedType: "اعتماد جزئي",
        approvedAmount: 180000,
        usedAmount: 92000,
        notes: "الحالة تحتاج اعتمادًا مرحليًا مستمرًا.",
        beneficiaryStatus: "نشط",
      },
      {
        caseNumber: "CASE-1003",
        name: "خالد صالح",
        caseType: "حالة حرجة",
        hospital: "هيئة المستشفى الجمهوري بحجة",
        branch: "حجة",
        diagnosis: "إصابة نزيف داخلي بعد حادث",
        approvedType: "اعتماد كامل",
        approvedAmount: 150000,
        usedAmount: 150000,
        notes: "حالة حرجة تحتاج قرار تمديد عاجل.",
        beneficiaryStatus: "نشط",
      },
    ],
  });
}

async function seedPrisoners() {
  if ((await prisma.prisoner.count()) > 0) return;

  await prisma.prisoner.createMany({
    data: [
      {
        name: "أحمد علي",
        prisonerNumber: "P-1024",
        prisonName: "السجن المركزي",
        prisonCity: "حجة",
        authority: "إدارة السجن",
        treatmentReason: "عملية قلب عاجلة",
        hospital: "تحويل إلى صنعاء",
        diagnosis: "حالة قلب حرجة تحتاج تدخلاً سريعًا",
        referredToSanaa: true,
        approvedType: "اعتماد مفتوح",
        approvedAmount: 0,
        usedAmount: 245000,
        notes: "سجين محول للعلاج الخارجي.",
      },
      {
        name: "ماهر قاسم",
        prisonerNumber: "P-1188",
        prisonName: "سجن الإصلاحية",
        prisonCity: "حجة",
        authority: "مصلحة السجون",
        treatmentReason: "التهاب رئوي حاد",
        hospital: "هيئة المستشفى الجمهوري بحجة",
        diagnosis: "التهاب رئوي يحتاج رقودًا ومضادات",
        referredToSanaa: false,
        approvedType: "اعتماد محدود بسقف",
        approvedAmount: 90000,
        usedAmount: 71000,
        notes: "سجين خارج للعلاج تحت الإشراف.",
      },
    ],
  });
}

async function seedHospitalServices() {
  if ((await prisma.hospitalService.count()) > 0) return;

  await prisma.hospitalService.createMany({
    data: [
      {
        name: "تسجيل",
        department: "الاستقبال",
        basePrice: 5000,
        allowDiscount: true,
        discountPercent: 30,
        discountedPrice: 3500,
        isActive: true,
      },
      {
        name: "فحوصات",
        department: "المختبر",
        basePrice: 12000,
        allowDiscount: true,
        discountPercent: 30,
        discountedPrice: 8400,
        isActive: true,
      },
      {
        name: "أشعة",
        department: "الأشعة",
        basePrice: 20000,
        allowDiscount: true,
        discountPercent: 30,
        discountedPrice: 14000,
        isActive: true,
      },
      {
        name: "عملية",
        department: "العمليات",
        basePrice: 75000,
        allowDiscount: false,
        discountPercent: 0,
        discountedPrice: 75000,
        isActive: true,
      },
    ],
  });
}

async function seedCaseOperations() {
  if ((await prisma.caseApproval.count()) > 0) return;

  const owner = await prisma.user.findUnique({ where: { username: "othman" } });
  const manager = await prisma.user.findUnique({ where: { username: "mohammed" } });
  const caseOne = await prisma.case.findUnique({ where: { caseNumber: "CASE-1001" } });
  const caseTwo = await prisma.case.findUnique({ where: { caseNumber: "CASE-1002" } });
  const caseThree = await prisma.case.findUnique({ where: { caseNumber: "CASE-1003" } });
  const service = await prisma.hospitalService.findFirst({ where: { name: "أشعة" } });

  if (!owner || !manager || !caseOne || !caseTwo || !caseThree) return;

  await prisma.caseApproval.createMany({
    data: [
      {
        approvalNumber: "APR-CASE-1001-1",
        caseId: caseOne.id,
        approvalType: "اعتماد محدود بسقف",
        amount: 100000,
        hasFinancialCap: true,
        reason: "تغطية علاج أولي",
        notes: "اعتماد أولي للحالة.",
        status: "نشط",
        approvedById: owner.id,
      },
      {
        approvalNumber: "APR-CASE-1002-1",
        caseId: caseTwo.id,
        approvalType: "اعتماد جزئي",
        amount: 50000,
        hasFinancialCap: true,
        coveredItems: "فحوصات,علاج",
        reason: "اعتماد جزئي لفحوصات وجلسات أولية",
        notes: "يشمل الفحوصات والعلاج فقط.",
        status: "نشط",
        approvedById: manager.id,
      },
      {
        approvalNumber: "APR-CASE-1002-2",
        caseId: caseTwo.id,
        approvalType: "اعتماد يومي",
        amount: 30000,
        daysCount: 3,
        hasFinancialCap: true,
        coveredItems: "إقامة,علاج",
        reason: "تغطية ثلاثة أيام إضافية",
        notes: "اعتماد إضافي للحالة.",
        status: "نشط",
        approvedById: manager.id,
      },
    ],
  });

  await prisma.caseExpense.createMany({
    data: [
      {
        caseId: caseOne.id,
        expenseType: "مصروف مريض",
        amount: 15000,
        recipient: "عبدالله محمد",
        notes: "مصروف مباشر للمريض",
        spentById: manager.id,
        sourceType: "manual",
      },
      {
        caseId: caseOne.id,
        expenseType: "مواصلات",
        amount: 8000,
        recipient: "مرافق المريض",
        notes: "تنقلات ومراجعات",
        spentById: manager.id,
        sourceType: "manual",
      },
      {
        caseId: caseTwo.id,
        expenseType: "فحوصات",
        amount: 14000,
        recipient: "سميرة عبدالرحمن",
        notes: "خدمة داخلية مخفضة",
        spentById: manager.id,
        sourceType: "hospital_service",
        hospitalServiceId: service?.id ?? null,
        serviceName: service?.name ?? "أشعة",
        isInternalService: true,
        beforeDiscount: 20000,
        discountPercent: 30,
        afterDiscount: 14000,
      },
    ],
  });

  await prisma.dailyCaseReport.create({
    data: {
      caseId: caseOne.id,
      visitDate: new Date("2026-04-23T09:30:00.000Z"),
      patientStatus: "مستقر مع حاجة لاستمرار المتابعة",
      completedActions: "مراجعة الأشعة وتغيير الخطة العلاجية",
      newTreatments: "إضافة مضاد التهاب",
      newCosts: 12000,
      notes: "يوصى بالمتابعة اليومية.",
      authorId: manager.id,
    },
  });

  await prisma.case.update({
    where: { id: caseThree.id },
    data: {
      beneficiaryStatus: "متوفى",
      deathDate: new Date("2026-04-24T08:00:00.000Z"),
      deathNotes: "تم تسجيل الوفاة وإقفال الحالة علاجيًا.",
    },
  });

  await prisma.deathExpense.createMany({
    data: [
      {
        caseId: caseThree.id,
        expenseType: "كفن",
        amount: 12000,
      },
      {
        caseId: caseThree.id,
        expenseType: "دفن",
        amount: 18000,
      },
    ],
  });

  await prisma.caseDeathSettlement.create({
    data: {
      caseId: caseThree.id,
      actionType: "return_to_fund",
      remainingBeforeDeath: 25000,
      deathExpensesTotal: 30000,
      surplusAmount: 0,
      deficitAmount: 5000,
      notes: "تم إرجاع المتبقي للصندوق العام بعد التسوية.",
      createdById: owner.id,
    },
  });
}

async function seedPharmacy() {
  if ((await prisma.pharmacyRecord.count()) > 0) return;

  const caseOne = await prisma.case.findUnique({ where: { caseNumber: "CASE-1001" } });

  await prisma.pharmacyRecord.createMany({
    data: [
      {
        caseId: caseOne?.id ?? null,
        patient: "عبدالله محمد",
        disease: "كسر في الساق ومتابعة علاج طبيعي",
        medicine: "مضاد التهاب",
        quantity: 1,
        sourceType: "outside",
        providerName: "صيدلية خارجية",
        price: 18500,
        notes: "وصفة أولية لمدة أسبوع.",
      },
      {
        patient: "سميرة عبدالرحمن",
        disease: "فشل كلوي وجلسات متكررة",
        medicine: "محاليل علاجية",
        quantity: 2,
        sourceType: "inside",
        providerName: "هيئة المستشفى الجمهوري بحجة",
        price: 32000,
        notes: "صرف داخلي مرتبط بالخدمة.",
      },
    ],
  });
}

async function seedSupplies() {
  if ((await prisma.supply.count()) > 0) return;

  await prisma.supply.createMany({
    data: [
      {
        patientName: "عبدالله محمد",
        patientSource: "حالة",
        supplyType: "جهاز",
        supplyName: "جهاز شفط سوائل",
        price: 45000,
        notes: "مستلزم طبي مؤقت.",
      },
      {
        patientName: "ماهر قاسم",
        patientSource: "سجين",
        supplyType: "أداة جراحية",
        supplyName: "صفيحة ومسمار تثبيت",
        price: 68000,
        notes: "مستلزم جراحي مرتبط بالسجين.",
      },
    ],
  });
}

async function seedEmployeeAllowances() {
  if ((await prisma.employeeAllowance.count()) > 0) return;

  const owner = await prisma.user.findUnique({ where: { username: "othman" } });
  const accountant = await prisma.user.findUnique({ where: { username: "accountant" } });
  const pharmacyUser = await prisma.user.findUnique({ where: { username: "pharmacy" } });
  if (!owner || !accountant || !pharmacyUser) return;

  await prisma.employeeAllowance.createMany({
    data: [
      {
        employeeId: accountant.id,
        amount: 50000,
        reason: "اعتماد تشغيلي لشهر أبريل",
        allowanceType: "اعتماد تشغيل",
        approvedById: owner.id,
        notes: "بدل صرف شهري حسب الحاجة.",
      },
      {
        employeeId: pharmacyUser.id,
        amount: 40000,
        reason: "اعتماد عمل ميداني",
        allowanceType: "اعتماد ميداني",
        approvedById: owner.id,
        notes: "صرف خاص بتغطية العمل الصيدلي.",
      },
    ],
  });
}

async function seedFoodBaskets() {
  if ((await prisma.accountingCategory.count()) === 0) {
    await prisma.accountingCategory.createMany({
      data: [
        { name: "بند غذاء", description: "تكلفة السلة الغذائية الأساسية" },
        { name: "بند نقل", description: "تكلفة نقل السلات" },
        { name: "بند توزيع", description: "تكلفة التوزيع الميداني" },
      ],
    });
  }

  if ((await prisma.foodBasketBeneficiary.count()) === 0) {
    await prisma.foodBasketBeneficiary.create({
      data: {
        name: "أسرة عبدالله صالح",
        phone: "770123456",
        governorate: "حجة",
        area: "المدينة",
        socialStatus: "أشد احتياجًا",
        familySize: 6,
        notes: "مستفيد أساسي في برنامج السلات الغذائية.",
      },
    });
  }

  const owner = await prisma.user.findUnique({ where: { username: "othman" } });
  const category = await prisma.accountingCategory.findFirst();
  const beneficiary = await prisma.foodBasketBeneficiary.findFirst();
  if (!owner || !category || !beneficiary) return;

  if ((await prisma.foodBasket.count()) === 0) {
    await prisma.foodBasket.create({
      data: {
        name: "سلة غذائية أساسية",
        contents: "أرز,دقيق,سكر,زيت,فاصوليا",
        quantity: 1,
        unitPrice: 35000,
        totalPrice: 35000,
        transportCost: 3000,
        storageCost: 2000,
        purchaseCost: 35000,
        supportCost: 5000,
        distributionCost: 2500,
        notes: "سلة شهرية أساسية.",
        status: "جاهزة للتوزيع",
        accountingCategoryId: category.id,
        preparedById: owner.id,
      },
    });
  }

  const basket = await prisma.foodBasket.findFirst();
  if (!basket || (await prisma.foodBasketDistribution.count()) > 0) return;

  await prisma.foodBasketDistribution.create({
    data: {
      beneficiaryId: beneficiary.id,
      basketId: basket.id,
      responsibleEmployeeId: owner.id,
      quantity: 1,
      totalCost: 42500,
      transportCost: 3000,
      storageCost: 2000,
      purchaseCost: 35000,
      supportCost: 2500,
      distributionStatus: "تم التوزيع",
      notes: "توزيع مباشر داخل المحافظة.",
    },
  });
}

async function seedPermissions() {
  if ((await prisma.employeePermission.count()) > 0) return;

  const users = await prisma.user.findMany();
  const modules = {
    "مالك النظام": [
      "cases",
      "prisoners",
      "employees",
      "finance",
      "pharmacy",
      "supplies",
      "foodBaskets",
      "reports",
      "activity",
      "ai",
      "hospitalServices",
      "settings",
    ],
    "مدير النظام": [
      "cases",
      "prisoners",
      "employees",
      "finance",
      "pharmacy",
      "supplies",
      "foodBaskets",
      "reports",
      "activity",
      "ai",
      "hospitalServices",
      "settings",
    ],
    "نائب المدير": ["cases", "prisoners", "finance", "reports", "activity", "ai"],
    محاسب: ["finance", "reports", "foodBaskets", "activity"],
    صيدلي: ["cases", "pharmacy"],
    إداري: ["cases", "prisoners", "foodBaskets"],
  };

  for (const user of users) {
    const allowedModules = modules[user.role] ?? [];
    for (const mod of allowedModules) {
      await prisma.employeePermission.upsert({
        where: { userId_module: { userId: user.id, module: mod } },
        update: {
          canRead: true,
          canCreate: true,
          canUpdate: true,
          canDelete: user.role === "مالك النظام" || user.role === "مدير النظام",
        },
        create: {
          userId: user.id,
          module: mod,
          canRead: true,
          canCreate: true,
          canUpdate: true,
          canDelete: user.role === "مالك النظام" || user.role === "مدير النظام",
        },
      });
    }
  }
}

async function main() {
  await seedUsers();
  await seedCases();
  await seedPrisoners();
  await seedHospitalServices();
  await seedCaseOperations();
  await seedPharmacy();
  await seedSupplies();
  await seedEmployeeAllowances();
  await seedFoodBaskets();
  await seedPermissions();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
