# Humanity System | نظام المؤسسة الإنسانية

**Arabic-first institutional management system built with Next.js, TypeScript, Prisma, and PostgreSQL.**

نظام إداري مؤسسي بواجهة عربية واتجاه RTL، يضم مجالات تشغيلية متعددة. يجب التعامل مع تفاصيل الوحدات وحالة كل ميزة وفق الشيفرة الفعلية، لا وفق الخطط وحدها.

## English

### Overview

Humanity System is a web application repository for managing institutional workflows. The Prisma data model includes domain areas such as users and sessions, beneficiary cases, prisoner records, patient cases, pharmacy and dispensing, financial transactions, approvals, audit logs, notifications, conversations, and import batches.

The presence of a model or relation in the schema does not, by itself, prove that every related workflow is complete or production-ready.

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

**نظام المؤسسة الإنسانية** تطبيق ويب لإدارة سير العمل المؤسسي، بواجهة عربية واتجاه RTL. ويظهر مخطط Prisma مجالات بيانات تشمل المستخدمين والجلسات، والحالات، وسجلات السجناء، وحالات المرضى، والصيدلية والصرف، والمعاملات المالية، والموافقات، وسجلات التدقيق، والإشعارات، والمحادثات، وعمليات الاستيراد.

وجود جدول أو علاقة في قاعدة البيانات لا يعني بالضرورة اكتمال جميع الشاشات أو الإجراءات المرتبطة به، ولا يثبت الجاهزية الإنتاجية.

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

## License

Review the repository's license file and obtain the rights holder's decision before reusing, modifying, or distributing this project.