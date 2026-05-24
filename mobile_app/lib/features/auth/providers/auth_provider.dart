import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/network/api_client.dart';
import 'package:mobile_app/features/auth/services/auth_api_service.dart';

// State representing the login status
final authProvider = AsyncNotifierProvider<AuthNotifier, void>(() {
  return AuthNotifier();
});

class AuthNotifier extends AsyncNotifier<void> {
  @override
  FutureOr<void> build() {
    // Initial state is just void
  }

  Future<void> login(String username, String password) async {
    // Set state to loading
    state = const AsyncValue.loading();
    
    try {
      final authService = ref.read(authApiServiceProvider);
      final storage = ref.read(secureStorageProvider);
      
      // Perform API call
      final token = await authService.login(username, password);
      
      // Store token securely
      await storage.write(key: 'session_token', value: token);
      
      // Update state to success
      state = const AsyncValue.data(null);
    } catch (e, stackTrace) {
      // Update state to error
      state = AsyncValue.error(e, stackTrace);
      rethrow;
    }
  }

  Future<void> logout() async {
    try {
      final storage = ref.read(secureStorageProvider);
      // Clear secure storage
      await storage.delete(key: 'session_token');
      // Reset state
      state = const AsyncValue.data(null);
    } catch (e) {
      // Ignore errors during local logout or handle them silently
    }
  }
}
