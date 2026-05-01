import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:path_provider/path_provider.dart';
import 'package:flutter/foundation.dart';

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;

  late Dio _dio;
  late CookieJar _cookieJar;
  bool _initialized = false;
  Map<String, dynamic>? currentUser;

  final String baseUrl = 'https://humanity-system.vercel.app/api';

  ApiService._internal() {
    _dio = Dio(BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
      headers: {
        'Accept': 'application/json',
      },
    ));
    
    if (kIsWeb) {
      // Enable cross-origin credentials for Web
      _dio.options.extra['withCredentials'] = true;
    }
  }

  Future<void> init() async {
    if (_initialized) return;
    
    if (kIsWeb) {
      _cookieJar = CookieJar();
    } else {
      final dir = await getApplicationDocumentsDirectory();
      _cookieJar = PersistCookieJar(
        ignoreExpires: true,
        storage: FileStorage('${dir.path}/.cookies/'),
      );
      _dio.interceptors.add(CookieManager(_cookieJar));
    }
    
    _initialized = true;

    // Add logging interceptor
    _dio.interceptors.add(InterceptorsWrapper(
      onResponse: (response, handler) {
        print('API_STATUS: ${response.statusCode} | URL: ${response.requestOptions.path}');
        return handler.next(response);
      },
      onError: (DioException e, handler) {
        print('API_STATUS_ERROR: ${e.response?.statusCode} | URL: ${e.requestOptions.path}');
        return handler.next(e);
      },
    ));
  }

  Dio get dio => _dio;

  Future<void> login(String username, String password) async {
    try {
      print('--- LOGIN DIAGNOSTICS START ---');
      print('LOGIN_URL: $baseUrl/auth/login');
      print('LOGIN_METHOD: POST');
      print('LOGIN_HEADERS: ${_dio.options.headers}');
      print('LOGIN_PAYLOAD_KEYS: ${['username', 'password']}');
      
      final response = await _dio.post(
        '/auth/login',
        data: {
          'username': username,
          'password': password,
        },
        options: Options(
          headers: {
            'Content-Type': 'application/json',
          },
        ),
      );
      
      print('LOGIN_STATUS: ${response.statusCode}');
      print('LOGIN_RESPONSE: ${response.data}');
      print('--- LOGIN DIAGNOSTICS END ---');
      
      if (response.statusCode != 200) {
        throw 'فشل تسجيل الدخول: ${response.data['error'] ?? 'خطأ غير معروف'}';
      }
      
      // Fetch user data after login
      await checkAuth();
    } on DioException catch (e) {
      print('DIO_ERROR_TYPE: ${e.type}');
      print('DIO_ERROR_MESSAGE: ${e.message}');
      print('LOGIN_STATUS: ${e.response?.statusCode}');
      print('LOGIN_RESPONSE: ${e.response?.data}');
      print('--- LOGIN DIAGNOSTICS END ---');

      String errorMessage = 'حدث خطأ في الاتصال بالسيرفر';
      if (e.response?.data != null && e.response?.data is Map) {
        errorMessage = e.response?.data['error'] ?? errorMessage;
      } else if (e.type == DioExceptionType.connectionError) {
        errorMessage = 'لا يمكن الاتصال بالسيرفر. تأكد من اتصالك بالإنترنت أو تحقق من إعدادات CORS.';
      } else if (kIsWeb && e.response == null) {
        errorMessage = 'خطأ CORS أو مشكلة في الشبكة على المتصفح.';
      }
      
      throw errorMessage;
    } catch (e) {
      print('UNKNOWN_ERROR: $e');
      print('--- LOGIN DIAGNOSTICS END ---');
      throw 'حدث خطأ غير متوقع: $e';
    }
  }

  Future<bool> checkAuth() async {
    try {
      final response = await _dio.get('/me');
      if (response.statusCode == 200 && response.data != null) {
        currentUser = response.data;
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  Future<void> logout() async {
    try {
      await _dio.post('/logout');
    } catch (e) {
      print('Logout error: $e');
    } finally {
      currentUser = null;
      await _cookieJar.deleteAll();
    }
  }
}
