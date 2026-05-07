import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';

class AccountingTreeScreen extends StatefulWidget {
  const AccountingTreeScreen({super.key});

  @override
  State<AccountingTreeScreen> createState() => _AccountingTreeScreenState();
}

class _AccountingTreeScreenState extends State<AccountingTreeScreen> {
  List<dynamic> _accounts = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchAccounts();
  }

  Future<void> _fetchAccounts() async {
    setState(() => _isLoading = true);
    final data = await ApiService().getAccounts();
    if (mounted) {
      setState(() {
        _accounts = data;
        _isLoading = false;
      });
    }
  }

  void _showAccountDetails(Map<String, dynamic> account) {
    showDialog<void>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF111C2E),
        title: Text(asText(account['name']), style: const TextStyle(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('الرمز: ${asText(account['code'])}', style: const TextStyle(color: Colors.white70)),
            const SizedBox(height: 8),
            Text('النوع: ${asText(account['type'])}', style: const TextStyle(color: Colors.white70)),
            const SizedBox(height: 8),
            Text('الحالة: ${account['isActive'] == true ? 'فعال' : 'غير فعال'}', style: const TextStyle(color: Colors.white70)),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('إغلاق'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الشجرة المحاسبية'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _accounts.isEmpty
              ? const PremiumEmptyState(
                  title: 'لا يوجد حسابات',
                  icon: Icons.account_tree_outlined,
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _accounts.length,
                  itemBuilder: (context, index) {
                    final account = Map<String, dynamic>.from(_accounts[index] as Map);
                    return PremiumListCard(
                      title: '${asText(account['code'])} - ${asText(account['name'])}',
                      subtitle:
                          'النوع: ${asText(account['type'])} • ${account['isActive'] == true ? 'فعال' : 'غير فعال'}',
                      icon: Icons.account_balance_wallet_outlined,
                      iconColor: const Color(0xFF10B981),
                      onTap: () => _showAccountDetails(account),
                    );
                  },
                ),
    );
  }
}
