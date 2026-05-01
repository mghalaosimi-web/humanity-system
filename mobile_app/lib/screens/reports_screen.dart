import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_kpi_card.dart';
import '../components/premium_error_state.dart';

class ReportsScreen extends StatefulWidget {
  const ReportsScreen({super.key});

  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  Map<String, dynamic>? _summary;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchReports();
  }

  Future<void> _fetchReports() async {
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
        print('Reports API failed, using fallback. Error: $e');
      }

      // 2. Fallback local aggregation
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
            'totalApproved': 0,
            'deathExpenses': 0,
            'pharmacyTotal': 0,
            'suppliesTotal': 0,
            'allowancesTotal': 0,
            'foodTotal': 0,
          };
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'تعذر تحميل التقارير';
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'التقارير والتحليلات'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchReports)
              : _summary == null
                  ? const Center(child: Text('لا توجد بيانات', style: TextStyle(color: Colors.white)))
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchReports,
                      child: GridView.count(
                        crossAxisCount: 2,
                        padding: const EdgeInsets.all(16),
                        crossAxisSpacing: 16,
                        mainAxisSpacing: 16,
                        childAspectRatio: 1.1,
                        children: [
                          PremiumKpiCard(title: 'إجمالي الحالات', value: '${_summary!['totalCases'] ?? 0}', icon: Icons.folder_shared, color: const Color(0xFFF59E0B)),
                          PremiumKpiCard(title: 'إجمالي السجناء', value: '${_summary!['totalPrisoners'] ?? 0}', icon: Icons.people_alt, color: const Color(0xFF00D4FF)),
                          PremiumKpiCard(title: 'الحسابات النشطة', value: '${_summary!['activeUsers'] ?? 0}', icon: Icons.person, color: const Color(0xFF10B981)),
                          PremiumKpiCard(title: 'إجمالي المصروف', value: '${_summary!['totalUsed'] ?? 0}', icon: Icons.money_off, color: Colors.redAccent),
                          PremiumKpiCard(title: 'إجمالي الاعتمادات', value: '${_summary!['totalApproved'] ?? 0}', icon: Icons.account_balance, color: const Color(0xFF10B981)),
                          PremiumKpiCard(title: 'اعتمادات الموظفين', value: '${_summary!['allowancesTotal'] ?? 0}', icon: Icons.payments, color: Colors.purpleAccent),
                          PremiumKpiCard(title: 'الصيدلية', value: '${_summary!['pharmacyTotal'] ?? 0}', icon: Icons.medication, color: Colors.pinkAccent),
                          PremiumKpiCard(title: 'المستلزمات', value: '${_summary!['suppliesTotal'] ?? 0}', icon: Icons.inventory_2, color: Colors.orange),
                          PremiumKpiCard(title: 'مصروفات الوفاة', value: '${_summary!['deathExpenses'] ?? 0}', icon: Icons.airline_seat_flat, color: Colors.grey),
                          PremiumKpiCard(title: 'السلات الغذائية', value: '${_summary!['foodTotal'] ?? 0}', icon: Icons.shopping_basket, color: Colors.amber),
                        ],
                      ),
                    ),
    );
  }
}
