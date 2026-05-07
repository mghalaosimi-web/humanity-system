import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/api/api_client.dart';
import 'core/auth/auth_manager.dart';
import 'core/sync/sync_manager.dart';
import 'screens/dashboard_screen.dart';
import 'screens/login_screen.dart';
import 'services/api_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiClient.instance.init();
  await ApiService().init();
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
      locale: const Locale('ar', 'SA'),
      supportedLocales: const [Locale('ar', 'SA')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      themeMode: ThemeMode.dark,
      darkTheme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0F172A),
        cardColor: const Color(0xFF1E293B),
        fontFamily: 'Tajawal',
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF0F172A),
          elevation: 0,
        ),
      ),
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
    await ApiClient.instance.init();
    await ApiService().init();

    final restored = await AuthManager.instance.restoreSession();
    if (restored && AuthManager.instance.currentUser != null) {
      ApiService().currentUser = AuthManager.instance.currentUser;
    } else {
      final hasApiSession = await ApiService().checkAuth();
      if (hasApiSession && ApiService().currentUser != null) {
        AuthManager.instance.currentUser = ApiService().currentUser;
      }
    }

    if (mounted) {
      setState(() => _isLoading = false);
    }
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

    return const DashboardScreen();
  }
}
