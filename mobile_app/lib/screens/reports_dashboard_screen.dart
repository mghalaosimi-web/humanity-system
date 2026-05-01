import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';

class ReportsDashboardScreen extends StatefulWidget {
  const ReportsDashboardScreen({super.key});

  @override
  State<ReportsDashboardScreen> createState() => _ReportsDashboardScreenState();
}

class _ReportsDashboardScreenState extends State<ReportsDashboardScreen> {
  // Mock data for initial UI setup, representing the complex reporting engine output
  double _totalExpenses = 0.0;
  double _totalIncome = 0.0;
  int _totalTransactions = 0;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchReports();
  }

  Future<void> _fetchReports() async {
    setState(() => _isLoading = true);
    // Since we just built the transaction API, we can calculate basic totals for now
    // In a production scenario, a specialized /api/reports route would handle aggregation
    final data = await ApiService().getTransactions(take: 100); 
    
    double exp = 0;
    double inc = 0;
    for (var tx in data) {
      final amount = (tx['amount'] as num).toDouble();
      if (tx['transactionType'] == 'expense') exp += amount;
      if (tx['transactionType'] == 'income') inc += amount;
    }

    if (mounted) {
      setState(() {
        _totalExpenses = exp;
        _totalIncome = inc;
        _totalTransactions = data.length;
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'لوحة التقارير'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Colors.white))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                _buildSummaryCard('إجمالي المصروفات', '$_totalExpenses ريال', Icons.trending_down, Colors.redAccent),
                const SizedBox(height: 16),
                _buildSummaryCard('إجمالي الإيرادات', '$_totalIncome ريال', Icons.trending_up, const Color(0xFF10B981)),
                const SizedBox(height: 16),
                _buildSummaryCard('إجمالي العمليات', '$_totalTransactions عملية', Icons.receipt_long, const Color(0xFF00D4FF)),
                
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Text('أنواع التقارير التفصيلية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                ),

                _buildReportItem('تقرير المصروفات', Icons.money_off, () {}),
                _buildReportItem('تقرير الإيرادات', Icons.attach_money, () {}),
                _buildReportItem('تقرير الاعتمادات', Icons.verified, () {}),
                _buildReportItem('تقرير حسب مركز التكلفة', Icons.business_center, () {}),
                _buildReportItem('كشف حساب', Icons.account_balance_wallet, () {}),
              ],
            ),
    );
  }

  Widget _buildSummaryCard(String title, String value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: const Color(0xFF0B1D2A),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: color.withOpacity(0.3), width: 2),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: color.withOpacity(0.1), shape: BoxShape.circle),
            child: Icon(icon, color: color, size: 32),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(color: Colors.white54, fontSize: 14)),
                const SizedBox(height: 4),
                Text(value, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildReportItem(String title, IconData icon, VoidCallback onTap) {
    return Card(
      color: const Color(0xFF111C2E),
      margin: const EdgeInsets.only(bottom: 8),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: ListTile(
        leading: Icon(icon, color: const Color(0xFFF5B942)),
        title: Text(title, style: const TextStyle(color: Colors.white)),
        trailing: const Icon(Icons.arrow_forward_ios, color: Colors.white54, size: 16),
        onTap: onTap,
      ),
    );
  }
}
