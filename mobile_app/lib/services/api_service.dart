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
            final setCookies =
                response.headers['set-cookie'] ?? const <String>[];
            for (final cookie in setCookies) {
              if (!cookie.startsWith('humanity-system.session=')) {
                continue;
              }

              final start = 'humanity-system.session='.length;
              final end = cookie.indexOf(';');
              final token = end == -1
                  ? cookie.substring(start)
                  : cookie.substring(start, end);
              await const FlutterSecureStorage()
                  .write(key: 'auth_token', value: token);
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

  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  final String baseUrl = 'https://humanity-system.vercel.app/api';
  late final Dio _dio;
  late CookieJar _cookieJar;
  bool _initialized = false;
  Map<String, dynamic>? currentUser;

  Dio get dio => _dio;
  String get baseOrigin => Uri.parse(baseUrl).origin;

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
  Future<Map<String, dynamic>> getUserById(int id) => _getMap('/users/$id');

  Future<List<dynamic>> getPrisoners() => _getList('/prisoners');
  Future<Map<String, dynamic>> getPrisonerById(int id) =>
      _getMap('/prisoners/$id');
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

  Future<List<dynamic>> getPatients({String query = ''}) {
    return _getList(
      '/patients',
      queryParameters: query.isEmpty ? null : {'q': query},
    );
  }

  Future<Map<String, dynamic>> getPatientById(int id) async {
    final response = await _dio.get('/patients/$id');
    return _extractMap(response.data, unwrapData: true);
  }

  Future<Map<String, dynamic>> createPatient(
      Map<String, dynamic> payload) async {
    final response = await _dio.post('/patients', data: payload);
    return _extractMap(response.data, unwrapData: true);
  }

  Future<List<dynamic>> getPharmacyItems() => _getList('/pharmacy');
  Future<List<dynamic>> getPharmacy() => getPharmacyItems();
  Future<Map<String, dynamic>> getPharmacyItemById(int id) =>
      _getMap('/pharmacy/$id');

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

  Future<Map<String, dynamic>> getAttachmentsOverview({
    String? module,
    int? entityId,
    String? category,
    int page = 1,
    int limit = 20,
  }) async {
    final response = await _dio.get(
      '/attachments',
      queryParameters: {
        'page': page,
        'limit': limit,
        if (module != null && module.isNotEmpty) 'module': module,
        if (entityId != null && entityId > 0) 'entityId': entityId,
        if (category != null && category.isNotEmpty) 'category': category,
      },
    );
    final map = _extractMap(response.data);
    return {
      'data': map['data'] is List
          ? List<dynamic>.from(map['data'] as List)
          : const <dynamic>[],
      'meta': map['meta'] is Map
          ? Map<String, dynamic>.from(map['meta'] as Map)
          : <String, dynamic>{},
    };
  }

  Future<List<dynamic>> getAttachments(
      String entityTypeOrModule, int entityId) async {
    final module = _normalizeAttachmentModule(entityTypeOrModule);
    final response = await _dio.get(
      '/attachments',
      queryParameters: {
        'module': module,
        'entityId': entityId,
        'limit': 100,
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

  Future<Map<String, dynamic>> uploadAttachment({
    required String entityType,
    required int entityId,
    required String title,
    required String fileName,
    required String mimeType,
    required String fileKind,
    required int sizeBytes,
    required String contentBase64,
    String? module,
    String category = 'other',
    String notes = '',
    bool isPrimary = false,
    String entityName = '',
  }) async {
    final bytes = base64Decode(contentBase64);
    return uploadAttachmentBytes(
      entityType: entityType,
      entityId: entityId,
      fileName: fileName,
      mimeType: mimeType,
      bytes: bytes,
      module: module ?? _normalizeAttachmentModule(entityType),
      category: category,
      notes: notes,
      isPrimary: isPrimary,
      entityName: entityName,
      title: title,
    );
  }

  Future<Map<String, dynamic>> uploadAttachmentBytes({
    required String entityType,
    required int entityId,
    required String fileName,
    required String mimeType,
    required List<int> bytes,
    String? module,
    String category = 'other',
    String notes = '',
    bool isPrimary = false,
    String entityName = '',
    String title = '',
  }) async {
    final normalizedModule = module ?? _normalizeAttachmentModule(entityType);
    final formData = FormData.fromMap({
      'file': MultipartFile.fromBytes(
        bytes,
        filename: fileName,
      ),
      'module': normalizedModule,
      'entityId': entityId.toString(),
      'entityType': entityType,
      'entityName': entityName,
      'category': category,
      'notes': notes,
      'isPrimary': isPrimary.toString(),
      if (title.isNotEmpty) 'title': title,
    });

    final response = await _dio.post(
      '/attachments/upload',
      data: formData,
      options: Options(
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      ),
    );

    return _extractMap(response.data, unwrapData: true);
  }

  Future<Map<String, dynamic>> setAttachmentPrimary(int id) async {
    final response = await _dio.patch(
      '/attachments/$id',
      data: {'action': 'primary'},
    );
    return _extractMap(response.data, unwrapData: true);
  }

  Future<void> deleteAttachment(int id) async {
    await _dio.delete('/attachments/$id');
  }

  Future<Map<String, dynamic>> getWorkflowEvents({
    String status = 'pending',
    int page = 1,
    int limit = 50,
  }) async {
    final response = await _dio.get(
      '/workflow',
      queryParameters: {
        'status': status,
        'page': page,
        'limit': limit,
      },
    );
    final map = _extractMap(response.data);
    return {
      'data': map['data'] is List
          ? List<dynamic>.from(map['data'] as List)
          : const <dynamic>[],
      'meta': map['meta'] is Map
          ? Map<String, dynamic>.from(map['meta'] as Map)
          : <String, dynamic>{},
    };
  }

  Future<Map<String, dynamic>> resolveWorkflow(
    int id,
    String action, {
    String resolutionNote = '',
  }) async {
    final response = await _dio.post(
      '/workflow/$id/$action',
      data: {'resolutionNote': resolutionNote},
    );
    return _extractMap(response.data);
  }

  Future<Map<String, dynamic>> getChatConversations({int? caseId}) async {
    final response = await _dio.get(
      '/chat/conversations',
      queryParameters: {
        if (caseId != null) 'caseId': caseId,
      },
    );
    final map = _extractMap(response.data);
    return {
      'data': map['data'] is List
          ? List<dynamic>.from(map['data'] as List)
          : const <dynamic>[],
      'contacts': map['contacts'] is List
          ? List<dynamic>.from(map['contacts'] as List)
          : const <dynamic>[],
    };
  }

  Future<Map<String, dynamic>> getChatMessages({
    required int conversationId,
    int limit = 50,
    int? cursor,
  }) async {
    final response = await _dio.get(
      '/chat/messages',
      queryParameters: {
        'conversationId': conversationId,
        'limit': limit,
        if (cursor != null) 'cursor': cursor,
      },
    );
    final map = _extractMap(response.data);
    final data = map['data'];
    if (data is Map) {
      return {
        'data': data['data'] is List
            ? List<dynamic>.from(data['data'] as List)
            : const <dynamic>[],
        'nextCursor': data['nextCursor'],
      };
    }
    return {
      'data': map['data'] is List
          ? List<dynamic>.from(map['data'] as List)
          : const <dynamic>[],
      'nextCursor': map['nextCursor'],
    };
  }

  Future<Map<String, dynamic>> sendChatMessage({
    required int conversationId,
    required String message,
    String type = 'text',
    int? attachmentId,
  }) async {
    final response = await _dio.post(
      '/chat/messages',
      data: {
        'conversationId': conversationId,
        'message': message,
        'type': type,
        if (attachmentId != null) 'attachmentId': attachmentId,
      },
    );
    return _extractMap(response.data, unwrapData: true);
  }

  Future<Map<String, dynamic>> getAuditLog({
    int page = 1,
    int limit = 20,
    String action = '',
    String module = '',
  }) async {
    try {
      final response = await _dio.get(
        '/audit-log',
        queryParameters: {
          'page': page,
          'limit': limit,
          if (action.isNotEmpty) 'action': action,
          if (module.isNotEmpty) 'module': module,
        },
      );
      final map = _extractMap(response.data);
      return {
        'data': map['data'] is List
            ? List<dynamic>.from(map['data'] as List)
            : const <dynamic>[],
        'meta': map['meta'] is Map
            ? Map<String, dynamic>.from(map['meta'] as Map)
            : <String, dynamic>{},
      };
    } on DioException catch (error) {
      if (error.response?.statusCode != 403 &&
          error.response?.statusCode != 404) {
        rethrow;
      }

      final fallback = await _dio.get('/audit-logs');
      final list = fallback.data is List
          ? List<dynamic>.from(fallback.data as List)
          : fallback.data is Map && fallback.data['data'] is List
              ? List<dynamic>.from(fallback.data['data'] as List)
              : const <dynamic>[];
      return {
        'data': list,
        'meta': {
          'page': 1,
          'limit': list.length,
          'total': list.length,
          'totalPages': 1,
        },
      };
    }
  }

  Future<Map<String, dynamic>> askAssistant(String question) async {
    final response = await _dio.post(
      '/assistant',
      data: {'question': question},
    );
    return _extractMap(response.data, unwrapData: true);
  }

  Future<Map<String, dynamic>> globalSearch(String query,
      {int limit = 10}) async {
    final response = await _dio.get(
      '/search',
      queryParameters: {
        'q': query,
        'limit': limit,
      },
    );
    final map = _extractMap(response.data);
    return map['data'] is Map
        ? Map<String, dynamic>.from(map['data'] as Map)
        : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> createPrisoner(
      Map<String, dynamic> payload) async {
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

  Future<Map<String, dynamic>> updateUser(
      int id, Map<String, dynamic> payload) async {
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
    return _extractMap(response.data,
        unwrapData: response.data is Map && response.data['data'] is Map);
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
    final rawPermissions =
        raw['permissions'] is List ? raw['permissions'] as List : const [];
    final permissions = rawPermissions
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();

    return {
      ...raw,
      'user': raw['user'] ?? raw,
      'name': asText(raw['name'] ?? raw['user']?['name'], fallback: ''),
      'role': asText(raw['role'] ?? raw['user']?['role'], fallback: ''),
      'jobTitle':
          asText(raw['jobTitle'] ?? raw['user']?['jobTitle'], fallback: ''),
      'permissions': permissions,
      'allowedModules': raw['allowedModules'] is List
          ? List<String>.from(raw['allowedModules'])
          : permissions
              .where(
                  (item) => item['canRead'] == true && item['module'] != null)
              .map((item) => item['module'].toString())
              .toList(),
      'mobilePermissions': raw['mobilePermissions'] is List
          ? List<String>.from(raw['mobilePermissions'])
          : <String>[],
    };
  }

  String resolveAbsoluteUrl(String fileUrl) {
    if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) {
      return fileUrl;
    }
    if (fileUrl.startsWith('/')) {
      return '$baseOrigin$fileUrl';
    }
    return '$baseOrigin/$fileUrl';
  }

  String _normalizeAttachmentModule(String value) {
    switch (value) {
      case 'case':
      case 'cases':
        return 'cases';
      case 'patient':
      case 'patients':
        return 'patients';
      case 'prisoner':
      case 'prisoners':
        return 'prisoners';
      case 'employee':
      case 'employees':
      case 'users':
        return 'employees';
      case 'finance':
        return 'finance';
      case 'pharmacy':
        return 'pharmacy';
      case 'chat':
        return 'chat';
      default:
        return value;
    }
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
