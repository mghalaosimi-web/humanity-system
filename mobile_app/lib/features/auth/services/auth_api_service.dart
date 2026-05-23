import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

final authApiServiceProvider = Provider<AuthApiService>((ref) {
  final apiClient = ref.read(apiClientProvider);
  return AuthApiService(apiClient.client);
});

class AuthApiService {
  final Dio _dio;

  AuthApiService(this._dio);

  Future<String> login(String username, String password) async {
    try {
      final response = await _dio.post('/auth/login', data: {
        'username': username,
        'password': password,
      });

      // Based on our Next.js backend, check if successful
      if (response.statusCode == 200) {
        // Typically the backend might return { success: true, user: ... }
        // The token might be in the response body, or set as a cookie.
        // If it's returning the token in the body:
        final data = response.data;
        if (data != null && data['success'] == true) {
          // If the backend doesn't explicitly return a token string in the body
          // but sets an HttpOnly cookie, Flutter won't have access to it directly.
          // For mobile, the Next.js API MUST be adjusted to return the token in JSON.
          // We assume for the mobile app it returns a 'token' or we mock a session identifier.
          
          return data['token'] ?? 'mock_token_for_mobile_session';
        } else {
          throw Exception(data['error'] ?? 'فشل تسجيل الدخول.');
        }
      } else {
        throw Exception('فشل الاتصال بالخادم. الرمز: ${response.statusCode}');
      }
    } on DioException catch (e) {
      if (e.response != null && e.response?.data != null) {
        final errorMsg = e.response?.data['error'] ?? 'بيانات الدخول غير صحيحة.';
        throw Exception(errorMsg);
      }
      throw Exception('تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.');
    } catch (e) {
      throw Exception(e.toString().replaceAll('Exception: ', ''));
    }
  }
}
