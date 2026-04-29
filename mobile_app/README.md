# Humanity System - Mobile App

This is a separate native Android mobile app for the Humanity System built with Flutter.

## Features (Phase 1)
- Premium dark Arabic UI (RTL).
- Secure authentication using the existing Next.js backend.
- View and Add Prisoners.
- View and Add Cases.
- Image picker preview for uploads.
- Cookie-based session storage utilizing `dio`, `cookie_jar`, and `path_provider`.

## Architecture Notes
- The app uses the existing API endpoints at `https://humanity-system.vercel.app/api`.
- Cookies are extracted by Dio and persisted automatically across app launches using `PersistCookieJar`.
- **Image Uploads**: The app supports picking images from the phone's gallery. However, the existing `/api/prisoners` and `/api/cases` endpoints expect image URLs (like Vercel Blob URLs). A dedicated mobile-friendly endpoint for handling multipart/form-data image uploads needs to be created on the backend in the future before images can be saved to the database.

## Prerequisites
- [Flutter SDK](https://docs.flutter.dev/get-started/install) (version 3.2.0 or higher)

## Setup Commands

1. Open your terminal and navigate to this folder:
   ```bash
   cd mobile_app
   ```

2. Because we created the Dart files manually, you need to generate the Flutter platform folders (Android/iOS) by running:
   ```bash
   flutter create .
   ```

3. Fetch the dependencies:
   ```bash
   flutter pub get
   ```

4. Run the app on an emulator or connected Android device:
   ```bash
   flutter run
   ```

## Build APK

To generate a release APK that you can install on any Android device:
```bash
flutter build apk --release
```
The APK will be generated at `build/app/outputs/flutter-apk/app-release.apk`.
