<div align="center">
  <img src="assets/humanity-cover.svg" alt="Humanity System — institutional management platform" width="100%" />
</div>

# Humanity System | نظام المؤسسة الإنسانية

<div align="center">

**An Arabic-first humanitarian institution management platform for coordinated internal operations.**

**منصة عربية لإدارة أعمال المؤسسة الإنسانية وتنسيق عملياتها الداخلية.**

[![Next.js](https://img.shields.io/badge/Next.js-16.2.4-111111?logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql)](https://www.postgresql.org/)

</div>

> **Operational status:** Humanity System is an active system used internally by the institution. This public repository documents the software; it does not provide public access to institutional accounts or records.
>
> **حالة التشغيل:** نظام المؤسسة الإنسانية نظام عامل وتستخدمه المؤسسة حاليًا في أعمالها الداخلية. إتاحة المستودع للعامة بغرض توثيق البرمجيات لا تعني إتاحة حسابات المؤسسة أو سجلاتها أو بياناتها التشغيلية للعامة.

## English

### Overview

Humanity System is an operational web platform used internally by a humanitarian institution to organize day-to-day administrative and service workflows. Its Arabic-first interface brings key institutional work areas into one application, including beneficiary and case records, prisoner and patient records, pharmacy and dispensing, medical supplies, finance, staff administration, approvals, audit trails, notifications, conversations, and reporting.

The application is designed around controlled institutional access. The public source repository is for project documentation and technical transparency; real institutional accounts, beneficiary records, patient information, prisoner records, and financial data remain private.

The feature list describes areas represented in the application and its data model. The existence of a data model alone should not be interpreted as proof that every possible workflow is enabled for every role.

### Visual overview

The following illustrations describe the platform's institutional context and a simplified workflow. They are explanatory visuals, not screenshots or representations of real beneficiary records.

<div align="center">
  <img src="assets/humanity-workflow-animated.svg" alt="Animated illustration of case intake, review, service delivery and reporting" width="100%" />
</div>

### Technology

- Next.js **16.2.4**
- React **19.2.4**
- TypeScript
- Prisma **6.19.x**
- PostgreSQL (the current Prisma datasource provider)
- Capacitor **8.x** for the Android wrapper configuration

Versions above reflect the checked `package.json` at the time this README was updated.

### Requirements

- Node.js compatible with the installed Next.js version.
- npm.
- A PostgreSQL database reachable through `DATABASE_URL`.
- Environment secrets configured locally and in the deployment environment.

### Local setup

1. Clone the repository.
2. Install dependencies.
3. Configure the required environment variables using the project's actual configuration.
4. Generate the Prisma client.
5. Apply the migrations that are committed to this repository.
6. Start the development server.

```bash
git clone https://github.com/mghalaosimi-web/humanity-system.git
cd humanity-system
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

Open `http://localhost:3000`.

For a deployment environment, use the committed migrations with:

```bash
npx prisma migrate deploy
npm run build
npm run start
```

Do not run development migrations against production.

### Available package scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js using the Webpack development mode |
| `npm run build` | Generate Prisma Client and build the Next.js application |
| `npm run start` | Start the production Next.js server |
| `npm run lint` | Run ESLint |
| `npm run db:migrate` | Run Prisma development migrations |
| `npm run db:deploy` | Apply committed migrations |
| `npm run db:seed` | Run the configured Prisma seed |
| `npm run db:studio` | Open Prisma Studio |
| `npm run android:sync` | Synchronize the Capacitor Android project |
| `npm run android:build` | Synchronize and build a debug APK on a compatible Windows/JDK environment |

### Database configuration

The checked `prisma/schema.prisma` declares:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

**PostgreSQL is the schema's current provider.** Older instructions referring to SQLite are obsolete and must not be followed unless a separately reviewed schema change explicitly introduces SQLite support.

The repository did not expose an `.env.example` at the path checked during this review. Configure `DATABASE_URL` and any other variables required by the application by inspecting the current source configuration. Never commit real secrets.

### Android wrapper

The checked `capacitor.config.ts` identifies the application as `com.mghal.erp` / `M.GH.AL ERP`. It uses `CAPACITOR_SERVER_URL` when provided and otherwise uses the Android emulator host URL during non-production development.

This is a Capacitor wrapper configuration; it is not evidence that a signed production APK has been released or that the application is independently packaged with all backend services.

### Security and data handling

- Keep database credentials, session secrets, JWT secrets, and provider API keys out of source control.
- Use server-side environment variables for secrets; never expose them through `NEXT_PUBLIC_*`.
- Review authorization at the API/server boundary, not only in the UI.
- Treat beneficiary, patient, prisoner, employee, and financial records as sensitive operational data.
- Use backups and test restoration before production schema changes.
- Do not use real institutional data in development or test environments unless the organization has explicitly authorized and protected that use.

### Verification status and limitations

This README update verifies repository metadata, package scripts, the Prisma datasource provider, and the Capacitor configuration. It does not certify clinical, financial, legal, security, privacy, or production readiness. Run the project checks and review the relevant workflows before deployment.

---

## العربية

### نبذة عن النظام

**نظام المؤسسة الإنسانية** منصة ويب إدارية عاملة تستخدمها المؤسسة حاليًا في إدارة أعمالها الداخلية. تجمع المنصة مجالات العمل المؤسسي في واجهة عربية واتجاه RTL، وتشمل إدارة الحالات والمستفيدين، وسجلات السجناء والمرضى، والصيدلية والصرف، والمستلزمات الطبية، والمالية، والموظفين، والموافقات، وسجلات التدقيق، والإشعارات، والمحادثات، والتقارير.

يعتمد النظام على صلاحيات وصول مؤسسية؛ ونشر المستودع للعامة يهدف إلى توثيق المشروع تقنيًا، ولا يعني إتاحة حسابات المؤسسة أو بيانات المستفيدين والمرضى والسجناء والموظفين أو السجلات المالية للعامة.

توضح المجالات المذكورة نطاقات النظام وملفات المشروع، ولا يعني وجود نموذج بيانات وحده أن جميع الإجراءات متاحة لكل دور وظيفي.

### نظرة بصرية على سير العمل

يوضح الرسم التالي تسلسلًا توضيحيًا مبسطًا لاستقبال الحالة ومراجعتها وتنفيذ الخدمة وتوثيقها. وهو رسم تفسيري وليس لقطة شاشة من بيانات المؤسسة الفعلية.

<div align="center">
  <img src="assets/humanity-workflow-animated.svg" alt="رسم متحرك توضيحي لسير العمل المؤسسي" width="100%" />
</div>

### التقنيات المثبتة في ملفات المشروع

- Next.js **16.2.4**
- React **19.2.4**
- TypeScript
- Prisma **6.19.x**
- PostgreSQL بوصفه مزود قاعدة البيانات الحالي في Prisma
- Capacitor **8.x** لإعداد غلاف تطبيق Android

هذه الإصدارات مأخوذة من ملف `package.json` الذي تمت مراجعته عند تحديث هذا التوثيق.

### المتطلبات

- إصدار Node.js متوافق مع إصدار Next.js المستخدم.
- npm.
- قاعدة بيانات PostgreSQL يمكن الوصول إليها عبر `DATABASE_URL`.
- إعداد متغيرات البيئة والأسرار محلياً وفي بيئة النشر.

### التشغيل المحلي

```bash
git clone https://github.com/mghalaosimi-web/humanity-system.git
cd humanity-system
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

ثم افتح `http://localhost:3000`.

في بيئة النشر، استخدم الترحيلات المحفوظة في المستودع:

```bash
npx prisma migrate deploy
npm run build
npm run start
```

لا تشغّل ترحيلات التطوير على قاعدة بيانات الإنتاج.

### أوامر المشروع

| الأمر | الاستخدام |
| --- | --- |
| `npm run dev` | تشغيل خادم التطوير باستخدام Webpack |
| `npm run build` | توليد Prisma Client وبناء Next.js |
| `npm run start` | تشغيل نسخة الإنتاج |
| `npm run lint` | تشغيل ESLint |
| `npm run db:migrate` | ترحيلات Prisma للتطوير |
| `npm run db:deploy` | تطبيق الترحيلات المحفوظة |
| `npm run db:seed` | تشغيل Prisma seed |
| `npm run db:studio` | فتح Prisma Studio |
| `npm run android:sync` | مزامنة مشروع Android عبر Capacitor |
| `npm run android:build` | المزامنة وبناء APK تجريبي ضمن بيئة Windows وJDK متوافقة |

### قاعدة البيانات

يحدد الملف الحالي `prisma/schema.prisma` مزود قاعدة البيانات على النحو التالي:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

**قاعدة البيانات المحددة حالياً هي PostgreSQL.** تعليمات SQLite القديمة في هذا الملف غير صحيحة بالنسبة إلى المخطط الحالي، ويجب عدم اتباعها ما لم يُعتمد تغيير مستقل للمخطط.

لم يظهر ملف `.env.example` في المسار الذي تمت مراجعته. لذلك يجب الرجوع إلى إعدادات الشيفرة لمعرفة متغيرات البيئة المطلوبة، وعدم تخمينها أو رفع أسرار حقيقية إلى Git.

### تطبيق Android

يحدد ملف `capacitor.config.ts` هوية التطبيق:

- `appId`: `com.mghal.erp`
- `appName`: `M.GH.AL ERP`
- يستخدم `CAPACITOR_SERVER_URL` عند ضبطه.
- يستخدم عنوان محاكي Android المحلي أثناء التطوير غير الإنتاجي عند عدم تحديد العنوان.

إعداد Capacitor لا يعني وحده أن نسخة APK إنتاجية موقعة قد أُصدرت، ولا يعني أن خدمات الخادم وقاعدة البيانات مضمنة داخل التطبيق.

### الأمن والبيانات

- لا ترفع بيانات الاتصال بقاعدة البيانات أو أسرار الجلسات أو JWT أو مفاتيح مزودي الخدمات إلى المستودع.
- لا تكشف الأسرار عبر متغيرات `NEXT_PUBLIC_*`.
- تحقق من الصلاحيات في الخادم وواجهات API، وليس في الواجهة فقط.
- تعامل مع بيانات المستفيدين والمرضى والسجناء والموظفين والبيانات المالية باعتبارها بيانات تشغيلية حساسة.
- احتفظ بنسخ احتياطية واختبر الاستعادة قبل تغييرات مخطط الإنتاج.
- لا تستخدم بيانات مؤسسية حقيقية في التطوير والاختبار دون تفويض وحماية مناسبين.

### حدود هذا التوثيق

تم التحقق من بيانات المستودع وملف الاعتماديات وأوامر التشغيل ومزود قاعدة البيانات وإعداد Capacitor. هذا التوثيق لا يمثل شهادة جاهزية طبية أو مالية أو قانونية أو أمنية أو إنتاجية. يجب اختبار سير العمل ومراجعة الصلاحيات والبيانات قبل النشر.

---

## M.GH.AL Technology Ecosystem | منظومة M.GH.AL التقنية

**Humanity System** is an independent institutional software product within the **M.GH.AL Technology Ecosystem**. It retains its own product identity and institutional purpose while its engineering authorship is attributed to **Mohammed Ghaleb Alaosimi (M.GH.AL)**.

**Part of the M.GH.AL Technology Ecosystem**  
Developed and maintained by **Mohammed Ghaleb Alaosimi**.

The ecosystem identity does not imply ownership of the institution's operational data, institutional endorsement beyond the stated use, or public access to private records.

---

## Project & Professional Links | روابط المشروع والمسيرة المهنية

### Project Links | روابط المشروع

- **Repository**: [Humanity System on GitHub](https://github.com/mghalaosimi-web/humanity-system)
- **Web Application**: [humanity-system.vercel.app](https://humanity-system.vercel.app) — institutional access may be required.
- **M.GH.AL Official Portfolio**: [mghalaosimi-web.vercel.app](https://mghalaosimi-web.vercel.app)

### Developer & Career Profile | الملف المهني للمطور

- **Professional Profile**: [LinkedIn](https://www.linkedin.com/in/mohammed-alaosimi-038155443/)
- **Developer Profile & Open-Source Work**: [GitHub](https://github.com/mghalaosimi-web)
- **Researcher Identity**: [ORCID](https://orcid.org/0009-0000-6007-3170)
- **Verified Credentials**: [Credly](https://www.credly.com/users/mohammed-ghaleb-al-aosimi)

### Contact & Social Links | روابط التواصل

- **LinkedIn**: [linkedin.com/in/mohammed-alaosimi-038155443](https://www.linkedin.com/in/mohammed-alaosimi-038155443/)
- **Instagram**: [@q_v94](https://www.instagram.com/q_v94/)
- **TikTok**: [@m.gh.al.2006](https://www.tiktok.com/@m.gh.al.2006)
- **GitHub**: [github.com/mghalaosimi-web](https://github.com/mghalaosimi-web)

> These links lead to the project's public repository and the developer's public professional profiles. They do not grant access to private institutional data or accounts.
>
> هذه الروابط تقود إلى المستودع العام والملفات المهنية وحسابات التواصل العامة للمطور، ولا تمنح صلاحية الوصول إلى بيانات المؤسسة أو حساباتها الخاصة.


---

## License

Review the repository's license file and obtain the rights holder's decision before reusing, modifying, or distributing this project.