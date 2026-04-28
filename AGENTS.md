<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Humanity System Project Context for AI Agents

This document provides essential context for AI coding agents working on the Humanity System project.

## Tech Stack
- **Framework**: Next.js 16.2.4 (App Router)
- **UI**: React 19.2.4 with Tailwind CSS v4
- **Language**: TypeScript
- **ORM**: Prisma (PostgreSQL for production, SQLite for local development)
- **Mobile**: Capacitor (Android wrapper)

## Key Conventions & Architecture
- **RTL & Arabic First**: The application's primary language is Arabic, with a Right-to-Left (RTL) layout (`lang="ar" dir="rtl"`).
- **Custom Authentication**: The system uses custom session management with signed cookies instead of NextAuth. Passwords are hashed with SHA-256. (Refer to `lib/auth.ts`, `lib/session.ts`)
- **API Protection**: Custom guards (`requireApiAccess`, `getAuthenticatedUser`) are implemented for API route protection. (Refer to `lib/guards.ts`)
- **Audit Logging**: A custom audit logging system is in place. (Refer to `lib/audit.ts`, `lib/audit-server.ts`)
- **Smart Search**: The project includes a custom NLP-like smart search implementation. (Refer to `lib/smart-search.ts`)
- **API Routes**: Located in `app/api/`.
- **UI Components**: Located in `components/`.
- **Hooks**: Located in `hooks/`.
- **Utility & Business Logic**: Located in `lib/`.
- **React Context Providers**: Located in `providers/`.

## Build and Development Commands
- **Install Dependencies**: `npm install` (or `pnpm install` if `pnpm-lock.yaml` is present)
- **Local Development Server**: `npm run dev`
- **Build for Production**: `npm run build`
- **Lint Code**: `npm run lint`

### Prisma Commands
- **Generate Prisma Client**: `npx prisma generate`
- **Run Migrations (Development)**: `npx prisma migrate dev`
- **Deploy Migrations (Production)**: `npx prisma migrate deploy`
- **Seed Database**: `npm run db:seed`
- **Prisma Studio**: `npm run db:studio`

### Capacitor (Android) Commands
- **Generate Assets**: `npm run android:assets`
- **Sync Project**: `npm run android:sync`
- **Open Android Project**: `npm run android:open`
- **Build Android Debug APK**: `npm run android:build`

## Important Considerations & Pitfalls for AI Agents
- **Database Provider Switching**: When changing between SQLite (local) and PostgreSQL (production), the `provider` in `prisma/schema.prisma` must be manually updated. Environment variables alone are not sufficient. (See `README.md` for more details on database setup).
- **Environment Variables**: Always refer to `.env.example` for required environment variables (`DATABASE_URL`, `SESSION_SECRET`, `JWT_SECRET`, `OPENAI_API_KEY`). Never hardcode sensitive keys or commit `.env` files to Git.
- **Android APK Build**: For building the final APK, JDK 17 or 21 is required. Java 25 is not supported. Ensure `JAVA_HOME` is correctly configured. (See `README.md` for detailed instructions).
- **Vercel Deployment**: For Vercel deployments, ensure `DATABASE_URL`, `SESSION_SECRET`, `JWT_SECRET`, and `OPENAI_API_KEY` are configured as environment variables in Vercel. `npm run build` is the build command, and `npx prisma migrate deploy` is needed after the initial database connection. (See `README.md` for Vercel deployment notes).
- **Capacitor Local Server**: For testing on a local Android emulator, the app defaults to `http://10.0.2.2:3000`.
- **PWA Limitations**: The current PWA implementation is basic, primarily for installation. It avoids aggressive caching or advanced offline modes to prevent conflicts with live data and SSR.

For more detailed information, please refer to the project's `README.md` file.
