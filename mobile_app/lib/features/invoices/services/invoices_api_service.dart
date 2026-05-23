import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_client.dart';

enum TransactionType { receipt, payment }

class TransactionModel {
  final String id;
  final TransactionType type;
  final double amount;
  final DateTime date;
  final String description;

  TransactionModel({
    required this.id,
    required this.type,
    required this.amount,
    required this.date,
    required this.description,
  });
}

final invoicesApiServiceProvider = Provider<InvoicesApiService>((ref) {
  final apiClient = ref.read(apiClientProvider);
  return InvoicesApiService(apiClient.client);
});

class InvoicesApiService {
  final Dio _dio;

  InvoicesApiService(this._dio);

  Future<List<TransactionModel>> getTransactions() async {
    try {
      // In a real scenario, this hits /api/transactions
      // final response = await _dio.get('/transactions');
      
      // Simulating network delay
      await Future.delayed(const Duration(milliseconds: 1200));
      
      // Return mock premium data
      return [
        TransactionModel(
          id: 'TXN-1092',
          type: TransactionType.receipt,
          amount: 150000.0,
          date: DateTime.now().subtract(const Duration(hours: 2)),
          description: 'دفعة نقدية - توريد أدوية للمركز الأول',
        ),
        TransactionModel(
          id: 'TXN-1091',
          type: TransactionType.payment,
          amount: 45000.0,
          date: DateTime.now().subtract(const Duration(days: 1)),
          description: 'مصروفات تشغيلية - صيانة دورية للأجهزة',
        ),
        TransactionModel(
          id: 'TXN-1090',
          type: TransactionType.receipt,
          amount: 320000.0,
          date: DateTime.now().subtract(const Duration(days: 2)),
          description: 'إيرادات عامة - مساهمة صندوق الرعاية',
        ),
        TransactionModel(
          id: 'TXN-1089',
          type: TransactionType.payment,
          amount: 12500.0,
          date: DateTime.now().subtract(const Duration(days: 3)),
          description: 'سداد فاتورة الإنترنت والاتصالات',
        ),
        TransactionModel(
          id: 'TXN-1088',
          type: TransactionType.receipt,
          amount: 85000.0,
          date: DateTime.now().subtract(const Duration(days: 4)),
          description: 'رسوم خدمات العيادات الخارجية',
        ),
      ];
    } catch (e) {
      throw Exception('فشل جلب سجل العمليات المالية.');
    }
  }

  Future<void> createTransaction({
    required TransactionType type,
    required double amount,
    required String description,
  }) async {
    try {
      // In a real scenario, this would POST to /api/transactions
      /*
      final response = await _dio.post('/transactions', data: {
        'type': type == TransactionType.receipt ? 'receipt' : 'payment',
        'amount': amount,
        'description': description,
      });
      if (response.statusCode != 200 && response.statusCode != 201) {
        throw Exception('فشل إضافة العملية المالية.');
      }
      */
      
      // Simulating network delay for POST request
      await Future.delayed(const Duration(milliseconds: 1500));
      
    } catch (e) {
      throw Exception('تعذر حفظ البيانات، يرجى المحاولة لاحقاً.');
    }
  }
}
