import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/features/dashboard/services/dashboard_api_service.dart';

final dashboardProvider = AsyncNotifierProvider<DashboardNotifier, FinanceSummary>(() {
  return DashboardNotifier();
});

class DashboardNotifier extends AsyncNotifier<FinanceSummary> {
  @override
  FutureOr<FinanceSummary> build() async {
    // Initial fetch when provider is first watched
    return _fetchSummary();
  }

  Future<FinanceSummary> _fetchSummary() async {
    final service = ref.read(dashboardApiServiceProvider);
    return await service.getSummary();
  }

  Future<void> refresh() async {
    // Set loading state but keep previous data if we want seamless refresh
    // state = const AsyncValue.loading(); // Uncomment if you want clear loading state
    try {
      final data = await _fetchSummary();
      state = AsyncValue.data(data);
    } catch (e, stackTrace) {
      state = AsyncValue.error(e, stackTrace);
    }
  }
}
