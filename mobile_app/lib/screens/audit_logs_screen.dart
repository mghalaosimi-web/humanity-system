import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';

class AuditLogsScreen extends StatefulWidget {
  const AuditLogsScreen({super.key});

  @override
  State<AuditLogsScreen> createState() => _AuditLogsScreenState();
}

class _AuditLogsScreenState extends State<AuditLogsScreen> {
  List<dynamic> _items = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() => _isLoading = true);
    try {
      final response = await ApiService().dio.get('/audit-logs');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _items = data;
            } else if (data is Map && data.containsKey('data')) {
               _items = data['data'];
            } else {
               _items = [];
            }
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل سجل النشاط');
    } catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل سجل النشاط');
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'سجل النشاط'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchData)
              : _items.isEmpty
                  ? const PremiumEmptyState(title: 'لا يوجد أنشطة مسجلة', icon: Icons.history)
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchData,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _items.length,
                        itemBuilder: (context, index) {
                          final f = _items[index];
                          return PremiumListCard(
                            title: '${f['actorName'] ?? 'مستخدم'} - ${f['action'] ?? ''}',
                            subtitle: '${f['module'] ?? ''} | ${f['details'] ?? ''}',
                            icon: Icons.history,
                            iconColor: const Color(0xFF00D4FF),
                          );
                        },
                      ),
                    ),
    );
  }
}
