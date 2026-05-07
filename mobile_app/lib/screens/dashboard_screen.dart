import 'package:flutter/material.dart';

import '../components/premium_bottom_nav.dart';
import '../components/premium_drawer.dart';
import '../components/premium_kpi_card.dart';
import '../components/premium_scaffold.dart';
import '../core/auth/auth_manager.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'add_case_screen.dart';
import 'add_patient_screen.dart';
import 'add_prisoner_screen.dart';
import 'add_treatment_screen.dart';
import 'cases_list_screen.dart';
import 'finance_list_screen.dart';
import 'login_screen.dart';
import 'notifications_screen.dart';
import 'patients_list_screen.dart';
import 'pharmacy_list_screen.dart';
import 'prisoners_list_screen.dart';
import 'settings_screen.dart';
import 'users_list_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  int _currentIndex = 0;

  Map<String, dynamic>? get _user => ApiService().currentUser ?? AuthManager.instance.currentUser;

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

  List<_NavEntry> _buildNavEntries() {
    final entries = <_NavEntry>[
      _NavEntry(
        route: 'dashboard',
        label: 'الرئيسية',
        icon: Icons.home_rounded,
        screen: const _DashboardHome(),
      ),
    ];

    final candidates = <_NavEntry>[
      if (Permissions.canAccessSection(_user, 'cases'))
        _NavEntry(
          route: 'cases',
          label: 'الحالات',
          icon: Icons.folder_shared_rounded,
          screen: const CasesListScreen(),
        ),
      if (Permissions.canAccessSection(_user, 'prisoners'))
        _NavEntry(
          route: 'prisoners',
          label: 'السجناء',
          icon: Icons.people_alt_rounded,
          screen: const PrisonersListScreen(),
        ),
      if (Permissions.canAccessSection(_user, 'cases'))
        _NavEntry(
          route: 'patients',
          label: 'المرضى',
          icon: Icons.personal_injury_rounded,
          screen: const PatientsListScreen(),
        ),
      if (Permissions.canAccessSection(_user, 'pharmacy'))
        _NavEntry(
          route: 'pharmacy',
          label: 'الصيدلية',
          icon: Icons.medication_rounded,
          screen: const PharmacyListScreen(),
        ),
      if (Permissions.canAccessSection(_user, 'finance'))
        _NavEntry(
          route: 'finance',
          label: 'المالية',
          icon: Icons.account_balance_wallet_rounded,
          screen: const FinanceListScreen(),
        ),
    ];

    entries.addAll(candidates.take(3));
    entries.add(
      const _NavEntry(
        route: 'more',
        label: 'المزيد',
        icon: Icons.grid_view_rounded,
        screen: SizedBox.shrink(),
      ),
    );

    return entries;
  }

  void _handleDrawerNavigation(String route) {
    Navigator.of(context).pop();

    final entries = _buildNavEntries();
    final bottomIndex = entries.indexWhere((entry) => entry.route == route);
    if (bottomIndex != -1 && route != 'more') {
      setState(() => _currentIndex = bottomIndex);
      return;
    }

    switch (route) {
      case 'users':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const UsersListScreen()));
        break;
      case 'pharmacy':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PharmacyListScreen()));
        break;
      case 'finance':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const FinanceListScreen()));
        break;
      case 'notifications':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NotificationsScreen()));
        break;
      case 'settings':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SettingsScreen()));
        break;
      case 'patients':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PatientsListScreen()));
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final entries = _buildNavEntries();
    final safeIndex = _currentIndex >= entries.length ? 0 : _currentIndex;

    return PremiumScaffold(
      scaffoldKey: _scaffoldKey,
      drawer: PremiumDrawer(
        user: _user,
        currentRoute: entries[safeIndex].route,
        onNavigate: _handleDrawerNavigation,
        onLogout: _logout,
      ),
      bottomNavigationBar: PremiumBottomNav(
        currentIndex: safeIndex,
        items: entries
            .map((entry) => PremiumBottomNavItem(icon: entry.icon, label: entry.label))
            .toList(),
        onTap: (index) {
          if (entries[index].route == 'more') {
            _scaffoldKey.currentState?.openDrawer();
            return;
          }
          setState(() => _currentIndex = index);
        },
      ),
      floatingActionButton: safeIndex == 0 ? _QuickActionsFab(user: _user) : null,
      body: entries[safeIndex].route == 'more'
          ? const SizedBox.shrink()
          : entries[safeIndex].route == 'dashboard'
              ? _DashboardHome(onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer())
              : entries[safeIndex].screen,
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

  Map<String, dynamic>? get _user => ApiService().currentUser ?? AuthManager.instance.currentUser;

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
      final notifications = await _safeList(() => ApiService().getNotifications());

      setState(() {
        _summary = {
          'users': users.length,
          'prisoners': prisoners.length,
          'cases': reports['totalCases'] ?? cases.length,
          'patients': reports['totalPatients'] ?? patients.length,
          'financeRemaining': finance['remaining'] ?? 0,
          'notifications': notifications.length,
        };
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل لوحة التحكم.';
        _isLoading = false;
      });
    }
  }

  Future<Map<String, dynamic>> _safeMap(Future<Map<String, dynamic>> Function() loader) async {
    try {
      return await loader();
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  Future<List<dynamic>> _safeList(Future<List<dynamic>> Function() loader) async {
    try {
      return await loader();
    } catch (_) {
      return <dynamic>[];
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)));
    }

    if (_error != null) {
      return Center(child: Text(_error!, style: const TextStyle(color: Colors.white70)));
    }

    final cards = <Widget>[
      if (Permissions.canAccessSection(_user, 'users'))
        PremiumKpiCard(
          title: 'المستخدمون',
          value: '${asInt(_summary['users'])}',
          icon: Icons.group_outlined,
          color: const Color(0xFF10B981),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const UsersListScreen()),
          ),
        ),
      if (Permissions.canAccessSection(_user, 'prisoners'))
        PremiumKpiCard(
          title: 'السجناء',
          value: '${asInt(_summary['prisoners'])}',
          icon: Icons.people_alt_outlined,
          color: const Color(0xFF00D4FF),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const PrisonersListScreen()),
          ),
        ),
      if (Permissions.canAccessSection(_user, 'cases'))
        PremiumKpiCard(
          title: 'الحالات',
          value: '${asInt(_summary['cases'])}',
          icon: Icons.folder_shared_outlined,
          color: const Color(0xFFF59E0B),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const CasesListScreen()),
          ),
        ),
      if (Permissions.canAccessSection(_user, 'cases'))
        PremiumKpiCard(
          title: 'المرضى',
          value: '${asInt(_summary['patients'])}',
          icon: Icons.personal_injury_outlined,
          color: Colors.tealAccent,
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const PatientsListScreen()),
          ),
        ),
      if (Permissions.canAccessSection(_user, 'pharmacy'))
        PremiumKpiCard(
          title: 'الصيدلية',
          value: '${asInt(_summary['notifications'])}',
          icon: Icons.medication_outlined,
          color: Colors.pinkAccent,
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const PharmacyListScreen()),
          ),
        ),
      if (Permissions.canAccessSection(_user, 'finance'))
        PremiumKpiCard(
          title: 'المتبقي المالي',
          value: '${asDouble(_summary['financeRemaining']).toStringAsFixed(0)}',
          icon: Icons.account_balance_wallet_outlined,
          color: Colors.amber,
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const FinanceListScreen()),
          ),
        ),
    ];

    return RefreshIndicator(
      color: const Color(0xFF10B981),
      backgroundColor: const Color(0xFF111C2E),
      onRefresh: _fetchData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _DashboardHeader(
            user: _user,
            notificationsCount: asInt(_summary['notifications']),
            onOpenDrawer: widget.onOpenDrawer,
          ),
          const SizedBox(height: 18),
          const Text(
            'مؤشرات النظام',
            style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 16),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
              childAspectRatio: 1.38,
            ),
            itemCount: cards.length,
            itemBuilder: (context, index) => cards[index],
          ),
          const SizedBox(height: 100),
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
                      'نظام إنسانية',
                      style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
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
                      MaterialPageRoute(builder: (_) => const NotificationsScreen()),
                    ),
                    icon: const Icon(Icons.notifications_outlined, color: Colors.white70),
                  ),
                  if (notificationsCount > 0)
                    Positioned(
                      left: 6,
                      top: 6,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.redAccent,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Text(
                          '$notificationsCount',
                          style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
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
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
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
    final actions = <_QuickAction>[
      if (Permissions.can(user, 'cases', 'create'))
        _QuickAction(
          label: 'إضافة حالة',
          icon: Icons.add_chart_outlined,
          color: const Color(0xFFF59E0B),
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => AddCaseScreen())),
        ),
      if (Permissions.can(user, 'prisoners', 'create'))
        _QuickAction(
          label: 'إضافة سجين',
          icon: Icons.person_add_alt_1_outlined,
          color: const Color(0xFF00D4FF),
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AddPrisonerScreen())),
        ),
      if (Permissions.can(user, 'cases', 'create'))
        _QuickAction(
          label: 'إضافة مريض',
          icon: Icons.personal_injury_outlined,
          color: Colors.tealAccent,
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AddPatientScreen())),
        ),
      if (Permissions.can(user, 'pharmacy', 'create'))
        _QuickAction(
          label: 'صرف علاج',
          icon: Icons.medication_outlined,
          color: Colors.pinkAccent,
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => AddTreatmentScreen())),
        ),
    ];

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
                        action.onTap();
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
                              style: const TextStyle(color: Colors.white, fontSize: 13),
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

class _NavEntry {
  final String route;
  final String label;
  final IconData icon;
  final Widget screen;

  const _NavEntry({
    required this.route,
    required this.label,
    required this.icon,
    required this.screen,
  });
}

class _QuickAction {
  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  _QuickAction({
    required this.label,
    required this.icon,
    required this.color,
    required this.onTap,
  });
}
