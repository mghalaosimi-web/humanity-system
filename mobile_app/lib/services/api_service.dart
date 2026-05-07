import 'dart:convert';

import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';

import '../screens/login_screen.dart';
import '../utils/text_utils.dart';

class ApiService {
  ApiService._internal() {
    _dio = Dio(
      BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: const Duration(seconds: 20),
        receiveTimeout: const Duration(seconds: 20),
        responseType: ResponseType.json,
        responseDecoder: _utf8ResponseDecoder,
        headers: const {
          'Accept': 'application/json; charset=utf-8',
          'Content-Type': 'application/json; charset=utf-8',
        },
      ),
    );

    if (kIsWeb) {
      _dio.options.extra['withCredentials'] = true;
    }

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          const storage = FlutterSecureStorage();
          final token = await storage.read(key: 'auth_token');
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
            options.headers['Cookie'] = 'humanity-system.session=$token';
          }
          handler.next(options);
        },
        onResponse: (response, handler) async {
          response.data = normalizeApiData(response.data);

          if (response.requestOptions.path.contains('/auth/login')) {
            final setCookies = response.headers['set-cookie'] ?? const <String>[];
            for (final cookie in setCookies) {
              if (!cookie.startsWith('humanity-system.session=')) {
                continue;
              }

              final start = 'humanity-system.session='.length;
              final end = cookie.indexOf(';');
              final token = end == -1 ? cookie.substring(start) : cookie.substring(start, end);
              await const FlutterSecureStorage().write(key: 'auth_token', value: token);
              break;
            }
          }

          handler.next(response);
        },
        onError: (error, handler) {
          if (error.response?.data != null) {
            error.response!.data = normalizeApiData(error.response!.data);
          }

          if (error.response?.statusCode == 401 &&
              !error.requestOptions.path.contains('/auth/login')) {
            _handleSessionExpiry();
          }

          handler.next(error);
        },
      ),
    );
  }

  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;

  static final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  final String baseUrl = 'https://humanity-system.vercel.app/api';
  late final Dio _dio;
  late CookieJar _cookieJar;
  bool _initialized = false;
  Map<String, dynamic>? currentUser;

  Dio get dio => _dio;

  Future<void> init() async {
    if (_initialized) {
      return;
    }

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
  }

  Future<void> login(String username, String password) async {
    final response = await _dio.post(
      '/auth/login',
      data: {
        'username': username,
        'password': password,
      },
    );

    if (response.statusCode != 200) {
      throw _extractErrorMessage(
        DioException(
          requestOptions: response.requestOptions,
          response: response,
        ),
      );
    }

    final ok = await checkAuth();
    if (!ok) {
      throw 'تم تسجيل الدخول لكن تعذر تحميل بيانات الجلسة.';
    }
  }

  Future<bool> checkAuth() async {
    try {
      final response = await _dio.get('/me');
      currentUser = _normalizeSession(response.data);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> logout() async {
    try {
      await _dio.post('/logout');
    } catch (_) {
      // Ignore backend failure and clear local state anyway.
    } finally {
      currentUser = null;
      await _cookieJar.deleteAll();
      await const FlutterSecureStorage().delete(key: 'auth_token');
    }
  }

  Future<List<dynamic>> getUsers() => _getList('/users');

  Future<Map<String, dynamic>> getUserById(int id) async {
    final users = await getUsers();
    return users
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .firstWhere(
          (item) => asInt(item['id']) == id,
          orElse: () => throw Exception('تعذر العثور على المستخدم المطلوب.'),
        );
  }

  Future<List<dynamic>> getPrisoners() => _getList('/prisoners');

  Future<Map<String, dynamic>> getPrisonerById(int id) async {
    final prisoners = await getPrisoners();
    return prisoners
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .firstWhere(
          (item) => asInt(item['id']) == id,
          orElse: () => throw Exception('تعذر العثور على السجين المطلوب.'),
        );
  }

  Future<List<dynamic>> getPrisonerCases(int prisonerId) =>
      _getList('/prisoners/$prisonerId/cases');

  Future<List<dynamic>> getPrisonerTransactions(int prisonerId) =>
      _getList('/prisoners/$prisonerId/transactions');

  Future<List<dynamic>> getPrisonerContributions(int prisonerId) =>
      _getList('/prisoners/$prisonerId/contributions');

  Future<List<dynamic>> getPrisonerLogs(int prisonerId) =>
      _getList('/prisoners/$prisonerId/logs');

  Future<List<dynamic>> getCases() => _getList('/cases');

  Future<Map<String, dynamic>> getCaseById(int id) => _getMap('/cases/$id');

  Future<List<dynamic>> getPatients({String query = ''}) =>
      _getList('/patients', queryParameters: query.isEmpty ? null : {'q': query});

  Future<Map<String, dynamic>> getPatientById(int id) async {
    final response = await _dio.get('/patients/$id');
    return _extractMap(response.data, unwrapData: true);
  }

  Future<Map<String, dynamic>> createPatient(Map<String, dynamic> payload) async {
    final response = await _dio.post('/patients', data: payload);
    return _extractMap(response.data, unwrapData: true);
  }

  Future<List<dynamic>> getPharmacyItems() => _getList('/pharmacy');

  Future<List<dynamic>> getPharmacy() => getPharmacyItems();

  Future<Map<String, dynamic>> getPharmacyItemById(int id) async {
    final items = await getPharmacyItems();
    return items
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .firstWhere(
          (item) => asInt(item['id']) == id,
          orElse: () => throw Exception('تعذر العثور على سجل الصيدلية المطلوب.'),
        );
  }

  Future<List<dynamic>> getNotifications() async {
    final response = await _dio.get('/notifications');
    final data = response.data;
    if (data is Map && data['data'] is List) {
      return List<dynamic>.from(data['data'] as List);
    }
    return const <dynamic>[];
  }

  Future<void> markNotificationRead(int id) async {
    await _dio.patch('/notifications/$id');
  }

  Future<Map<String, dynamic>> getReportsOverview() async {
    final response = await _dio.get('/reports/overview');
    return _extractMap(response.data, unwrapData: true);
  }

  Future<Map<String, dynamic>> getFinanceSummary() async {
    final response = await _dio.get('/finance/summary');
    return _extractMap(response.data, unwrapData: true);
  }

  Future<List<dynamic>> getAccounts() => _getList('/accounts');

  Future<List<dynamic>> getCostCenters() => _getList('/cost-centers');

  Future<List<dynamic>> getTransactions({
    int skip = 0,
    int take = 20,
  }) {
    return _getList(
      '/transactions',
      queryParameters: {
        'skip': skip,
        'take': take,
      },
    );
  }

  Future<List<dynamic>> getAttachments(String entityType, int entityId) async {
    final response = await _dio.get(
      '/attachments',
      queryParameters: {
        'entityType': entityType,
        'entityId': entityId,
      },
    );
    final data = response.data;
    if (data is List) {
      return List<dynamic>.from(data);
    }
    if (data is Map && data['data'] is List) {
      return List<dynamic>.from(data['data'] as List);
    }
    return const <dynamic>[];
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
    await _dio.post(
      '/attachments',
      data: {
        'entityType': entityType,
        'entityId': entityId,
        'title': title,
        'fileName': fileName,
        'mimeType': mimeType,
        'fileKind': fileKind,
        'sizeBytes': sizeBytes,
        'content': contentBase64,
      },
    );
  }

  Future<void> deleteAttachment(int id) async {
    await _dio.delete('/attachments/$id');
  }

  Future<Map<String, dynamic>> createPrisoner(Map<String, dynamic> payload) async {
    final response = await _dio.post('/prisoners', data: payload);
    return _extractMap(response.data);
  }

  Future<Map<String, dynamic>> createCase(Map<String, dynamic> payload) async {
    final response = await _dio.post('/cases', data: payload);
    return _extractMap(response.data);
  }

  Future<Map<String, dynamic>> createUser(Map<String, dynamic> payload) async {
    final response = await _dio.post('/users', data: payload);
    return _extractMap(response.data);
  }

  Future<Map<String, dynamic>> updateUser(int id, Map<String, dynamic> payload) async {
    final response = await _dio.put('/users/$id', data: payload);
    return _extractMap(response.data);
  }

  Future<List<dynamic>> _getList(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final response = await _dio.get(path, queryParameters: queryParameters);
    final data = response.data;
    if (data is List) {
      return List<dynamic>.from(data);
    }
    if (data is Map && data['data'] is List) {
      return List<dynamic>.from(data['data'] as List);
    }
    return const <dynamic>[];
  }

  Future<Map<String, dynamic>> _getMap(String path) async {
    final response = await _dio.get(path);
    return _extractMap(response.data);
  }

  Map<String, dynamic> _extractMap(dynamic data, {bool unwrapData = false}) {
    if (unwrapData && data is Map && data['data'] is Map) {
      return Map<String, dynamic>.from(data['data'] as Map);
    }
    if (data is Map) {
      return Map<String, dynamic>.from(data);
    }
    return <String, dynamic>{};
  }

  Map<String, dynamic> _normalizeSession(dynamic data) {
    final raw = _extractMap(data);
    final rawPermissions = raw['permissions'] is List ? raw['permissions'] as List : const [];
    final permissions = rawPermissions
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();

    return {
      ...raw,
      'user': raw['user'] ?? raw,
      'name': asText(raw['name'] ?? raw['user']?['name'], fallback: ''),
      'role': asText(raw['role'] ?? raw['user']?['role'], fallback: ''),
      'jobTitle': asText(raw['jobTitle'] ?? raw['user']?['jobTitle'], fallback: ''),
      'permissions': permissions,
      'allowedModules': raw['allowedModules'] is List
          ? List<String>.from(raw['allowedModules'])
          : permissions
              .where((item) => item['canRead'] == true && item['module'] != null)
              .map((item) => item['module'].toString())
              .toList(),
      'mobilePermissions': raw['mobilePermissions'] is List
          ? List<String>.from(raw['mobilePermissions'])
          : <String>[],
    };
  }

  String _extractErrorMessage(Object error) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map) {
        final message = data['error'] ?? data['message'];
        if (message != null) {
          return asText(message);
        }
      }
      if (data is String && data.trim().isNotEmpty) {
        return asText(data);
      }
      return asText(error.message, fallback: 'حدث خطأ غير متوقع.');
    }
    return asText(error.toString(), fallback: 'حدث خطأ غير متوقع.');
  }

  void _handleSessionExpiry() {
    currentUser = null;
    _cookieJar.deleteAll();
    navigatorKey.currentState?.pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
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

  try {
    return utf8.decode(responseBytes);
  } on FormatException {
    return latin1.decode(responseBytes, allowInvalid: true);
  }
}
