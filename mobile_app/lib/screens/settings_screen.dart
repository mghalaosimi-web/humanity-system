import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import 'login_screen.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = ApiService().currentUser;
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الإعدادات', showMenu: false),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Profile Section
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: const Color(0xFF111C2E),
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: Colors.white.withOpacity(0.05)),
            ),
            child: Column(
              children: [
                const CircleAvatar(
                  radius: 40,
                  backgroundColor: Color(0xFF10B981),
                  child: Icon(Icons.person, size: 40, color: Colors.white),
                ),
                const SizedBox(height: 16),
                Text(user?['name']?.toString() ?? 'مستخدم غير معروف',
                    style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
                Text(user?['role']?.toString() ?? 'موظف',
                    style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 16)),
                const SizedBox(height: 8),
                Text(user?['username']?.toString() ?? '',
                    style: const TextStyle(color: Colors.white54, fontSize: 14)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          // App Info — always shown from local data, no API needed
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: const Color(0xFF111C2E),
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: Colors.white.withOpacity(0.05)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('معلومات النظام', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 16),
                ListTile(
                  leading: const Icon(Icons.info_outline, color: Color(0xFF00D4FF)),
                  title: const Text('إصدار التطبيق', style: TextStyle(color: Colors.white54)),
                  trailing: const Text('1.0.0 (Release)', style: TextStyle(color: Colors.white)),
                  contentPadding: EdgeInsets.zero,
                ),
                ListTile(
                  leading: const Icon(Icons.language, color: Colors.amber),
                  title: const Text('اللغة', style: TextStyle(color: Colors.white54)),
                  trailing: const Text('العربية', style: TextStyle(color: Colors.white)),
                  contentPadding: EdgeInsets.zero,
                ),
                ListTile(
                  leading: const Icon(Icons.cloud_outlined, color: Color(0xFF10B981)),
                  title: const Text('الخادم', style: TextStyle(color: Colors.white54)),
                  trailing: const Text('humanity-system.vercel.app', style: TextStyle(color: Colors.white, fontSize: 11)),
                  contentPadding: EdgeInsets.zero,
                ),
                if (user != null) ...[
                  const Divider(color: Colors.white10, height: 32),
                  ListTile(
                    leading: const Icon(Icons.badge_outlined, color: Colors.purpleAccent),
                    title: const Text('صلاحية الحساب', style: TextStyle(color: Colors.white54)),
                    trailing: Text(
                      user['accountStatus']?.toString() ?? 'نشط',
                      style: const TextStyle(color: Color(0xFF10B981)),
                    ),
                    contentPadding: EdgeInsets.zero,
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 32),
          // Logout
          SizedBox(
            width: double.infinity,
            height: 56,
            child: OutlinedButton.icon(
              onPressed: () => _logout(context),
              icon: const Icon(Icons.logout, color: Colors.redAccent),
              label: const Text('تسجيل الخروج', style: TextStyle(color: Colors.redAccent, fontSize: 16, fontWeight: FontWeight.bold)),
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: Colors.redAccent.withOpacity(0.5)),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _logout(BuildContext context) async {
    final bool? confirm = await showDialog<bool>(
      context: context,
      builder: (BuildContext context) {
        return AlertDialog(
          backgroundColor: const Color(0xFF111C2E),
          title: const Text('تسجيل الخروج', style: TextStyle(color: Colors.white)),
          content: const Text('هل أنت متأكد أنك تريد تسجيل الخروج؟', style: TextStyle(color: Colors.white70)),
          actions: <Widget>[
            TextButton(
              child: const Text('إلغاء', style: TextStyle(color: Colors.white54)),
              onPressed: () => Navigator.of(context).pop(false),
            ),
            TextButton(
              child: const Text('نعم، خروج', style: TextStyle(color: Colors.redAccent)),
              onPressed: () => Navigator.of(context).pop(true),
            ),
          ],
        );
      },
    );

    if (confirm != true) return;

    await ApiService().logout();
    if (!context.mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }
}
