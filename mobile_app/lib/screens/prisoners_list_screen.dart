import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import 'add_prisoner_screen.dart';

class PrisonersListScreen extends StatefulWidget {
  const PrisonersListScreen({super.key});

  @override
  State<PrisonersListScreen> createState() => _PrisonersListScreenState();
}

class _PrisonersListScreenState extends State<PrisonersListScreen> {
  List<dynamic> _prisoners = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchPrisoners();
  }

  Future<void> _fetchPrisoners() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final dio = ApiService().dio;
      print('PRISONERS_URL: ${dio.options.baseUrl}/prisoners');
      final response = await dio.get('/prisoners');
      print('PRISONERS_STATUS: ${response.statusCode}');
      print('PRISONERS_RESPONSE: ${response.data}');

      if (response.statusCode == 200) {
        setState(() {
          final data = response.data;
          if (data is List) {
             _prisoners = data;
          } else if (data is Map && data.containsKey('prisoners')) {
             _prisoners = data['prisoners'];
          } else if (data is Map && data.containsKey('data')) {
             _prisoners = data['data'];
          } else {
             _prisoners = [];
          }
        });
      }
    } on DioException catch (e) {
      print('PRISONERS_STATUS: ${e.response?.statusCode}');
      print('PRISONERS_RESPONSE: ${e.response?.data}');
      String errorMessage = 'تعذر تحميل البيانات';
      if (e.response?.statusCode == 401 || e.response?.statusCode == 403) {
        errorMessage = 'الجلسة غير صالحة أو لا توجد صلاحية';
      }
      setState(() => _error = errorMessage);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorMessage)));
      }
    } catch (e) {
      print('Error fetching prisoners: $e');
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
              : _prisoners.isEmpty
                  ? const Center(child: Text('لا توجد بيانات'))
                  : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _prisoners.length,
                  itemBuilder: (context, index) {
                    final p = _prisoners[index];
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: const Color(0xFF10B981),
                          child: Text(
                            p['name']?.substring(0, 1) ?? '?',
                            style: const TextStyle(color: Colors.white),
                          ),
                        ),
                        title: Text(
                          p['name'] ?? 'بدون اسم',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(p['charge'] ?? p['prisonName'] ?? 'لا يوجد بيانات'),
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
            MaterialPageRoute(builder: (_) => const AddPrisonerScreen()),
          );
          if (result == true) {
            _fetchPrisoners(); // refresh
          }
        },
        backgroundColor: const Color(0xFF10B981),
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }
}
