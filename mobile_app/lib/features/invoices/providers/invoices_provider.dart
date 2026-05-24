import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/features/invoices/services/invoices_api_service.dart';

final invoicesProvider = AsyncNotifierProvider<InvoicesNotifier, List<TransactionModel>>(() {
  return InvoicesNotifier();
});

class InvoicesNotifier extends AsyncNotifier<List<TransactionModel>> {
  @override
  FutureOr<List<TransactionModel>> build() async {
    return _fetchTransactions();
  }

  Future<List<TransactionModel>> _fetchTransactions() async {
    final service = ref.read(invoicesApiServiceProvider);
    return await service.getTransactions();
  }

  Future<void> refresh() async {
    try {
      final data = await _fetchTransactions();
      state = AsyncValue.data(data);
    } catch (e, stackTrace) {
      state = AsyncValue.error(e, stackTrace);
    }
  }
}
