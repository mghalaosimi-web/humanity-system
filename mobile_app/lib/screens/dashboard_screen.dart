import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../core/auth/auth_manager.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';

import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_drawer.dart';
import '../components/premium_bottom_nav.dart';
import '../components/premium_kpi_card.dart';
import '../components/premium_error_state.dart';

import 'login_screen.dart';
import 'cases_list_screen.dart';
import 'add_case_screen.dart';
import 'prisoners_list_screen.dart';
import 'add_prisoner_screen.dart';
import 'add_hospital_service_screen.dart';
import 'add_treatment_screen.dart';
import 'add_user_screen.dart';
import 'add_supply_screen.dart';
import 'add_food_basket_screen.dart';
import 'users_list_screen.dart';
import 'finance_list_screen.dart';
import 'pharmacy_list_screen.dart';
import 'supplies_list_screen.dart';
import 'food_baskets_list_screen.dart';
import 'hospital_services_list_screen.dart';
import 'audit_logs_screen.dart';
import 'reports_screen.dart';
import 'notifications_screen.dart';
import 'settings_screen.dart';
import '../services/preference_service.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _currentIndex = 0;
  late List<Widget> _bottomNavScreens;
  final GlobalKey<_DashboardHomeState> _homeKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    _bottomNavScreens = [
      _DashboardHome(key: _homeKey),
      const CasesListScreen(),
      const PrisonersListScreen(),
      const _MoreMenuScreen(),
    ];
  }

  void _logout() async {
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

    await AuthManager.instance.logout();
    ApiService().currentUser = null;
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }

  void _onNavigateDrawer(String route) {
    print('NAVIGATE_TO_SCREEN: $route');
    Navigator.pop(context); // Close Drawer
    
    String? title;
    Widget? screen;

    switch (route) {
      case 'dashboard':
        setState(() => _currentIndex = 0);
        return;
      case 'cases':
        setState(() => _currentIndex = 1);
        title = 'الحالات';
        return;
      case 'prisoners':
        setState(() => _currentIndex = 2);
        title = 'السجناء';
        return;
      case 'employees':
        title = 'المستخدمين';
        screen = const UsersListScreen();
        break;
      case 'finance':
        title = 'المالية';
        screen = const FinanceListScreen();
        break;
      case 'pharmacy':
        title = 'الصيدلية';
        screen = const PharmacyListScreen();
        break;
      case 'supplies':
        title = 'المستلزمات';
        screen = const SuppliesListScreen();
        break;
      case 'foodBaskets':
        title = 'السلات الغذائية';
        screen = const FoodBasketsListScreen();
        break;
      case 'hospitalServices':
        title = 'الخدمات الطبية';
        screen = const HospitalServicesListScreen();
        break;
      case 'activity':
        title = 'سجل النشاط';
        screen = const AuditLogsScreen();
        break;
      case 'reports':
        title = 'التقارير';
        screen = const ReportsScreen();
        break;
      case 'notifications':
        title = 'الإشعارات';
        screen = const NotificationsScreen();
        break;
      case 'settings':
        title = 'الإعدادات';
        screen = const SettingsScreen();
        break;
    }

    if (title != null) {
      PreferenceService.recordAction(title, route);
    }

    if (screen != null) {
      Navigator.push(context, MaterialPageRoute(builder: (_) => screen!));
    }
  }

  void _fetchCounts() {
    _homeKey.currentState?._fetchCounts();
  }

  @override
  Widget build(BuildContext context) {
    final user = ApiService().currentUser ?? AuthManager.instance.currentUser;
    final permissions = (user?['permissions'] as List?)?.fold<Map<String, bool>>(
      {},
      (map, p) {
        map[p['module']] = p['canRead'] ?? false;
        return map;
      },
    ) ?? {};

    return PremiumScaffold(
      drawer: PremiumDrawer(
        user: user,
        currentRoute: ['dashboard', 'cases', 'prisoners', 'more'][_currentIndex],
        onNavigate: _onNavigateDrawer,
        onLogout: _logout,
        permissions: permissions,
      ),
      bottomNavigationBar: PremiumBottomNav(
        currentIndex: _currentIndex,
        onTap: (index) => setState(() => _currentIndex = index),
      ),
      floatingActionButton: _currentIndex == 0 ? FloatingActionButton(
        onPressed: () {
          print('ADD_BUTTON_CLICKED: Dashboard FAB');
          _showQuickActions(context);
        },
        backgroundColor: const Color(0xFFF59E0B),
        child: const Icon(Icons.add, color: Colors.white, size: 28),
      ) : null,
      body: _bottomNavScreens[_currentIndex],
    );
  }

  IconData _getIconForRoute(String route) {
    switch (route) {
      case 'cases': return Icons.folder_shared_rounded;
      case 'prisoners': return Icons.people_alt_rounded;
      case 'hospitalServices': return Icons.local_hospital_rounded;
      case 'pharmacy': return Icons.medication_rounded;
      case 'supplies': return Icons.inventory_2_rounded;
      case 'foodBaskets': return Icons.shopping_basket_rounded;
      case 'employees': return Icons.group_rounded;
      case 'finance': return Icons.attach_money_rounded;
      case 'reports': return Icons.bar_chart_rounded;
      case 'notifications': return Icons.notifications_rounded;
      case 'activity': return Icons.history_rounded;
      case 'settings': return Icons.settings_rounded;
      default: return Icons.apps;
    }
  }

  void _showQuickActions(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return Container(
          padding: const EdgeInsets.all(24),
          decoration: const BoxDecoration(
            color: Color(0xFF111C2E),
            borderRadius: BorderRadius.vertical(top: Radius.circular(32)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(width: 40, height: 4, decoration: BoxDecoration(color: Colors.white24, borderRadius: BorderRadius.circular(2))),
              const SizedBox(height: 24),
              const Text('إجراءات سريعة', style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold)),
              const SizedBox(height: 24),
              Wrap(
                spacing: 16,
                runSpacing: 16,
                alignment: WrapAlignment.center,
                children: [
                  _buildActionSheetItem(context, 'إضافة حالة', Icons.folder_shared, const Color(0xFFF59E0B), () async {
                    print('QUICK_ACTION_CLICKED: إضافة حالة');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddCaseScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'إضافة سجين', Icons.person_add, const Color(0xFF00D4FF), () async {
                    print('QUICK_ACTION_CLICKED: إضافة سجين');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddPrisonerScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'خدمة طبية', Icons.medical_services, const Color(0xFF10B981), () async {
                    print('QUICK_ACTION_CLICKED: خدمة طبية');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddHospitalServiceScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'إضافة مستلزم', Icons.inventory_2, Colors.orangeAccent, () async {
                    print('QUICK_ACTION_CLICKED: إضافة مستلزم');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddSupplyScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'صرف علاج', Icons.medication, Colors.pinkAccent, () async {
                    print('QUICK_ACTION_CLICKED: صرف علاج');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddTreatmentScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'سلة غذائية', Icons.shopping_basket, Colors.amber, () async {
                    print('QUICK_ACTION_CLICKED: سلة غذائية');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddFoodBasketScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'إضافة مستخدم', Icons.person_add_alt_1, Colors.purpleAccent, () async {
                    print('QUICK_ACTION_CLICKED: إضافة مستخدم');
                    Navigator.pop(context);
                    final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => AddUserScreen()));
                    if (result == true) _fetchCounts();
                  }),
                  _buildActionSheetItem(context, 'التقارير', Icons.bar_chart_rounded, Colors.indigoAccent, () async {
                    Navigator.pop(context);
                    PreferenceService.recordAction('التقارير', 'reports');
                    Navigator.push(context, MaterialPageRoute(builder: (_) => const ReportsScreen()));
                  }),
                  _buildActionSheetItem(context, 'سجل النشاط', Icons.history_rounded, Colors.blueGrey, () async {
                    Navigator.pop(context);
                    PreferenceService.recordAction('سجل النشاط', 'activity');
                    Navigator.push(context, MaterialPageRoute(builder: (_) => const AuditLogsScreen()));
                  }),
                ],
              ),
              const SizedBox(height: 16),
            ],
          ),
        );
      },
    );
  }

  Widget _buildActionSheetItem(BuildContext context, String title, IconData icon, Color color, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: color.withOpacity(0.15), shape: BoxShape.circle, border: Border.all(color: color.withOpacity(0.3))),
            child: Icon(icon, color: color, size: 28),
          ),
          const SizedBox(height: 8),
          Text(title, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}

class _MoreMenuScreen extends StatelessWidget {
  const _MoreMenuScreen();

  @override
  Widget build(BuildContext context) {
    // Open drawer automatically when 'More' is tapped
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Scaffold.of(context).openDrawer();
    });
    return const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)));
  }
}

class _DashboardHome extends StatefulWidget {
  const _DashboardHome({super.key});

  @override
  State<_DashboardHome> createState() => _DashboardHomeState();
}

class _DashboardHomeState extends State<_DashboardHome> {
  Map<String, dynamic>? _summary;
  List<Map<String, String>> _recentActions = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    await Future.wait([
      _fetchCounts(),
      _loadRecentActions(),
    ]);
  }

  Future<void> _loadRecentActions() async {
    final actions = await PreferenceService.getRecentActions();
    if (mounted) {
      setState(() => _recentActions = actions);
    }
  }

  Future<void> _fetchCounts() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final dio = ApiService().dio;
      // 1. Try fetching from /api/reports first
      try {
        final response = await dio.get('/reports');
        if (response.statusCode == 200) {
          if (mounted) {
            setState(() {
              _summary = response.data['summary'];
              _isLoading = false;
            });
          }
          return;
        }
      } catch (e) {
        print('Dashboard API (/reports) failed, using local fallback. Error: $e');
      }

      // 2. Fallback: Aggregate locally if /reports isn't deployed on backend yet
      final pRes = await dio.get('/prisoners');
      final cRes = await dio.get('/cases');
      
      int pCount = 0;
      int cCount = 0;
      
      if (pRes.statusCode == 200) {
        final data = pRes.data;
        pCount = (data is List) ? data.length : ((data is Map && data.containsKey('data')) ? (data['data'] as List).length : 0);
      }

      if (cRes.statusCode == 200) {
        final data = cRes.data;
        cCount = (data is List) ? data.length : ((data is Map && data.containsKey('data')) ? (data['data'] as List).length : 0);
      }

      if (mounted) {
        setState(() {
          _summary = {
            'totalPrisoners': pCount,
            'totalCases': cCount,
            'activeUsers': 0,
            'pendingUsers': 0,
            'totalUsed': 0,
          };
          _isLoading = false;
        });
      }
    } catch (e) {
      print('Dashboard Fallback API failed too. Error: $e');
      if (mounted) {
        setState(() {
          _error = 'تعذر تحميل البيانات. يرجى التحقق من الاتصال بالخادم.';
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Column(
        children: [
          PremiumAppHeader(title: 'نظام إنسانية', showMenu: true),
          Expanded(child: Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))),
        ],
      );
    }

    if (_error != null) {
      return Column(
        children: [
          const PremiumAppHeader(title: 'نظام إنسانية', showMenu: true),
          Expanded(child: PremiumErrorState(subtitle: _error!, onRetry: _fetchCounts)),
        ],
      );
    }

    final prisonersCount = _summary?['totalPrisoners'] ?? 0;
    final casesCount = _summary?['totalCases'] ?? 0;
    final activeUsers = _summary?['activeUsers'] ?? 0;
    final totalUsed = _summary?['totalUsed'] ?? 0;

    final user = ApiService().currentUser;

    return Column(
      children: [
        const PremiumAppHeader(title: 'نظام إنسانية', showMenu: true),
        Expanded(
          child: RefreshIndicator(
            color: const Color(0xFF10B981),
            backgroundColor: const Color(0xFF111C2E),
            onRefresh: _fetchCounts,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Greeting Card
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF111C2E), Color(0xFF0F172A)],
                    ),
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: Colors.white.withOpacity(0.05)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.3),
                        blurRadius: 15,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      const CircleAvatar(
                        radius: 28,
                        backgroundColor: Color(0xFF10B981),
                        child: Icon(Icons.person, color: Colors.white, size: 32),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('مرحباً بك،', style: TextStyle(color: Colors.white54, fontSize: 14)),
                            Text(user?['name'] ?? 'ضيف', style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold)),
                            const SizedBox(height: 4),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF59E0B).withOpacity(0.2),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.3)),
                              ),
                              child: Text(user?['role'] ?? 'غير مسجل', style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 10, fontWeight: FontWeight.bold)),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                
                if (_recentActions.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  const Text('آخر ما استخدمته', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white)),
                  const SizedBox(height: 16),
                  SizedBox(
                    height: 110,
                    child: ListView.builder(
                      scrollDirection: Axis.horizontal,
                      itemCount: _recentActions.length,
                      itemBuilder: (context, index) {
                        final action = _recentActions[index];
                        return GestureDetector(
                          onTap: () {
                            // Trigger navigation via the parent Scaffold if needed, 
                            // but here we can just push directly as it's a shortcut.
                            _handleRecentNavigation(action['route']!, action['title']!);
                          },
                          child: Container(
                            width: 100,
                            margin: const EdgeInsets.only(left: 12),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: const Color(0xFF111C2E),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: Colors.white.withOpacity(0.05)),
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(_getIconForRoute(action['route']!), color: const Color(0xFF10B981), size: 28),
                                const SizedBox(height: 8),
                                Text(
                                  action['title']!,
                                  style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold),
                                  textAlign: TextAlign.center,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
                
                const SizedBox(height: 24),
                const Text('نظرة عامة', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white)),
                const SizedBox(height: 16),
                
                Builder(
                  builder: (context) {
                    final List<Widget> kpiCards = [];
                    if (Permissions.canAccessSection(user, 'prisoners')) {
                      kpiCards.add(PremiumKpiCard(title: 'السجناء', value: '$prisonersCount', icon: Icons.people_alt, color: const Color(0xFF00D4FF)));
                    }
                    if (Permissions.canAccessSection(user, 'cases')) {
                      kpiCards.add(PremiumKpiCard(title: 'الحالات', value: '$casesCount', icon: Icons.folder_shared, color: const Color(0xFFF59E0B)));
                    }
                    if (Permissions.canAccessSection(user, 'employees')) {
                      kpiCards.add(PremiumKpiCard(title: 'المستخدمين', value: '$activeUsers', icon: Icons.group, color: const Color(0xFF10B981)));
                    }
                    if (Permissions.canAccessSection(user, 'finance')) {
                      kpiCards.add(PremiumKpiCard(title: 'المنصرف', value: '$totalUsed', icon: Icons.account_balance_wallet, color: Colors.redAccent));
                    }
                    if (Permissions.canAccessSection(user, 'hospitalServices')) {
                      kpiCards.add(PremiumKpiCard(title: 'الخدمات الطبية', value: '${_summary?['totalHospitalServices'] ?? 0}', icon: Icons.local_hospital, color: const Color(0xFF10B981)));
                    }
                    if (Permissions.canAccessSection(user, 'pharmacy')) {
                      kpiCards.add(PremiumKpiCard(title: 'الصيدلية', value: '${_summary?['pharmacyTotal'] ?? 0}', icon: Icons.medication, color: Colors.pinkAccent));
                    }
                    if (Permissions.canAccessSection(user, 'supplies')) {
                      kpiCards.add(PremiumKpiCard(title: 'المستلزمات', value: '${_summary?['suppliesTotal'] ?? 0}', icon: Icons.inventory_2, color: Colors.orange));
                    }

                    if (kpiCards.isEmpty) {
                      return const Center(
                        child: Padding(
                          padding: EdgeInsets.all(24.0),
                          child: Text('لا توجد صلاحيات لعرض الإحصائيات', style: TextStyle(color: Colors.white54)),
                        ),
                      );
                    }

                    return GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 16,
                        mainAxisSpacing: 16,
                        childAspectRatio: 1.5,
                      ),
                      itemCount: kpiCards.length,
                      itemBuilder: (context, index) => kpiCards[index],
                    );
                  },
                ),
                const SizedBox(height: 100), // Padding for bottom nav
              ],
            ),
          ),
        ),
      ],
    );
  }

  void _handleRecentNavigation(String route, String title) {
    Widget? screen;
    switch (route) {
      case 'cases': screen = const CasesListScreen(); break;
      case 'prisoners': screen = const PrisonersListScreen(); break;
      case 'hospitalServices': screen = const HospitalServicesListScreen(); break;
      case 'pharmacy': screen = const PharmacyListScreen(); break;
      case 'supplies': screen = const SuppliesListScreen(); break;
      case 'foodBaskets': screen = const FoodBasketsListScreen(); break;
      case 'employees': screen = const UsersListScreen(); break;
      case 'finance': screen = const FinanceListScreen(); break;
      case 'reports': screen = const ReportsScreen(); break;
      case 'activity': screen = const AuditLogsScreen(); break;
      case 'notifications': screen = const NotificationsScreen(); break;
      case 'settings': screen = const SettingsScreen(); break;
    }

    if (screen != null) {
      PreferenceService.recordAction(title, route);
      Navigator.push(context, MaterialPageRoute(builder: (_) => screen!)).then((_) => _loadRecentActions());
    }
  }

  IconData _getIconForRoute(String route) {
    switch (route) {
      case 'cases': return Icons.folder_shared_rounded;
      case 'prisoners': return Icons.people_alt_rounded;
      case 'hospitalServices': return Icons.local_hospital_rounded;
      case 'pharmacy': return Icons.medication_rounded;
      case 'supplies': return Icons.inventory_2_rounded;
      case 'foodBaskets': return Icons.shopping_basket_rounded;
      case 'employees': return Icons.group_rounded;
      case 'finance': return Icons.attach_money_rounded;
      case 'reports': return Icons.bar_chart_rounded;
      case 'notifications': return Icons.notifications_rounded;
      case 'activity': return Icons.history_rounded;
      case 'settings': return Icons.settings_rounded;
      default: return Icons.apps;
    }
  }
}
