# humanity-system

نظام المؤسسة الإنسانية هو مشروع `Next.js + TypeScript + Prisma` لإدارة الحالات والسجناء والمالية والصيدلية والمستلزمات الطبية والموظفين والتقارير، بواجهة عربية `RTL` ومتجاوبة على الجوال والكمبيوتر.

## التشغيل المحلي
```bash
npm install
npm run dev
```

ثم افتح:
```text
http://localhost:3000
```

## التحقق من المشروع
```bash
npm run lint
npm run build
```

## Prisma
أوامر Prisma الأساسية:
```bash
npx prisma generate
npx prisma migrate dev
npx prisma migrate deploy
npm run db:seed
```

إذا كنت تعمل محليًا باستخدام SQLite، تأكد أن `DATABASE_URL` يشير إلى ملف قاعدة بيانات محلي صالح داخل `.env`.

## متغيرات البيئة
أنشئ ملف `.env` محليًا اعتمادًا على `.env.example`.

المتغيرات الأساسية:
```env
DATABASE_URL=
SESSION_SECRET=
JWT_SECRET=
OPENAI_API_KEY=
```

ملاحظات مهمة:
- لا تضع مفاتيح حقيقية داخل الكود.
- لا ترفع `.env` إلى Git.
- المفاتيح الحساسة يجب أن تستخدم من السيرفر فقط.
- الجلسات الحالية تعتمد على `SESSION_SECRET`.
- `JWT_SECRET` مضاف للتجهيز المستقبلي إذا تم الانتقال إلى JWT لاحقًا.

## قاعدة البيانات والإنتاج
المشروع الحالي مضبوط محليًا على Prisma مع SQLite للتطوير. إذا كنت تريد تشغيله على Vercel بشكل حقيقي، فالموصى به هو استخدام PostgreSQL مستضاف مثل Neon بدل الاعتماد على SQLite في بيئة الإنتاج.

لماذا؟
- Vercel لا يناسب التخزين المحلي الدائم لملفات SQLite.
- PostgreSQL أفضل للاستقرار والتوسع والنسخ الاحتياطي.

مهم:
- Prisma لا تدعم التبديل بين `sqlite` و`postgresql` داخل نفس `schema.prisma` عبر متغير بيئة فقط.
- قبل الإطلاق الإنتاجي على Neon، غيّر `provider` في `prisma/schema.prisma` من:
```prisma
provider = "sqlite"
```
إلى:
```prisma
provider = "postgresql"
```
- ثم حدّث `DATABASE_URL` إلى رابط Neon الجديد.
- بعد ذلك شغّل:
```bash
npx prisma generate
npx prisma migrate deploy
```

## Neon PostgreSQL
خطوات ربط Neon:
1. أنشئ مشروعًا جديدًا في Neon.
2. أنشئ قاعدة بيانات PostgreSQL جديدة.
3. انسخ قيمة `DATABASE_URL`.
4. ضعها في Environment Variables داخل Vercel.
5. شغّل:
```bash
npx prisma generate
npx prisma migrate deploy
```

## Vercel
خطوات النشر على Vercel:
1. ارفع المشروع إلى GitHub.
2. أنشئ مشروعًا جديدًا في Vercel واربطه بمستودع GitHub.
3. أضف Environment Variables:
   `DATABASE_URL`
   `SESSION_SECRET`
   `JWT_SECRET`
   `OPENAI_API_KEY` عند الحاجة
4. اجعل أمر البناء الافتراضي:
```bash
npm run build
```
5. بعد أول ربط لقاعدة البيانات شغّل migrations:
```bash
npx prisma migrate deploy
```

ملاحظات مهمة للنشر:
- المشروع متوافق مع Vercel وNext.js App Router.
- Prisma يُولَّد تلقائيًا عبر `postinstall`.
- لا تعتمد على SQLite للإنتاج على Vercel.

## PostgreSQL للإنتاج
للاستخدام الإنتاجي الحقيقي:
- استخدم Neon أو أي PostgreSQL مستضاف.
- حدّث `DATABASE_URL` في Vercel.
- شغّل `npx prisma migrate deploy`.
- اختبر تسجيل الدخول والجلسات والـ API بعد النشر.

## PWA
تم تجهيز المشروع كـ PWA أساسي قابل للتثبيت.

يشمل ذلك:
- `public/manifest.json`
- `public/sw.js`
- أيقونات التطبيق:
  - `public/icon-192.png`
  - `public/icon-512.png`
- تسجيل Service Worker من الواجهة
- `display: standalone`
- `dir: rtl`
- `lang: ar`

## تثبيت التطبيق
على الجوال:
1. افتح الموقع من المتصفح.
2. اختر `Add to Home Screen` أو `تثبيت التطبيق`.

على الكمبيوتر:
1. افتح الموقع من Chrome أو Edge.
2. اختر `Install App` من شريط المتصفح إذا ظهر.

## ملاحظات PWA
- الـ Service Worker الحالي آمن وبسيط، والغرض منه دعم التثبيت بدون كسر SSR أو التحديثات.
- لم يتم تفعيل caching هجومي أو offline mode متقدم حتى لا يتعارض مع البيانات الحية.
- يمكن توسيع الـ PWA لاحقًا إلى:
  - Offline caching
  - Push notifications
  - Background sync

## أوامر التشغيل المختصرة
تشغيل محلي:
```bash
npm install
npm run dev
```

بناء:
```bash
npm run build
```

Prisma:
```bash
npx prisma generate
npx prisma migrate dev
npx prisma migrate deploy
```

## ملاحظات تشغيلية
- المشروع يستخدم Proxy لحماية الصفحات في Next.js 16.
- النظام يحتوي على جلسات آمنة عبر cookie.
- الصلاحيات والحماية لا تعتمد على الواجهة فقط، بل على الـ API أيضًا.
- قبل النشر الفعلي، يوصى بمراجعة `DATABASE_URL` و`SESSION_SECRET` والتأكد من عدم وجود أي مفاتيح فعلية داخل المستودع.
