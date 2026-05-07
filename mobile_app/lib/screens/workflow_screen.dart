import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';

class WorkflowScreen extends StatefulWidget {
  const WorkflowScreen({super.key});

  @override
  State<WorkflowScreen> createState() => _WorkflowScreenState();
}

class _WorkflowScreenState extends State<WorkflowScreen> {
  static const _filters = <String, String>{
    'pending': 'بانتظار الموافقة',
    'approved': 'تمت الموافقة',
    'rejected': 'مرفوضة',
  };

  final Map<int, TextEditingController> _noteControllers = {};
  List<dynamic> _events = [];
  bool _isLoading = true;
  int? _resolvingId;
  String? _error;
  String _filter = 'pending';

  bool get _canRead =>
      Permissions.canAccessSection(ApiService().currentUser, 'workflow');
  bool get _canApprove =>
      Permissions.can(ApiService().currentUser, 'workflow', 'approve');

  @override
  void initState() {
    super.initState();
    _fetchEvents();
  }

  Future<void> _fetchEvents() async {
    if (!_canRead) {
      setState(() {
        _error = Permissions.deniedMessage('سير العمل');
        _isLoading = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await ApiService().getWorkflowEvents(status: _filter);
      if (!mounted) {
        return;
      }
      setState(() {
        _events = response['data'] as List<dynamic>? ?? <dynamic>[];
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _error = 'تعذر تحميل طلبات سير العمل.';
        _isLoading = false;
      });
    }
  }

  TextEditingController _controllerFor(int id) {
    return _noteControllers.putIfAbsent(id, () => TextEditingController());
  }

  Future<void> _resolve(int id, String action) async {
    setState(() => _resolvingId = id);
    try {
      await ApiService().resolveWorkflow(
        id,
        action,
        resolutionNote: _controllerFor(id).text.trim(),
      );
      _controllerFor(id).clear();
      await _fetchEvents();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
                action == 'approve' ? 'تم اعتماد الطلب.' : 'تم رفض الطلب.'),
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تعذر تنفيذ القرار.')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _resolvingId = null);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'سير العمل'),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: _filters.entries.map((entry) {
                  final active = _filter == entry.key;
                  return Padding(
                    padding: const EdgeInsets.only(left: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected: active,
                      selectedColor: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      labelStyle: TextStyle(
                        color: active ? Colors.black : Colors.white70,
                        fontWeight: FontWeight.bold,
                      ),
                      onSelected: (_) {
                        setState(() => _filter = entry.key);
                        _fetchEvents();
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? PremiumErrorState(
                        subtitle: _error!, onRetry: _fetchEvents)
                    : _events.isEmpty
                        ? const PremiumEmptyState(
                            title: 'لا توجد طلبات ضمن هذه الحالة.',
                            icon: Icons.approval_outlined,
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchEvents,
                            child: ListView.builder(
                              padding:
                                  const EdgeInsets.fromLTRB(16, 0, 16, 100),
                              itemCount: _events.length,
                              itemBuilder: (context, index) {
                                final event = Map<String, dynamic>.from(
                                    _events[index] as Map);
                                return _WorkflowCard(
                                  event: event,
                                  noteController:
                                      _controllerFor(asInt(event['id'])),
                                  canResolve:
                                      _filter == 'pending' && _canApprove,
                                  isResolving:
                                      _resolvingId == asInt(event['id']),
                                  onApprove: () =>
                                      _resolve(asInt(event['id']), 'approve'),
                                  onReject: () =>
                                      _resolve(asInt(event['id']), 'reject'),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    for (final controller in _noteControllers.values) {
      controller.dispose();
    }
    super.dispose();
  }
}

class _WorkflowCard extends StatelessWidget {
  final Map<String, dynamic> event;
  final TextEditingController noteController;
  final bool canResolve;
  final bool isResolving;
  final VoidCallback onApprove;
  final VoidCallback onReject;

  const _WorkflowCard({
    required this.event,
    required this.noteController,
    required this.canResolve,
    required this.isResolving,
    required this.onApprove,
    required this.onReject,
  });

  @override
  Widget build(BuildContext context) {
    final status = asText(event['status'], fallback: 'pending');
    final statusColor = switch (status) {
      'approved' => const Color(0xFF10B981),
      'rejected' => Colors.redAccent,
      _ => Colors.amber,
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF111C2E),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  asText(event['action'], fallback: 'إجراء'),
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.bold),
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  status,
                  style: TextStyle(
                      color: statusColor,
                      fontSize: 11,
                      fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            asText(event['reason'], fallback: 'بدون سبب محدد'),
            style: const TextStyle(color: Colors.white70, height: 1.6),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            runSpacing: 8,
            children: [
              _metaChip('النوع', asText(event['type'], fallback: '-')),
              _metaChip('بواسطة',
                  asText(event['triggeredByName'], fallback: 'غير معروف')),
              _metaChip('التاريخ', formatDate(event['createdAt'])),
            ],
          ),
          if (!canResolve &&
              asText(event['resolutionNote'], fallback: '').isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(
                'ملاحظة القرار: ${asText(event['resolutionNote'])}',
                style: const TextStyle(color: Colors.white70),
              ),
            ),
          ],
          if (canResolve) ...[
            const SizedBox(height: 14),
            TextField(
              controller: noteController,
              minLines: 2,
              maxLines: 4,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'اكتب ملاحظة القرار إن وجدت...',
                hintStyle: const TextStyle(color: Colors.white38),
                filled: true,
                fillColor: const Color(0xFF0F172A),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(16),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: isResolving ? null : onApprove,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF10B981),
                      foregroundColor: Colors.black,
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14)),
                    ),
                    child: isResolving
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.black),
                          )
                        : const Text('اعتماد'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ElevatedButton(
                    onPressed: isResolving ? null : onReject,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.redAccent,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14)),
                    ),
                    child: const Text('رفض'),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _metaChip(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: const Color(0xFF0F172A),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Text(
        '$label: $value',
        style: const TextStyle(color: Colors.white60, fontSize: 12),
      ),
    );
  }
}
