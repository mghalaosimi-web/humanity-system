import 'package:flutter/material.dart';

import '../components/premium_bottom_nav.dart';
import '../components/premium_drawer.dart';
import '../components/premium_kpi_card.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../core/auth/auth_manager.dart';
import '../core/navigation/mobile_modules.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';
import 'login_screen.dart';
import 'notifications_screen.dart';
import 'search_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  String _currentRoute = 'dashboard';

  Map<String, dynamic>? get _user =>
      ApiService().currentUser ?? AuthManager.instance.currentUser;

  Future<void> _logout() async {
    await AuthManager.instance.logout();
    ApiService().currentUser = null;
    if (!mounted) {
      return;
    }
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  List<MobileModuleDefinition> _buildNavEntries() {
    final entries = <MobileModuleDefinition>[
      ...buildBottomNavModules(_user),
    ];

    final hasExtraModules = accessibleModules(_user)
        .any((module) => !entries.any((entry) => entry.key == module.key));

    if (hasExtraModules) {
      entries.add(
        const MobileModuleDefinition(
          key: 'more',
          label: 'المزيد',
          shortLabel: 'المزيد',
          permissionModule: 'dashboard',
          groupId: 'more',
          groupTitle: 'المزيد',
          icon: Icons.grid_view_rounded,
          color: Color(0xFF94A3B8),
        ),
      );
    }

    return entries;
  }

  void _handleDrawerNavigation(String route) {
    Navigator.of(context).pop();

    final entries = _buildNavEntries();
    final isBottomModule =
        entries.any((entry) => entry.key == route && route != 'more');
    if (isBottomModule) {
      setState(() => _currentRoute = route);
      return;
    }

    final targetModule = mobileModuleDefinitions.firstWhere(
      (module) => module.key == route,
      orElse: () => mobileModuleDefinitions.first,
    );

    if (targetModule.builder != null) {
      Navigator.of(context).push(
        MaterialPageRoute(builder: targetModule.builder!),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final entries = _buildNavEntries();
    final selectedIndex =
        entries.indexWhere((entry) => entry.key == _currentRoute);
    final safeIndex = selectedIndex == -1 ? 0 : selectedIndex;
    final currentEntry = entries[safeIndex];

    return PremiumScaffold(
      scaffoldKey: _scaffoldKey,
      drawer: PremiumDrawer(
        user: _user,
        currentRoute: currentEntry.key,
        groups: buildDrawerGroups(_user),
        onNavigate: _handleDrawerNavigation,
        onLogout: _logout,
      ),
      bottomNavigationBar: PremiumBottomNav(
        currentIndex: safeIndex,
        items: entries
            .map(
              (entry) => PremiumBottomNavItem(
                icon: entry.icon,
                label: entry.shortLabel,
              ),
            )
            .toList(),
        onTap: (index) {
          if (entries[index].key == 'more') {
            _scaffoldKey.currentState?.openDrawer();
            return;
          }
          setState(() => _currentRoute = entries[index].key);
        },
      ),
      floatingActionButton: currentEntry.key == 'dashboard'
          ? _QuickActionsFab(user: _user)
          : null,
      body: currentEntry.key == 'more'
          ? const SizedBox.shrink()
          : currentEntry.key == 'dashboard'
              ? _DashboardHome(
                  onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer())
              : currentEntry.builder!(context),
    );
  }
}

class _DashboardHome extends StatefulWidget {
  final VoidCallback? onOpenDrawer;

  const _DashboardHome({this.onOpenDrawer});

  @override
  State<_DashboardHome> createState() => _DashboardHomeState();
}

class _DashboardHomeState extends State<_DashboardHome> {
  Map<String, dynamic> _summary = {};
  bool _isLoading = true;
  String? _error;

  Map<String, dynamic>? get _user =>
      ApiService().currentUser ?? AuthManager.instance.currentUser;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final reports = await _safeMap(() => ApiService().getReportsOverview());
      final finance = await _safeMap(() => ApiService().getFinanceSummary());
      final users = await _safeList(() => ApiService().getUsers());
      final prisoners = await _safeList(() => ApiService().getPrisoners());
      final cases = await _safeList(() => ApiService().getCases());
      final patients = await _safeList(() => ApiService().getPatients());
      final pharmacy = await _safeList(() => ApiService().getPharmacy());
      final notifications =
          await _safeList(() => ApiService().getNotifications());

      if (!mounted) {
        return;
      }

      setState(() {
        _summary = {
          'users': users.length,
          'prisoners': prisoners.length,
          'cases': reports['totalCases'] ?? cases.length,
          'patients': reports['totalPatients'] ?? patients.length,
          'pharmacy': pharmacy.length,
          'financeRemaining': finance['remaining'] ?? 0,
          'notifications': notifications.length,
        };
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) {
        return;
      }

      setState(() {
        _error = 'تعذر تحميل لوحة التحكم.';
        _isLoading = false;
      });
    }
  }

  Future<Map<String, dynamic>> _safeMap(
      Future<Map<String, dynamic>> Function() loader) async {
    try {
      return await loader();
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  Future<List<dynamic>> _safeList(
      Future<List<dynamic>> Function() loader) async {
    try {
      return await loader();
    } catch (_) {
      return <dynamic>[];
    }
  }

  String _metricForModule(String key) {
    switch (key) {
      case 'users':
        return '${asInt(_summary['users'])}';
      case 'prisoners':
        return '${asInt(_summary['prisoners'])}';
      case 'patients':
        return '${asInt(_summary['patients'])}';
      case 'cases':
        return '${asInt(_summary['cases'])}';
      case 'pharmacy':
        return '${asInt(_summary['pharmacy'])}';
      case 'finance':
        return asDouble(_summary['financeRemaining']).toStringAsFixed(0);
      default:
        return '0';
    }
  }

  void _openModule(MobileModuleDefinition module) {
    if (module.builder == null) {
      return;
    }

    Navigator.of(context).push(
      MaterialPageRoute(builder: module.builder!),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
          child: CircularProgressIndicator(color: Color(0xFF10B981)));
    }

    if (_error != null) {
      return Center(
        child: Text(
          _error!,
          style: const TextStyle(color: Colors.white70),
        ),
      );
    }

    final kpiModules = accessibleModules(_user).where((module) {
      return const {
        'users',
        'prisoners',
        'patients',
        'cases',
        'pharmacy',
        'finance'
      }.contains(module.key);
    }).toList();

    final moduleCards = accessibleModules(_user)
        .where((module) => module.key != 'dashboard')
        .toList();

    return RefreshIndicator(
      onRefresh: _fetchData,
      color: const Color(0xFF10B981),
      backgroundColor: const Color(0xFF111C2E),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 140),
        children: [
          _DashboardHeader(
            user: _user,
            notificationsCount: asInt(_summary['notifications']),
            onOpenDrawer: widget.onOpenDrawer,
          ),
          const SizedBox(height: 20),
          InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const SearchScreen()),
            ),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: BoxDecoration(
                color: const Color(0xFF111C2E),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.search_rounded, color: Color(0xFF10B981)),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'ابحث عن مريض أو حالة أو اعتماد...',
                      style: TextStyle(color: Colors.white54),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          const Text(
            'مؤشرات النظام',
            style: TextStyle(
                color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 14),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
              childAspectRatio: 1.35,
            ),
            itemCount: kpiModules.length,
            itemBuilder: (context, index) {
              final module = kpiModules[index];
              return PremiumKpiCard(
                title: module.label,
                value: _metricForModule(module.key),
                icon: module.icon,
                color: module.color,
                onTap: () => _openModule(module),
              );
            },
          ),
          const SizedBox(height: 28),
          const Text(
            'كل الوحدات المتاحة',
            style: TextStyle(
                color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          ...moduleCards.map(
            (module) => PremiumListCard(
              title: module.label,
              subtitle:
                  'الدخول إلى ${module.label} بنفس صلاحيات الحساب الحالية',
              statusText: module.groupTitle,
              statusColor: module.color,
              icon: module.icon,
              iconColor: module.color,
              onTap: module.builder == null ? null : () => _openModule(module),
            ),
          ),
        ],
      ),
    );
  }
}

class _DashboardHeader extends StatelessWidget {
  final Map<String, dynamic>? user;
  final int notificationsCount;
  final VoidCallback? onOpenDrawer;

  const _DashboardHeader({
    required this.user,
    required this.notificationsCount,
    this.onOpenDrawer,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF111C2E),
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.25),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              IconButton(
                onPressed: onOpenDrawer,
                icon: const Icon(Icons.menu_rounded, color: Colors.white70),
              ),
              const SizedBox(width: 6),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'نظام الإنسانية',
                      style: TextStyle(
                          color: Colors.white,
                          fontSize: 20,
                          fontWeight: FontWeight.bold),
                    ),
                    Text(
                      'واجهة الموبايل الرسمية',
                      style: TextStyle(color: Colors.white54, fontSize: 12),
                    ),
                  ],
                ),
              ),
              Stack(
                children: [
                  IconButton(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(
                          builder: (_) => const NotificationsScreen()),
                    ),
                    icon: const Icon(Icons.notifications_outlined,
                        color: Colors.white70),
                  ),
                  if (notificationsCount > 0)
                    Positioned(
                      left: 6,
                      top: 6,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.redAccent,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Text(
                          '$notificationsCount',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              const CircleAvatar(
                radius: 24,
                backgroundColor: Color(0xFF10B981),
                child: Icon(Icons.person, color: Colors.white),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      asText(user?['name'], fallback: 'مستخدم'),
                      style: const TextStyle(
                          color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                    Text(
                      asText(user?['role'], fallback: 'بدون دور'),
                      style: const TextStyle(color: Colors.white54),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _QuickActionsFab extends StatelessWidget {
  final Map<String, dynamic>? user;

  const _QuickActionsFab({required this.user});

  @override
  Widget build(BuildContext context) {
    final actions = buildQuickActions(user);
    if (actions.isEmpty) {
      return const SizedBox.shrink();
    }

    return FloatingActionButton(
      backgroundColor: const Color(0xFFF59E0B),
      onPressed: () {
        showModalBottomSheet(
          context: context,
          backgroundColor: const Color(0xFF111C2E),
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          ),
          builder: (_) => Padding(
            padding: const EdgeInsets.all(24),
            child: Wrap(
              spacing: 16,
              runSpacing: 16,
              children: actions
                  .map(
                    (action) => InkWell(
                      onTap: () {
                        Navigator.of(context).pop();
                        Navigator.of(context).push(
                          MaterialPageRoute(builder: action.builder),
                        );
                      },
                      child: Container(
                        width: 120,
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: action.color.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(action.icon, color: action.color),
                            const SizedBox(height: 8),
                            Text(
                              action.label,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                  color: Colors.white, fontSize: 13),
                            ),
                          ],
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ),
        );
      },
      child: const Icon(Icons.add, color: Colors.white),
    );
  }
}
