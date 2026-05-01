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
    print('LOGIN_URL: $baseUrl/auth/login');
    try {
      final response = await _dio.post(
        '/auth/login',
        data: {
          'username': username,
          'password': password,
        },
      );
      
      print('LOGIN_STATUS: ${response.statusCode}');
      print('LOGIN_RESPONSE: ${response.data}');
      
      if (response.statusCode != 200) {
        throw DioException(
          requestOptions: response.requestOptions,
          response: response,
          type: DioExceptionType.badResponse,
        );
      }
      
      // Fetch user data after login
      await checkAuth();
    } on DioException catch (e) {
      print('LOGIN_ERROR_TYPE: ${e.type}');
      print('LOGIN_STATUS: ${e.response?.statusCode}');
      print('LOGIN_RESPONSE: ${e.response?.data}');
      print('LOGIN_ERROR_MESSAGE: ${e.message}');

      if (e.response?.statusCode == 401 || e.response?.statusCode == 400 || e.response?.statusCode == 403) {
        throw 'بيانات الدخول غير صحيحة';
      } else if (e.response?.statusCode != null && e.response!.statusCode! >= 500) {
        throw 'حدث خطأ في الخادم';
      } else if (e.type == DioExceptionType.connectionTimeout || 
                 e.type == DioExceptionType.receiveTimeout || 
                 e.type == DioExceptionType.connectionError ||
                 e.type == DioExceptionType.unknown) {
        throw 'تعذر الاتصال بالخادم';
      }
      
      throw 'حدث خطأ في الاتصال بالسيرفر';
    } catch (e) {
      print('LOGIN_ERROR_TYPE: Unknown Exception');
      print('LOGIN_ERROR_MESSAGE: $e');
      throw 'تعذر الاتصال بالخادم';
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
