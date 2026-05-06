import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/api/api_client.dart';
import 'core/auth/auth_manager.dart';
import 'features/auth/login_screen.dart';
import 'features/dashboard/manager_dashboard.dart';
import 'features/dashboard/pharmacist_dashboard.dart';
import 'features/dashboard/accountant_dashboard.dart';
import 'features/dashboard/admin_dashboard.dart';
import 'core/sync/sync_manager.dart';
import 'services/api_service.dart';
import 'screens/dashboard_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  await ApiClient.instance.init();
  // Initialize ApiService
  await ApiService().init();
  
  // Initialize Sync Manager
  SyncManager.instance;

  runApp(const ProviderScope(child: HumanityERPApp()));
}

class HumanityERPApp extends StatelessWidget {
  const HumanityERPApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'M.GH.AL ERP',
      debugShowCheckedModeBanner: false,
      navigatorKey: ApiService.navigatorKey,
      themeMode: ThemeMode.dark, // Enforcing modern dark theme
      darkTheme: ThemeData(
        brightness: Brightness.dark,
        primarySwatch: Colors.blue,
        scaffoldBackgroundColor: const Color(0xFF0F172A), // slate-900
        cardColor: const Color(0xFF1E293B), // slate-800
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF0F172A),
          elevation: 0,
        ),
        fontFamily: 'Tajawal', // Assuming Arabic font
      ),
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      supportedLocales: const [
        Locale('ar', 'SA'), // RTL support
      ],
      home: const InitialRouteHandler(),
    );
  }
}

class InitialRouteHandler extends StatefulWidget {
  const InitialRouteHandler({super.key});

  @override
  State<InitialRouteHandler> createState() => _InitialRouteHandlerState();
}

class _InitialRouteHandlerState extends State<InitialRouteHandler> {
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _checkAuth();
  }

  Future<void> _checkAuth() async {
    // 1. Ensure clients are initialized
    await ApiClient.instance.init();
    await ApiService().init();

    // 2. Restore session through the unified auth manager, then sync ApiService user state.
    final restored = await AuthManager.instance.restoreSession();
    if (restored && AuthManager.instance.currentUser != null) {
      ApiService().currentUser = AuthManager.instance.currentUser;
    } else {
      final hasApiSession = await ApiService().checkAuth();
      if (hasApiSession && ApiService().currentUser != null) {
        AuthManager.instance.currentUser = ApiService().currentUser;
      }
    }
    
    setState(() {
      _isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (!AuthManager.instance.isLoggedIn && ApiService().currentUser == null) {
      return const LoginScreen();
    }

    // Dynamic, permission-based premium dashboard
    return const DashboardScreen();
  }
}
