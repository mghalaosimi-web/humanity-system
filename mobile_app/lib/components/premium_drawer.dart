import 'package:flutter/material.dart';
import '../utils/permissions.dart';

class PremiumDrawer extends StatelessWidget {
  final Map<String, dynamic>? user;
  final String currentRoute;
  final Function(String) onNavigate;
  final VoidCallback onLogout;
  final Map<String, bool> permissions;

  const PremiumDrawer({
    super.key,
    required this.user,
    required this.currentRoute,
    required this.onNavigate,
    required this.onLogout,
    this.permissions = const {},
  });

  bool _canAccess(String module) {
    return Permissions.canAccessSection(user, module);
  }

  Widget _buildMenuItem(String title, IconData icon, String route, String module) {
    if (!_canAccess(module)) return const SizedBox.shrink();
    
    final isActive = currentRoute == route;
    final color = isActive ? const Color(0xFF10B981) : Colors.white54;
    final bgColor = isActive ? const Color(0xFF10B981).withOpacity(0.15) : Colors.transparent;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isActive ? const Color(0xFF10B981).withOpacity(0.3) : Colors.transparent,
        ),
      ),
      child: ListTile(
        leading: Icon(icon, color: color),
        title: Text(
          title,
          style: TextStyle(
            color: isActive ? Colors.white : Colors.white70,
            fontWeight: isActive ? FontWeight.bold : FontWeight.normal,
          ),
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        onTap: () => onNavigate(route),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: const Color(0xFF07111F),
      child: SafeArea(
        child: Column(
          children: [
            // Header
            Padding(
              padding: const EdgeInsets.all(24.0),
              child: Row(
                children: [
                  Image.asset('assets/logo.png', height: 40, errorBuilder: (_,__,___) => const Icon(Icons.hexagon_outlined, size: 40, color: Color(0xFFF59E0B))),
                  const SizedBox(width: 12),
                  const Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('M.GH.AL ERP', style: TextStyle(color: Color(0xFFF59E0B), fontWeight: FontWeight.bold, letterSpacing: 2, fontSize: 12)),
                      Text('نظام إنسانية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                    ],
                  ),
                ],
              ),
            ),
            
            // User Profile
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF111C2E),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Colors.white.withOpacity(0.05)),
              ),
              child: Row(
                children: [
                  const CircleAvatar(
                    backgroundColor: Color(0xFF10B981),
                    child: Icon(Icons.person, color: Colors.white),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(user?['name'] ?? 'ضيف', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                        Text(user?['role'] ?? 'غير مسجل', style: const TextStyle(color: Colors.white54, fontSize: 12)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            
            const SizedBox(height: 16),
            
            // Navigation Links
            Expanded(
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  _buildMenuItem('الرئيسية', Icons.home_rounded, 'dashboard', 'dashboard'),
                  _buildMenuItem('الحالات', Icons.folder_shared_rounded, 'cases', 'cases'),
                  _buildMenuItem('السجناء', Icons.people_alt_rounded, 'prisoners', 'prisoners'),
                  
                  const Padding(
                    padding: EdgeInsets.only(right: 24, top: 16, bottom: 8),
                    child: Text('الخدمات', style: TextStyle(color: Colors.white30, fontSize: 12, fontWeight: FontWeight.bold)),
                  ),
                  _buildMenuItem('الخدمات الطبية', Icons.local_hospital_rounded, 'hospitalServices', 'hospitalServices'),
                  _buildMenuItem('الصيدلية', Icons.medication_rounded, 'pharmacy', 'pharmacy'),
                  _buildMenuItem('المستلزمات', Icons.inventory_2_rounded, 'supplies', 'supplies'),
                  _buildMenuItem('السلات الغذائية', Icons.shopping_basket_rounded, 'foodBaskets', 'foodBaskets'),
                  
                  const Padding(
                    padding: EdgeInsets.only(right: 24, top: 16, bottom: 8),
                    child: Text('الإدارة', style: TextStyle(color: Colors.white30, fontSize: 12, fontWeight: FontWeight.bold)),
                  ),
                  _buildMenuItem('المستخدمين', Icons.group_rounded, 'employees', 'employees'),
                  _buildMenuItem('المالية', Icons.attach_money_rounded, 'finance', 'finance'),
                  _buildMenuItem('التقارير', Icons.bar_chart_rounded, 'reports', 'reports'),
                  _buildMenuItem('الإشعارات', Icons.notifications_rounded, 'notifications', 'notifications'),
                  _buildMenuItem('سجل النشاط', Icons.history_rounded, 'activity', 'activity'),
                  _buildMenuItem('الإعدادات', Icons.settings_rounded, 'settings', 'settings'),
                ],
              ),
            ),
            
            // Logout
            Container(
              padding: const EdgeInsets.all(16),
              child: OutlinedButton.icon(
                onPressed: onLogout,
                icon: const Icon(Icons.logout, color: Colors.redAccent),
                label: const Text('تسجيل الخروج', style: TextStyle(color: Colors.redAccent)),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  side: BorderSide(color: Colors.redAccent.withOpacity(0.5)),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  minimumSize: const Size.fromHeight(50),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
