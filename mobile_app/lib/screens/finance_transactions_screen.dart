import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';

class FinanceTransactionsScreen extends StatefulWidget {
  const FinanceTransactionsScreen({super.key});

  @override
  State<FinanceTransactionsScreen> createState() => _FinanceTransactionsScreenState();
}

class _FinanceTransactionsScreenState extends State<FinanceTransactionsScreen> {
  List<dynamic> _transactions = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchTransactions();
  }

  Future<void> _fetchTransactions() async {
    setState(() => _isLoading = true);
    final data = await ApiService().getTransactions();
    if (mounted) {
      setState(() {
        _transactions = data;
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'العمليات المالية'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF00D4FF)))
          : _transactions.isEmpty
              ? PremiumEmptyState(
                  title: 'لا يوجد حركات مالية',
                  icon: Icons.receipt_long_outlined,
                  actionLabel: 'تحديث',
                  onAction: _fetchTransactions,
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _transactions.length,
                  itemBuilder: (context, index) {
                    final tx = _transactions[index];
                    final amount = tx['amount'].toString();
                    final type = tx['transactionType'];
                    final account = tx['account']?['name'] ?? '';
                    final center = tx['costCenter']?['name'] ?? '';
                    
                    Color color = const Color(0xFF00D4FF);
                    if (type == 'expense') color = Colors.redAccent;
                    if (type == 'income') color = const Color(0xFF10B981);

                    return PremiumListCard(
                      title: 'مبلغ: $amount ريال',
                      subtitle: 'الحساب: $account | المركز: $center\nملاحظات: ${tx['notes']}',
                      statusText: type == 'expense' ? 'صرف' : type == 'income' ? 'قبض' : 'قيد',
                      statusColor: color,
                      icon: Icons.monetization_on,
                      iconColor: color,
                    );
                  },
                ),
    );
  }
}
