import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';
import 'finance_details_screen.dart';

class FinanceListScreen extends StatefulWidget {
  const FinanceListScreen({super.key});

  @override
  State<FinanceListScreen> createState() => _FinanceListScreenState();
}

class _FinanceListScreenState extends State<FinanceListScreen> {
  Map<String, dynamic>? _summary;
  List<Map<String, dynamic>> _items = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final summary = await ApiService().getFinanceSummary();
      final recentApprovals = ((summary['recentApprovals'] as List?) ?? const <dynamic>[])
          .whereType<Map>()
          .map((item) => {'kind': 'approval', ...Map<String, dynamic>.from(item)})
          .toList();
      final recentExpenses = ((summary['recentExpenses'] as List?) ?? const <dynamic>[])
          .whereType<Map>()
          .map((item) => {'kind': 'expense', ...Map<String, dynamic>.from(item)})
          .toList();

      setState(() {
        _summary = summary;
        _items = [...recentApprovals, ...recentExpenses];
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل المالية.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المالية'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? Center(child: Text(_error!, style: const TextStyle(color: Colors.white70)))
              : _summary == null
                  ? const PremiumEmptyState(title: 'لا توجد بيانات مالية.', icon: Icons.account_balance_wallet_outlined)
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchData,
                      child: ListView(
                        padding: const EdgeInsets.all(16),
                        children: [
                          _buildMetric('إجمالي الاعتمادات', asDouble(_summary!['totalApproved']).toStringAsFixed(0)),
                          _buildMetric('إجمالي المصروفات', asDouble(_summary!['totalSpent']).toStringAsFixed(0)),
                          _buildMetric('المتبقي', asDouble(_summary!['remaining']).toStringAsFixed(0)),
                          const SizedBox(height: 16),
                          if (_items.isEmpty)
                            const PremiumEmptyState(
                              title: 'لا توجد عمليات أو اعتمادات حديثة.',
                              icon: Icons.receipt_long_outlined,
                            )
                          else
                            ..._items.map(
                              (item) => PremiumListCard(
                                title: item['kind'] == 'approval'
                                    ? 'اعتماد ${asText(item['type'] ?? item['approvalType'])}'
                                    : 'مصروف ${asText(item['category'] ?? item['expenseType'])}',
                                subtitle: item['kind'] == 'approval'
                                    ? '${asText(item['patientCase']?['patient']?['fullName'])} • ${asDouble(item['amount']).toStringAsFixed(0)}'
                                    : '${asText(item['patientCase']?['patient']?['fullName'])} • ${asDouble(item['total']).toStringAsFixed(0)}',
                                icon: item['kind'] == 'approval'
                                    ? Icons.verified_outlined
                                    : Icons.payments_outlined,
                                iconColor: item['kind'] == 'approval'
                                    ? Colors.amber
                                    : const Color(0xFF10B981),
                                onTap: () => Navigator.of(context).push(
                                  MaterialPageRoute(
                                    builder: (_) => FinanceDetailsScreen(
                                      summary: _summary!,
                                      item: item,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
    );
  }

  Widget _buildMetric(String title, String value) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF111C2E),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(title, style: const TextStyle(color: Colors.white70)),
          Text(value, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}
