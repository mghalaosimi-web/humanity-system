import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../storage/database_helper.dart';

class ApiClient {
  static final ApiClient instance = ApiClient._init();
  late Dio _dio;
  final storage = const FlutterSecureStorage();
  
  // Replace with your actual backend URL or use flutter run --dart-define=BASE_URL=...
  final String baseUrl = 'https://humanity-system.vercel.app'; 

  ApiClient._init() {
    _dio = Dio(BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    ));

    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await storage.read(key: 'auth_token');
        if (token != null) {
          options.headers['Authorization'] = 'Bearer $token';
          // Nextjs expects cookie containing session token
          options.headers['Cookie'] = 'humanity-system.session=$token'; 
        }
        return handler.next(options);
      },
      onResponse: (response, handler) async {
        if (response.requestOptions.path.contains('/api/auth/login')) {
          final setCookies = response.headers['set-cookie'];
          if (setCookies != null && setCookies.isNotEmpty) {
            for (var cookie in setCookies) {
              if (cookie.startsWith('humanity-system.session=')) {
                final startIdx = 'humanity-system.session='.length;
                final endIdx = cookie.indexOf(';');
                final cookieValue = endIdx == -1 
                    ? cookie.substring(startIdx) 
                    : cookie.substring(startIdx, endIdx);
                
                await storage.write(key: 'auth_token', value: cookieValue);
                break;
              }
            }
          }
        }
        return handler.next(response);
      },
      onError: (DioException e, handler) {
        // Global error handling
        print('API Error: ${e.message}');
        return handler.next(e);
      },
    ));
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? queryParameters, bool forceRefresh = false}) async {
    final cacheKey = '\$path?\${jsonEncode(queryParameters)}';

    if (!forceRefresh) {
      final cachedStr = await DatabaseHelper.instance.getCache(cacheKey);
      if (cachedStr != null) {
        try {
          return jsonDecode(cachedStr);
        } catch (e) {
          // invalid cache, ignore
        }
      }
    }

    try {
      final response = await _dio.get(path, queryParameters: queryParameters);
      if (response.statusCode == 200) {
        // Save to cache
        await DatabaseHelper.instance.saveCache(cacheKey, jsonEncode(response.data));
        return response.data;
      }
    } catch (e) {
      if (!forceRefresh) {
        final cachedStr = await DatabaseHelper.instance.getCache(cacheKey);
        if (cachedStr != null) return jsonDecode(cachedStr);
      }
      throw e;
    }
  }

  Future<dynamic> post(String path, {dynamic data}) async {
    final response = await _dio.post(path, data: data);
    return response.data;
  }
}
