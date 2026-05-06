import 'package:flutter/material.dart';
import '../../core/auth/auth_manager.dart';
import '../auth/login_screen.dart';

class PharmacistDashboard extends StatelessWidget {
  const PharmacistDashboard({super.key});

  void _logout(BuildContext context) async {
    await AuthManager.instance.logout();
    Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const LoginScreen()));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('الصيدلية'), actions: [
        IconButton(icon: const Icon(Icons.logout), onPressed: () => _logout(context)),
      ]),
      body: Center(child: Text('قيد التطوير - قسم الأدوية والمخزون')),
    );
  }
}
