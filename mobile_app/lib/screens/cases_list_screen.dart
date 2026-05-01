import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'add_case_screen.dart';

class CasesListScreen extends StatefulWidget {
  const CasesListScreen({super.key});

  @override
  State<CasesListScreen> createState() => _CasesListScreenState();
}

class _CasesListScreenState extends State<CasesListScreen> {
  List<dynamic> _cases = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchCases();
  }

  Future<void> _fetchCases() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final dio = ApiService().dio;
      print('CASES_URL: ${dio.options.baseUrl}/cases');
      final response = await dio.get('/cases');
      print('CASES_STATUS: ${response.statusCode}');

      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _cases = data;
            } else if (data is Map && data.containsKey('cases')) {
               _cases = data['cases'];
            } else if (data is Map && data.containsKey('data')) {
               _cases = data['data'];
            } else {
               _cases = [];
            }
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      print('CASES_STATUS: ${e.response?.statusCode}');
      String errorMessage = 'تعذر تحميل البيانات';
      if (e.response?.statusCode == 401 || e.response?.statusCode == 403) {
        errorMessage = 'الجلسة غير صالحة أو لا توجد صلاحية';
      }
      if (mounted) {
        setState(() {
          _error = errorMessage;
          _isLoading = false;
        });
      }
    } catch (e) {
      print('Error fetching cases: $e');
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
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'إدارة الحالات'),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          final result = await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const AddCaseScreen()),
          );
          if (result == true) _fetchCases();
        },
        backgroundColor: const Color(0xFFF59E0B),
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('إضافة حالة', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchCases)
              : _cases.isEmpty
                  ? const PremiumEmptyState(
                      title: 'لا توجد حالات مسجلة',
                      icon: Icons.folder_open,
                    )
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchCases,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16).copyWith(bottom: 100),
                        itemCount: _cases.length,
                        itemBuilder: (context, index) {
                          final c = _cases[index];
                          final type = c['caseType'] ?? 'غير محدد';
                          final status = c['beneficiaryStatus'] ?? 'غير محدد';
                          
                          Color statusColor = const Color(0xFF10B981);
                          if (status == 'متوفى') statusColor = Colors.grey;
                          if (status == 'منتهي') statusColor = Colors.redAccent;
                          
                          return PremiumListCard(
                            title: c['name'] ?? 'بدون اسم',
                            subtitle: 'النوع: $type | المستشفى: ${c['hospital'] ?? '-'}',
                            statusText: status,
                            statusColor: statusColor,
                            icon: Icons.personal_injury,
                            iconColor: const Color(0xFFF59E0B),
                            onTap: () {}, // Navigate to details
                          );
                        },
                      ),
                    ),
    );
  }
}
