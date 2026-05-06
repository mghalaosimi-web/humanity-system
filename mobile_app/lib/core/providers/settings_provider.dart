import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';

class SystemSettings {
  final bool enablePharmacy;
  final bool enableFinance;
  final bool enableReports;

  SystemSettings({
    this.enablePharmacy = true,
    this.enableFinance = true,
    this.enableReports = true,
  });

  factory SystemSettings.fromJson(Map<String, dynamic> json) {
    return SystemSettings(
      enablePharmacy: json['enable_pharmacy']?.toString() != 'false',
      enableFinance: json['enable_finance']?.toString() != 'false',
      enableReports: json['enable_reports']?.toString() != 'false',
    );
  }
}

class SettingsNotifier extends StateNotifier<AsyncValue<SystemSettings>> {
  SettingsNotifier() : super(const AsyncValue.loading()) {
    fetchSettings();
  }

  Future<void> fetchSettings() async {
    try {
      // Assuming GET /api/settings returns settings array or object
      final response = await ApiClient.instance.get('/api/settings');
      
      // Parse settings array into a Map
      Map<String, dynamic> settingsMap = {};
      if (response['data'] is List) {
        for (var item in response['data']) {
          settingsMap[item['key']] = item['value'];
        }
      }

      state = AsyncValue.data(SystemSettings.fromJson(settingsMap));
    } catch (e, st) {
      // Fallback to default settings if API fails
      state = AsyncValue.data(SystemSettings());
    }
  }
}

final settingsProvider = StateNotifierProvider<SettingsNotifier, AsyncValue<SystemSettings>>((ref) {
  return SettingsNotifier();
});
