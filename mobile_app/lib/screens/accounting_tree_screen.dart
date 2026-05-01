import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';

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

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الشجرة المحاسبية'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _accounts.isEmpty
              ? PremiumEmptyState(
                  title: 'لا يوجد حسابات',
                  icon: Icons.account_tree_outlined,
                  actionLabel: 'إضافة حساب',
                  onAction: () {},
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _accounts.length,
                  itemBuilder: (context, index) {
                    final account = _accounts[index];
                    return Card(
                      color: const Color(0xFF111C2E),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        leading: const Icon(Icons.account_balance_wallet, color: Color(0xFF10B981)),
                        title: Text('${account['code']} - ${account['name']}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                        subtitle: Text('النوع: ${account['type']} | فعال: ${account['isActive']}', style: const TextStyle(color: Colors.white54, fontSize: 12)),
                        trailing: const Icon(Icons.chevron_right, color: Colors.white54),
                        onTap: () {},
                      ),
                    );
                  },
                ),
    );
  }
}
