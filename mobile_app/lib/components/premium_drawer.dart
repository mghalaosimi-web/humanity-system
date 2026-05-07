import 'package:flutter/material.dart';

import '../core/navigation/mobile_modules.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';

class PremiumDrawer extends StatelessWidget {
  final Map<String, dynamic>? user;
  final String currentRoute;
  final List<MobileModuleGroup> groups;
  final Function(String) onNavigate;
  final VoidCallback onLogout;

  const PremiumDrawer({
    super.key,
    required this.user,
    required this.currentRoute,
    required this.groups,
    required this.onNavigate,
    required this.onLogout,
  });

  bool _canAccess(String module) => Permissions.canAccessSection(user, module);

  Widget _buildMenuItem({
    required String title,
    required IconData icon,
    required String route,
    required String module,
  }) {
    if (!_canAccess(module)) {
      return const SizedBox.shrink();
    }

    final active = currentRoute == route;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      decoration: BoxDecoration(
        color: active
            ? const Color(0xFF10B981).withValues(alpha: 0.16)
            : Colors.transparent,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: active
              ? const Color(0xFF10B981).withValues(alpha: 0.24)
              : Colors.transparent,
        ),
      ),
      child: ListTile(
        leading: Icon(icon,
            color: active ? const Color(0xFF10B981) : Colors.white54),
        title: Text(
          title,
          style: TextStyle(
            color: active ? Colors.white : Colors.white70,
            fontWeight: active ? FontWeight.bold : FontWeight.normal,
          ),
        ),
        onTap: () => onNavigate(route),
      ),
    );
  }

  Widget _buildGroup(MobileModuleGroup group) {
    if (group.modules.isEmpty) {
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
          child: Text(
            group.title,
            style: const TextStyle(
              color: Colors.white38,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        ...group.modules.map(
          (module) => _buildMenuItem(
            title: module.label,
            icon: module.icon,
            route: module.key,
            module: module.permissionModule,
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: const Color(0xFF07111F),
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
              child: Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: const Color(0xFF111C2E),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Row(
                  children: [
                    Image.asset(
                      'assets/logo.png',
                      height: 42,
                      errorBuilder: (_, __, ___) => const Icon(
                        Icons.hexagon_outlined,
                        size: 42,
                        color: Color(0xFFF59E0B),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'نظام الإنسانية',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 18,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            asText(user?['name'], fallback: 'مستخدم'),
                            style: const TextStyle(
                              color: Colors.white70,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            asText(user?['role'], fallback: 'بدون دور'),
                            style: const TextStyle(
                                color: Colors.white38, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Expanded(
              child: ListView(
                children: groups.map(_buildGroup).toList(),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: OutlinedButton.icon(
                onPressed: onLogout,
                icon: const Icon(Icons.logout, color: Colors.redAccent),
                label: const Text(
                  'تسجيل الخروج',
                  style: TextStyle(color: Colors.redAccent),
                ),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(50),
                  side: BorderSide(
                      color: Colors.redAccent.withValues(alpha: 0.4)),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
