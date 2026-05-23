import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/theme/app_colors.dart';
import 'features/auth/screens/login_screen.dart';

void main() {
  runApp(
    // Wrapping the app with ProviderScope for Riverpod state management
    const ProviderScope(
      child: MghalErpApp(),
    ),
  );
}

class MghalErpApp extends StatelessWidget {
  const MghalErpApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'M.GH.AL ERP',
      debugShowCheckedModeBanner: false,
      
      // Full RTL Support (ar_YE)
      locale: const Locale('ar', 'YE'),
      supportedLocales: const [
        Locale('ar', 'YE'),
        Locale('en', 'US'),
      ],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],

      // Global Apex Masterpiece Theme
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: AppColors.background,
        colorScheme: const ColorScheme.dark(
          surface: AppColors.surface,
          primary: AppColors.cyanAccent,
          secondary: AppColors.emeraldAccent,
        ),
        fontFamily: 'Cairo', // Primary font for Arabic
        textTheme: const TextTheme(
          bodyLarge: TextStyle(color: AppColors.textPrimary),
          bodyMedium: TextStyle(color: AppColors.textPrimary),
        ),
      ),

      // Initial Screen
      home: const LoginScreen(),
    );
  }
}
