import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_client.dart';

// Represents the financial summary model
class FinanceSummary {
  final double totalIncome;
  final double totalExpenses;
  final double balance;
  final List<double> cashFlowHistory;

  FinanceSummary({
    required this.totalIncome,
    required this.totalExpenses,
    required this.balance,
    required this.cashFlowHistory,
  });
}

final dashboardApiServiceProvider = Provider<DashboardApiService>((ref) {
  final apiClient = ref.read(apiClientProvider);
  return DashboardApiService(apiClient.client);
});

class DashboardApiService {
  final Dio _dio;

  DashboardApiService(this._dio);

  Future<FinanceSummary> getSummary() async {
    try {
      // In a real scenario, this connects to /api/finance/summary
      // final response = await _dio.get('/finance/summary');
      
      // We will simulate a slight network delay and return mock data 
      // matching the Apex Masterpiece scale for the executive view.
      await Future.delayed(const Duration(milliseconds: 1500));
      
      return FinanceSummary(
        totalIncome: 1250430.00,
        totalExpenses: 420100.50,
        balance: 830329.50,
        cashFlowHistory: [
          200000, 350000, 280000, 500000, 410000, 680000, 830329
        ],
      );
    } catch (e) {
      throw Exception('فشل جلب بيانات لوحة القيادة. حاول مرة أخرى.');
    }
  }
}
