import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import 'login_screen.dart';
import 'prisoners_list_screen.dart';
import 'cases_list_screen.dart';
import 'placeholder_screen.dart';
import 'generic_list_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _currentIndex = 0;
  
  // Navigation
  late List<Widget> _bottomNavScreens;
  late List<BottomNavigationBarItem> _bottomNavItems;

  @override
  void initState() {
    super.initState();
    _bottomNavScreens = [
      const _DashboardHome(),
      const CasesListScreen(),
      const PrisonersListScreen(),
    ];
    _bottomNavItems = const [
      BottomNavigationBarItem(icon: Icon(Icons.dashboard), label: 'الرئيسية'),
      BottomNavigationBarItem(icon: Icon(Icons.folder_shared), label: 'الحالات'),
      BottomNavigationBarItem(icon: Icon(Icons.people), label: 'السجناء'),
    ];
  }

  void _logout() async {
    await ApiService().logout();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }

  Widget _buildDrawer() {
    final user = ApiService().currentUser;
    final userName = user?['name'] ?? 'ضيف';
    final userRole = user?['role'] ?? 'غير مسجل';

    List<Widget> drawerItems = [
      UserAccountsDrawerHeader(
        accountName: Text(userName, style: const TextStyle(fontWeight: FontWeight.bold)),
        accountEmail: Text(userRole),
        currentAccountPicture: const CircleAvatar(
          backgroundColor: Color(0xFF10B981),
          child: Icon(Icons.person, color: Colors.white, size: 40),
        ),
        decoration: const BoxDecoration(
          color: Color(0xFF1E293B),
        ),
      ),
    ];

    void addDrawerItem(String title, IconData icon, Widget screen, String module) {
      if (Permissions.canAccessSection(user, module)) {
        drawerItems.add(
          ListTile(
            leading: Icon(icon, color: Colors.white70),
            title: Text(title, style: const TextStyle(color: Colors.white)),
            onTap: () {
              Navigator.pop(context); // Close drawer
              // For Bottom Nav items, just switch tab
              if (module == 'dashboard') {
                setState(() => _currentIndex = 0);
              } else if (module == 'cases') {
                setState(() => _currentIndex = 1);
              } else if (module == 'prisoners') {
                setState(() => _currentIndex = 2);
              } else {
                Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
              }
            },
          ),
        );
      }
    }

    addDrawerItem('الرئيسية', Icons.home, const _DashboardHome(), 'dashboard');
    addDrawerItem('الحالات', Icons.folder_shared, const CasesListScreen(), 'cases');
    addDrawerItem('السجناء', Icons.people, const PrisonersListScreen(), 'prisoners');
    
    addDrawerItem('المستخدمين', Icons.group, const GenericListScreen(
      title: 'إدارة المستخدمين', endpoint: '/users', dataKey: 'users', titleField: 'name', subtitleField: 'role', avatarColor: Colors.blueAccent, defaultIcon: Icons.person
    ), 'employees');
    
    addDrawerItem('المالية', Icons.attach_money, const GenericListScreen(
      title: 'المالية - المصروفات', endpoint: '/employee-allowances', dataKey: 'data', titleField: 'amount', subtitleField: 'description', avatarColor: Colors.green, defaultIcon: Icons.attach_money
    ), 'finance');
    
    addDrawerItem('الصيدلية', Icons.local_pharmacy, const GenericListScreen(
      title: 'الصيدلية - العلاجات', endpoint: '/pharmacy', dataKey: 'treatments', titleField: 'medicationName', subtitleField: 'dosage', avatarColor: Colors.redAccent, defaultIcon: Icons.medication
    ), 'pharmacy');
    
    addDrawerItem('المستلزمات', Icons.inventory, const GenericListScreen(
      title: 'المستلزمات الطبية', endpoint: '/supplies', dataKey: 'supplies', titleField: 'name', subtitleField: 'category', avatarColor: Colors.orange, defaultIcon: Icons.inventory_2
    ), 'supplies');
    
    addDrawerItem('السلات الغذائية', Icons.shopping_basket, const GenericListScreen(
      title: 'السلات الغذائية', endpoint: '/food-baskets', dataKey: 'baskets', titleField: 'name', subtitleField: 'quantity', avatarColor: Colors.amber, defaultIcon: Icons.shopping_basket
    ), 'foodBaskets');
    
    addDrawerItem('سجل النشاط', Icons.history, const GenericListScreen(
      title: 'سجل النشاط', endpoint: '/audit-logs', dataKey: 'logs', titleField: 'action', subtitleField: 'createdAt', avatarColor: Colors.grey, defaultIcon: Icons.history
    ), 'activity');

    // Placeholders
    addDrawerItem('التقارير', Icons.bar_chart, const PlaceholderScreen(title: 'التقارير'), 'reports');
    addDrawerItem('الاعتمادات', Icons.check_circle, const PlaceholderScreen(title: 'الاعتمادات'), 'cases'); // Inherit cases permission
    addDrawerItem('خدمات المستشفى', Icons.local_hospital, const PlaceholderScreen(title: 'الخدمات'), 'hospitalServices');
    addDrawerItem('الإشعارات', Icons.notifications, const PlaceholderScreen(title: 'الإشعارات'), 'dashboard');
    addDrawerItem('الإعدادات', Icons.settings, const PlaceholderScreen(title: 'الإعدادات'), 'settings');

    return Drawer(
      backgroundColor: const Color(0xFF0F172A),
      child: ListView(
        padding: EdgeInsets.zero,
        children: drawerItems,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('نظام إنسانية'),
        backgroundColor: const Color(0xFF1E293B),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: _logout,
            tooltip: 'تسجيل الخروج',
          ),
        ],
      ),
      drawer: _buildDrawer(),
      body: _bottomNavScreens[_currentIndex],
      bottomNavigationBar: BottomNavigationBar(
        backgroundColor: const Color(0xFF1E293B),
        selectedItemColor: const Color(0xFF10B981),
        unselectedItemColor: Colors.grey,
        currentIndex: _currentIndex,
        onTap: (index) {
          setState(() {
            _currentIndex = index;
          });
        },
        items: _bottomNavItems,
      ),
    );
  }
}

class _DashboardHome extends StatefulWidget {
  const _DashboardHome();

  @override
  State<_DashboardHome> createState() => _DashboardHomeState();
}

class _DashboardHomeState extends State<_DashboardHome> {
  int _prisonersCount = 0;
  int _casesCount = 0;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchCounts();
  }

  Future<void> _fetchCounts() async {
    try {
      final dio = ApiService().dio;
      print('ME_URL: ${dio.options.baseUrl}/me');
      try {
        final meResponse = await dio.get('/me');
        print('ME_STATUS: ${meResponse.statusCode}');
        print('ME_RESPONSE: ${meResponse.data}');
      } on DioException catch (e) {
        print('ME_STATUS: ${e.response?.statusCode}');
        print('ME_RESPONSE: ${e.response?.data}');
      }

      final pRes = await dio.get('/prisoners');
      final cRes = await dio.get('/cases');
      
      int pCount = 0;
      int cCount = 0;
      
      if (pRes.statusCode == 200) {
        if (pRes.data is List) {
          pCount = pRes.data.length;
        } else if (pRes.data is Map && pRes.data.containsKey('prisoners')) {
          pCount = (pRes.data['prisoners'] as List).length;
        } else if (pRes.data is Map && pRes.data.containsKey('data')) {
          pCount = (pRes.data['data'] as List).length;
        }
      }

      if (cRes.statusCode == 200) {
        if (cRes.data is List) {
          cCount = cRes.data.length;
        } else if (cRes.data is Map && cRes.data.containsKey('cases')) {
          cCount = (cRes.data['cases'] as List).length;
        } else if (cRes.data is Map && cRes.data.containsKey('data')) {
          cCount = (cRes.data['data'] as List).length;
        }
      }

      if (mounted) {
        setState(() {
          _prisonersCount = pCount;
          _casesCount = cCount;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'تعذر تحميل البيانات';
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 16),
            Text('جاري تحميل البيانات'),
          ],
        ),
      );
    }

    if (_error != null) {
      return Center(
        child: Text(_error!, style: const TextStyle(color: Colors.red, fontSize: 16)),
      );
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'ملخص النظام',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _buildSummaryCard(
                context,
                title: 'إجمالي السجناء',
                value: '$_prisonersCount',
                icon: Icons.people,
                color: Colors.blueAccent,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: _buildSummaryCard(
                context,
                title: 'إجمالي الحالات',
                value: '$_casesCount',
                icon: Icons.folder_shared,
                color: Colors.orangeAccent,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildSummaryCard(
    BuildContext context, {
    required String title,
    required String value,
    required IconData icon,
    required Color color,
  }) {
    return Card(
      color: const Color(0xFF1E293B),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      elevation: 4,
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            Icon(icon, size: 40, color: color),
            const SizedBox(height: 8),
            Text(
              title,
              style: const TextStyle(color: Colors.grey, fontSize: 14),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: Colors.white),
            ),
          ],
        ),
      ),
    );
  }
}
