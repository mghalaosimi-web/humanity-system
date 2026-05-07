import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';
import '../storage/database_helper.dart';

class ApiClient {
  static final ApiClient instance = ApiClient._init();
  late Dio _dio;
  final storage = const FlutterSecureStorage();
  CookieJar? _cookieJar;
  bool _initialized = false;
  
  final String baseUrl = const String.fromEnvironment(
    'BASE_URL',
    defaultValue: 'https://humanity-system.vercel.app',
  );

  ApiClient._init() {
    _dio = Dio(BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
      responseType: ResponseType.json,
      responseDecoder: _utf8ResponseDecoder,
      headers: {
        'Accept': 'application/json; charset=utf-8',
        'Content-Type': 'application/json; charset=utf-8',
      },
    ));

    if (kIsWeb) {
      _dio.options.extra['withCredentials'] = true;
    }

    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await storage.read(key: 'auth_token');
        if (token != null) {
          options.headers['Authorization'] = 'Bearer $token';
          final existingCookie = options.headers['Cookie']?.toString();
          if (existingCookie == null || existingCookie.isEmpty) {
            options.headers['Cookie'] = 'humanity-system.session=$token';
          } else if (!existingCookie.contains('humanity-system.session=')) {
            options.headers['Cookie'] = '$existingCookie; humanity-system.session=$token';
          }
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
        debugPrint('API Error: ${e.message}');
        return handler.next(e);
      },
    ));
  }

  Future<void> init() async {
    if (_initialized) return;

    if (!kIsWeb) {
      final dir = await getApplicationDocumentsDirectory();
      _cookieJar = PersistCookieJar(
        ignoreExpires: true,
        storage: FileStorage('${dir.path}/.cookies/'),
      );
      _dio.interceptors.add(CookieManager(_cookieJar!));
    }

    _initialized = true;
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? queryParameters, bool forceRefresh = false}) async {
    await init();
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
    await init();
    final response = await _dio.post(path, data: data);
    return response.data;
  }

  Future<void> clearSession() async {
    await storage.delete(key: 'auth_token');
    if (_cookieJar != null) {
      await _cookieJar!.deleteAll();
    }
  }
}

String _utf8ResponseDecoder(
  List<int> responseBytes,
  RequestOptions options,
  ResponseBody responseBody,
) {
  if (responseBytes.isEmpty) {
    return '';
  }

  final contentTypeHeader =
      responseBody.headers[Headers.contentTypeHeader]?.join(',').toLowerCase() ?? '';
  final isTextualResponse = contentTypeHeader.contains('json') || contentTypeHeader.contains('text');

  if (!isTextualResponse) {
    return utf8.decode(responseBytes, allowMalformed: true);
  }

  try {
    return utf8.decode(responseBytes);
  } on FormatException {
    return latin1.decode(responseBytes, allowInvalid: true);
  }
}
