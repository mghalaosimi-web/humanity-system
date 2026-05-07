import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';

class AuditLogsScreen extends StatefulWidget {
  const AuditLogsScreen({super.key});

  @override
  State<AuditLogsScreen> createState() => _AuditLogsScreenState();
}

class _AuditLogsScreenState extends State<AuditLogsScreen> {
  static const _actionOptions = <String, String>{
    '': 'كل العمليات',
    'CREATE': 'إضافة',
    'UPDATE': 'تعديل',
    'DELETE': 'حذف',
    'APPROVE': 'اعتماد',
    'LOGIN': 'دخول',
    'SETTINGS_CHANGE': 'تغيير إعدادات',
  };

  static const _moduleOptions = <String, String>{
    '': 'كل الوحدات',
    'patients': 'المرضى',
    'prisoners': 'السجناء',
    'finance': 'المالية',
    'pharmacy': 'الصيدلية',
    'system': 'النظام',
    'attachments': 'المرفقات',
  };

  List<dynamic> _items = [];
  Map<String, dynamic> _meta = <String, dynamic>{};
  Map<String, dynamic>? _selectedItem;
  bool _isLoading = true;
  String? _error;
  int _page = 1;
  String _actionFilter = '';
  String _moduleFilter = '';

  bool get _canRead =>
      Permissions.canAccessSection(ApiService().currentUser, 'activity');

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    if (!_canRead) {
      setState(() {
        _error = Permissions.deniedMessage('سجل النشاط');
        _isLoading = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await ApiService().getAuditLog(
        page: _page,
        action: _actionFilter,
        module: _moduleFilter,
      );
      final items = response['data'] as List<dynamic>? ?? <dynamic>[];
      if (!mounted) {
        return;
      }
      setState(() {
        _items = items;
        _meta =
            response['meta'] as Map<String, dynamic>? ?? <String, dynamic>{};
        _selectedItem = items.isEmpty
            ? null
            : Map<String, dynamic>.from(items.first as Map);
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _error = 'تعذر تحميل سجل النشاط.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final totalPages = asInt(_meta['totalPages']);

    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'سجل النشاط'),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _actionFilter,
                    dropdownColor: const Color(0xFF111C2E),
                    style: const TextStyle(color: Colors.white),
                    decoration: _decoration('العملية'),
                    items: _actionOptions.entries
                        .map(
                          (entry) => DropdownMenuItem<String>(
                            value: entry.key,
                            child: Text(entry.value),
                          ),
                        )
                        .toList(),
                    onChanged: (value) {
                      setState(() {
                        _actionFilter = value ?? '';
                        _page = 1;
                      });
                      _fetchData();
                    },
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    value: _moduleFilter,
                    dropdownColor: const Color(0xFF111C2E),
                    style: const TextStyle(color: Colors.white),
                    decoration: _decoration('الوحدة'),
                    items: _moduleOptions.entries
                        .map(
                          (entry) => DropdownMenuItem<String>(
                            value: entry.key,
                            child: Text(entry.value),
                          ),
                        )
                        .toList(),
                    onChanged: (value) {
                      setState(() {
                        _moduleFilter = value ?? '';
                        _page = 1;
                      });
                      _fetchData();
                    },
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? PremiumErrorState(subtitle: _error!, onRetry: _fetchData)
                    : _items.isEmpty
                        ? const PremiumEmptyState(
                            title: 'لا توجد عمليات مطابقة.',
                            icon: Icons.history_rounded,
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchData,
                            child: ListView(
                              padding:
                                  const EdgeInsets.fromLTRB(16, 0, 16, 100),
                              children: [
                                ..._items.map((item) {
                                  final log =
                                      Map<String, dynamic>.from(item as Map);
                                  return PremiumListCard(
                                    title: asText(
                                        log['entityName'] ?? log['details'],
                                        fallback: 'عملية'),
                                    subtitle:
                                        '${asText(log['action'])} • ${asText(log['module'])}',
                                    icon: Icons.history_rounded,
                                    iconColor: const Color(0xFF38BDF8),
                                    statusText: formatDate(log['createdAt']),
                                    statusColor: Colors.white54,
                                    onTap: () =>
                                        setState(() => _selectedItem = log),
                                  );
                                }),
                                if (_selectedItem != null) ...[
                                  const SizedBox(height: 16),
                                  Container(
                                    padding: const EdgeInsets.all(16),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFF111C2E),
                                      borderRadius: BorderRadius.circular(22),
                                      border: Border.all(
                                          color: Colors.white
                                              .withValues(alpha: 0.05)),
                                    ),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        const Text(
                                          'تفاصيل العملية',
                                          style: TextStyle(
                                            color: Colors.white,
                                            fontSize: 18,
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                        const SizedBox(height: 14),
                                        _detailRow('العملية',
                                            asText(_selectedItem!['action'])),
                                        _detailRow('الوحدة',
                                            asText(_selectedItem!['module'])),
                                        _detailRow('الوصف',
                                            asText(_selectedItem!['details'])),
                                        _detailRow(
                                            'المنفذ',
                                            asText(_selectedItem!['actorName'],
                                                fallback: 'النظام')),
                                        _detailRow('المعرف',
                                            asText(_selectedItem!['entityId'])),
                                        _detailRow(
                                            'التاريخ',
                                            asText(
                                                _selectedItem!['createdAt'])),
                                      ],
                                    ),
                                  ),
                                ],
                                if (totalPages > 1)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 12),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: OutlinedButton(
                                            onPressed: _page > 1
                                                ? () {
                                                    setState(() => _page -= 1);
                                                    _fetchData();
                                                  }
                                                : null,
                                            child: const Text('السابق'),
                                          ),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 12),
                                          child: Text(
                                            'صفحة $_page من $totalPages',
                                            style: const TextStyle(
                                                color: Colors.white70),
                                          ),
                                        ),
                                        Expanded(
                                          child: OutlinedButton(
                                            onPressed: _page < totalPages
                                                ? () {
                                                    setState(() => _page += 1);
                                                    _fetchData();
                                                  }
                                                : null,
                                            child: const Text('التالي'),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                              ],
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  InputDecoration _decoration(String label) {
    return InputDecoration(
      labelText: label,
      labelStyle: const TextStyle(color: Colors.white54),
      filled: true,
      fillColor: const Color(0xFF111C2E),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: BorderSide.none,
      ),
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 90,
            child: Text(
              label,
              style: const TextStyle(color: Colors.white54),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(color: Colors.white70),
            ),
          ),
        ],
      ),
    );
  }
}
