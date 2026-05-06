import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/auth/auth_manager.dart';
import '../../core/sync/sync_manager.dart';
import '../../core/providers/settings_provider.dart';
import '../auth/login_screen.dart';

class ManagerDashboard extends ConsumerWidget {
  const ManagerDashboard({super.key});

  void _logout(BuildContext context) async {
    await AuthManager.instance.logout();
    Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const LoginScreen()));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settingsAsync = ref.watch(settingsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('لوحة القيادة (المدير)'),
        actions: [
          IconButton(
            icon: const Icon(Icons.sync),
            onPressed: () {
              SyncManager.instance.syncPendingActions();
              ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('تم بدء المزامنة...')));
            },
          ),
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () => _logout(context),
          ),
        ],
      ),
      body: settingsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, stack) => Center(child: Text('خطأ في الإعدادات: $err')),
        data: (settings) {
          return GridView.count(
            padding: const EdgeInsets.all(16),
            crossAxisCount: 2,
            crossAxisSpacing: 16,
            mainAxisSpacing: 16,
            children: [
              _buildCard(context, 'المرضى', Icons.people, Colors.blue),
              _buildCard(context, 'الحالات', Icons.folder, Colors.indigo),
              _buildCard(context, 'الموافقات', Icons.check_circle, Colors.green),
              
              if (settings.enableReports)
                _buildCard(context, 'التقارير', Icons.bar_chart, Colors.orange),
              
              _buildCard(context, 'التنبيهات', Icons.notifications, Colors.redAccent),
              
              if (settings.enableFinance)
                _buildCard(context, 'المالية', Icons.attach_money, Colors.teal),
                
              if (settings.enablePharmacy)
                _buildCard(context, 'الصيدلية', Icons.local_pharmacy, Colors.cyan),
            ],
          );
        },
      ),
      bottomNavigationBar: BottomNavigationBar(
        backgroundColor: const Color(0xFF1E293B),
        selectedItemColor: Colors.blueAccent,
        unselectedItemColor: Colors.grey,
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard), label: 'الرئيسية'),
          BottomNavigationBarItem(icon: Icon(Icons.search), label: 'البحث'),
          BottomNavigationBarItem(icon: Icon(Icons.settings), label: 'الإعدادات'),
        ],
      ),
    );
  }

  Widget _buildCard(BuildContext context, String title, IconData icon, Color color) {
    return Card(
      elevation: 4,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: InkWell(
        onTap: () {
          // Navigate to specific module (e.g. PatientsScreen)
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('جاري فتح $title...')));
        },
        borderRadius: BorderRadius.circular(16),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 48, color: color),
            const SizedBox(height: 8),
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          ],
        ),
      ),
    );
  }
}
