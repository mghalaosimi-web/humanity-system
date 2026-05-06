import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:path_provider/path_provider.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;

  late Dio _dio;
  late CookieJar _cookieJar;
  bool _initialized = false;
  Map<String, dynamic>? currentUser;
  
  // Global navigator key for redirection
  static final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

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

    // Interceptor to inject cookie and authorization header from secure storage
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        const storage = FlutterSecureStorage();
        final token = await storage.read(key: 'auth_token');
        if (token != null) {
          options.headers['Authorization'] = 'Bearer $token';
          if (options.headers['Cookie'] == null) {
            options.headers['Cookie'] = 'humanity-system.session=$token';
          } else {
            String existingCookie = options.headers['Cookie'].toString();
            if (!existingCookie.contains('humanity-system.session=')) {
              options.headers['Cookie'] = '$existingCookie; humanity-system.session=$token';
            }
          }
        }
        return handler.next(options);
      },
    ));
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

    // Add logging and cookie capturing interceptor
    _dio.interceptors.add(InterceptorsWrapper(
      onResponse: (response, handler) async {
        print('API_STATUS: ${response.statusCode} | URL: ${response.requestOptions.path}');
        
        // Synchronize cookie extraction to secure storage upon login
        if (response.requestOptions.path.contains('/auth/login')) {
          final setCookies = response.headers['set-cookie'];
          if (setCookies != null && setCookies.isNotEmpty) {
            for (var cookie in setCookies) {
              if (cookie.startsWith('humanity-system.session=')) {
                final startIdx = 'humanity-system.session='.length;
                final endIdx = cookie.indexOf(';');
                final cookieValue = endIdx == -1 
                    ? cookie.substring(startIdx) 
                    : cookie.substring(startIdx, endIdx);
                
                const storage = FlutterSecureStorage();
                await storage.write(key: 'auth_token', value: cookieValue);
                break;
              }
            }
          }
        }
        return handler.next(response);
      },
      onError: (DioException e, handler) {
        print('API_STATUS_ERROR: ${e.response?.statusCode} | URL: ${e.requestOptions.path}');
        
        // Handle 401 Unauthorized globally
        if (e.response?.statusCode == 401 && !e.requestOptions.path.contains('/auth/login')) {
          _handleSessionExpiry();
        }
        
        return handler.next(e);
      },
    ));
  }

  void _handleSessionExpiry() {
    currentUser = null;
    _cookieJar.deleteAll();
    
    final context = navigatorKey.currentContext;
    if (context != null) {
      Future.delayed(Duration.zero, () {
        navigatorKey.currentState?.pushNamedAndRemoveUntil(
          '/login', 
          (route) => false,
          arguments: 'session_expired',
        );
      });
    }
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
      
      final meOk = await checkAuth();
      if (!meOk) {
        throw 'تم تسجيل الدخول لكن تعذر تحميل بيانات الجلسة من /api/me';
      }
    } on DioException catch (e) {
      print('LOGIN_ERROR_TYPE: ${e.type}');
      print('LOGIN_STATUS: ${e.response?.statusCode}');
      print('LOGIN_RESPONSE: ${e.response?.data}');
      print('LOGIN_ERROR_MESSAGE: ${e.message}');

      String errorMessage = 'حدث خطأ في الاتصال بالسيرفر';
      if (e.response?.data != null) {
        final data = e.response!.data;
        if (data is Map && data['error'] != null) {
          errorMessage = data['error'].toString();
        } else if (data is Map && data['message'] != null) {
          errorMessage = data['message'].toString();
        } else if (data is String) {
          errorMessage = data;
        }
      } else if (e.response?.statusCode == 401 || e.response?.statusCode == 400 || e.response?.statusCode == 403) {
        errorMessage = 'بيانات الدخول غير صحيحة';
      } else if (e.response?.statusCode != null && e.response!.statusCode! >= 500) {
        errorMessage = 'حدث خطأ في الخادم (500)';
      } else if (e.type == DioExceptionType.connectionTimeout || 
                 e.type == DioExceptionType.receiveTimeout || 
                 e.type == DioExceptionType.connectionError) {
        errorMessage = 'لا يوجد اتصال بالإنترنت';
      }
      
      throw errorMessage;
    } catch (e) {
      print('LOGIN_ERROR_TYPE: Unknown Exception');
      print('LOGIN_ERROR_MESSAGE: $e');
      throw 'تعذر الاتصال بالخادم';
    }
  }

  Future<bool> checkAuth() async {
    try {
      final response = await _dio.get('/me');
      print('ME_STATUS: ${response.statusCode}');
      print('ME_RESPONSE: ${response.data}');
      if (response.statusCode == 200 && response.data != null) {
        currentUser = _normalizeSession(response.data);
        return true;
      }
      return false;
    } catch (e) {
      if (e is DioException) {
        print('ME_STATUS: ${e.response?.statusCode}');
        print('ME_RESPONSE: ${e.response?.data}');
      }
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
      const storage = FlutterSecureStorage();
      await storage.delete(key: 'auth_token');
    }
  }

  Map<String, dynamic> _normalizeSession(dynamic data) {
    final raw = Map<String, dynamic>.from(data as Map);
    final rawPermissions = raw['permissions'] is List ? raw['permissions'] as List : const [];
    final permissions = rawPermissions
        .map((item) => Map<String, dynamic>.from(item as Map))
        .toList();
    return {
      ...raw,
      'user': raw['user'] ?? raw,
      'name': raw['name'] ?? raw['user']?['name'],
      'role': raw['role'] ?? raw['user']?['role'],
      'jobTitle': raw['jobTitle'] ?? raw['user']?['jobTitle'],
      'permissions': permissions,
      'allowedModules': raw['allowedModules'] is List
          ? List<String>.from(raw['allowedModules'])
          : permissions
              .where((permission) => permission['canRead'] == true && permission['module'] != null)
              .map((permission) => permission['module'].toString())
              .toList(),
      'mobilePermissions': raw['mobilePermissions'] is List
          ? List<String>.from(raw['mobilePermissions'])
          : <String>[],
    };
  }

  // --- Attachments ---

  Future<List<dynamic>> getAttachments(String entityType, int entityId) async {
    try {
      final response = await _dio.get('/attachments', queryParameters: {
        'entityType': entityType,
        'entityId': entityId,
      });
      if (response.statusCode == 200) {
        return response.data as List;
      }
      return [];
    } catch (e) {
      print('Error fetching attachments: $e');
      return [];
    }
  }

  Future<void> uploadAttachment({
    required String entityType,
    required int entityId,
    required String title,
    required String fileName,
    required String mimeType,
    required String fileKind,
    required int sizeBytes,
    required String contentBase64,
  }) async {
    try {
      final response = await _dio.post('/attachments', data: {
        'entityType': entityType,
        'entityId': entityId,
        'title': title,
        'fileName': fileName,
        'mimeType': mimeType,
        'fileKind': fileKind,
        'sizeBytes': sizeBytes,
        'content': contentBase64,
      });
      if (response.statusCode != 201) {
        throw 'فشل رفع المرفق';
      }
    } catch (e) {
      print('Error uploading attachment: $e');
      throw 'حدث خطأ أثناء رفع المرفق';
    }
  }

  Future<void> deleteAttachment(int id) async {
    try {
      final response = await _dio.delete('/attachments/$id');
      if (response.statusCode != 200) {
        throw 'فشل حذف المرفق';
      }
    } catch (e) {
      print('Error deleting attachment: $e');
      throw 'حدث خطأ أثناء حذف المرفق';
    }
  }
}
