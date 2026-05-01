import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import '../components/premium_snackbar.dart';

class PendingApprovalsScreen extends StatefulWidget {
  const PendingApprovalsScreen({super.key});

  @override
  State<PendingApprovalsScreen> createState() => _PendingApprovalsScreenState();
}

class _PendingApprovalsScreenState extends State<PendingApprovalsScreen> {
  List<dynamic> _requests = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchRequests();
  }

  Future<void> _fetchRequests() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final response = await ApiService().dio.get('/approvals');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _requests = data;
            } else if (data is Map && data.containsKey('data')) {
               _requests = data['data'];
            } else {
               _requests = [];
            }
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل الاعتمادات';
        _isLoading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل الاعتمادات';
        _isLoading = false;
      });
    }
  }

  Future<void> _updateStatus(int id, String status) async {
    try {
      final response = await ApiService().dio.put(
        '/approvals/$id',
        data: {'status': status, 'notes': 'تم الرد عبر التطبيق'},
      );
      if (response.statusCode == 200) {
        PremiumSnackbar.showSuccess(context, 'تم $status بنجاح');
        _fetchRequests();
      }
    } catch (e) {
      PremiumSnackbar.showError(context, 'حدث خطأ أثناء تنفيذ الإجراء');
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الاعتمادات المعلقة'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFFF5B942)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchRequests)
              : _requests.isEmpty
                  ? PremiumEmptyState(
                      title: 'لا توجد طلبات اعتماد معلقة',
                      icon: Icons.verified_rounded,
                      actionLabel: 'تحديث',
                      onAction: _fetchRequests,
                    )
                  : RefreshIndicator(
                      color: const Color(0xFFF5B942),
                      backgroundColor: const Color(0xFF06111f),
                      onRefresh: _fetchRequests,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _requests.length,
                        itemBuilder: (context, index) {
                          final req = _requests[index];
                          final requesterName = req['requester']?['name'] ?? 'مجهول';
                          final status = req['status'] ?? 'غير معروف';
                          final amount = req['amount']?.toString() ?? '0';
                          
                          Color statusColor = const Color(0xFFF5B942); // Pending
                          if (status == 'معتمد') statusColor = const Color(0xFF00E5A8);
                          if (status == 'مرفوض') statusColor = Colors.redAccent;

                          return PremiumListCard(
                            title: 'طلب: ${req['actionType']} بقيمة $amount',
                            subtitle: 'بواسطة: $requesterName | الحالة: $status',
                            statusText: status,
                            statusColor: statusColor,
                            icon: Icons.pending_actions,
                            iconColor: statusColor,
                            onTap: status == 'بانتظار الاعتماد' ? () {
                              _showApprovalDialog(req['id'], req['actionType'], amount, requesterName);
                            } : null,
                          );
                        },
                      ),
                    ),
    );
  }

  void _showApprovalDialog(int id, String actionType, String amount, String requesterName) {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          backgroundColor: const Color(0xFF0B1D2A),
          title: const Text('إجراء اعتماد', style: TextStyle(color: Colors.white)),
          content: Text('طلب من $requesterName لعملية $actionType بقيمة $amount.\nما هو الإجراء؟', style: const TextStyle(color: Colors.white70)),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.pop(context);
                _updateStatus(id, 'مرفوض');
              },
              child: const Text('رفض', style: TextStyle(color: Colors.redAccent)),
            ),
            ElevatedButton(
              onPressed: () {
                Navigator.pop(context);
                _updateStatus(id, 'معتمد');
              },
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF00E5A8)),
              child: const Text('اعتماد', style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
            ),
          ],
        );
      },
    );
  }
}
