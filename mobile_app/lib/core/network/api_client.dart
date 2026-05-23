import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

// Provider for FlutterSecureStorage
final secureStorageProvider = Provider<FlutterSecureStorage>((ref) {
  return const FlutterSecureStorage();
});

// Provider for ApiClient
final apiClientProvider = Provider<ApiClient>((ref) {
  final storage = ref.read(secureStorageProvider);
  return ApiClient(storage);
});

class ApiClient {
  final FlutterSecureStorage _storage;
  late final Dio _dio;

  ApiClient(this._storage) {
    _dio = Dio(BaseOptions(
      // Default to emulator's localhost loopback to the host machine
      baseUrl: 'http://10.0.2.2:3000/api',
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    ));

    // Interceptor for injecting the session token
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        // Read the token securely
        final token = await _storage.read(key: 'session_token');
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
          // Also set the Cookie header if the backend uses signed cookies instead of Bearer
          options.headers['Cookie'] = 'session=$token'; 
        }
        return handler.next(options);
      },
      onError: (DioException e, handler) {
        // Here we could handle global errors like 401 Unauthorized
        return handler.next(e);
      },
    ));
  }

  Dio get client => _dio;
}
