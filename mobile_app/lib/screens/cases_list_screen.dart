import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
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
      print('CASES_RESPONSE: ${response.data}');

      if (response.statusCode == 200) {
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
        });
      }
    } on DioException catch (e) {
      print('CASES_STATUS: ${e.response?.statusCode}');
      print('CASES_RESPONSE: ${e.response?.data}');
      String errorMessage = 'تعذر تحميل البيانات';
      if (e.response?.statusCode == 401 || e.response?.statusCode == 403) {
        errorMessage = 'الجلسة غير صالحة أو لا توجد صلاحية';
      }
      setState(() => _error = errorMessage);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorMessage)));
      }
    } catch (e) {
      print('Error fetching cases: $e');
      setState(() => _error = 'تعذر تحميل البيانات');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: _isLoading
          ? const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  CircularProgressIndicator(),
                  SizedBox(height: 16),
                  Text('جاري تحميل البيانات'),
                ],
              ),
            )
          : _error != null
              ? Center(child: Text(_error!, style: const TextStyle(color: Colors.red, fontSize: 16)))
              : _cases.isEmpty
                  ? const Center(child: Text('لا توجد بيانات'))
                  : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _cases.length,
                  itemBuilder: (context, index) {
                    final c = _cases[index];
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: const Color(0xFFF59E0B),
                          child: Text(
                            c['name']?.substring(0, 1) ?? '?',
                            style: const TextStyle(color: Colors.white),
                          ),
                        ),
                        title: Text(
                          c['name'] ?? 'بدون اسم',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(c['type'] ?? c['status'] ?? 'لا يوجد بيانات'),
                        trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                        onTap: () {
                          // TODO: Navigate to detail
                        },
                      ),
                    );
                  },
                ),
      floatingActionButton: FloatingActionButton(
        onPressed: () async {
          final result = await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const AddCaseScreen()),
          );
          if (result == true) {
            _fetchCases(); // refresh
          }
        },
        backgroundColor: const Color(0xFFF59E0B),
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }
}
