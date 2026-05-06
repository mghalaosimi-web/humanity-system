import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../api/api_client.dart';

class AuthManager {
  static final AuthManager instance = AuthManager._init();
  final storage = const FlutterSecureStorage();

  static const _userKey = 'current_user';
  static const _tokenKey = 'auth_token';
  static const _roleKey = 'user_role';
  static const _jobTitleKey = 'user_job_title';
  static const _permissionsKey = 'user_permissions';
  static const _allowedModulesKey = 'user_allowed_modules';

  Map<String, dynamic>? currentUser;

  AuthManager._init();

  Future<bool> login(String username, String password) async {
    try {
      await ApiClient.instance.init();
      await ApiClient.instance.post(
        '/api/auth/login',
        data: {
          'username': username,
          'password': password,
        },
      );

      final meOk = await fetchCurrentUser();
      if (!meOk || currentUser == null) {
        throw Exception('تم تسجيل الدخول لكن تعذر تحميل بيانات الجلسة من /api/me');
      }

      return true;
    } catch (e) {
      print('Login error: $e');
      throw Exception(_extractErrorMessage(e));
    }
  }

  Future<bool> fetchCurrentUser() async {
    try {
      await ApiClient.instance.init();
      final response = await ApiClient.instance.get('/api/me', forceRefresh: true);
      final normalized = _normalizeSession(response);
      currentUser = normalized;
      await _persistCurrentUser(normalized);
      return true;
    } catch (e) {
      print('Fetch User Error: $e');
      throw Exception(_extractErrorMessage(e));
    }
  }

  Future<bool> restoreSession() async {
    await ApiClient.instance.init();

    final savedUser = await storage.read(key: _userKey);
    if (savedUser != null) {
      try {
        currentUser = Map<String, dynamic>.from(jsonDecode(savedUser) as Map);
      } catch (_) {
        currentUser = null;
      }
    }

    final token = await storage.read(key: _tokenKey);
    if (token == null) {
      return currentUser != null;
    }

    try {
      return await fetchCurrentUser();
    } catch (_) {
      return currentUser != null;
    }
  }

  Future<void> logout() async {
    try {
      await ApiClient.instance.post('/api/logout');
    } catch (_) {
      // Ignore backend logout failures and clear local state anyway.
    }

    await ApiClient.instance.clearSession();
    await storage.delete(key: _userKey);
    await storage.delete(key: _roleKey);
    await storage.delete(key: _jobTitleKey);
    await storage.delete(key: _permissionsKey);
    await storage.delete(key: _allowedModulesKey);
    currentUser = null;
  }

  bool get isLoggedIn => currentUser != null;

  String get userRole => currentUser?['role']?.toString() ?? 'UNKNOWN';

  String get jobTitle => currentUser?['jobTitle']?.toString() ?? '';

  List<String> get allowedModules {
    if (currentUser == null || currentUser!['allowedModules'] == null) return [];
    return List<String>.from(currentUser!['allowedModules']);
  }

  List<String> get permissions {
    if (currentUser == null || currentUser!['mobilePermissions'] == null) return [];
    return List<String>.from(currentUser!['mobilePermissions']);
  }

  bool hasPermission(String permission) {
    return permissions.contains(permission);
  }

  bool canAccessModule(String module) {
    if (module == 'dashboard' || module == 'notifications') return true;
    return allowedModules.contains(module);
  }

  Map<String, dynamic> _normalizeSession(dynamic response) {
    final raw = Map<String, dynamic>.from(response as Map);
    final rawPermissions = raw['permissions'] is List ? raw['permissions'] as List : const [];
    final permissionsList = rawPermissions
        .map((item) => Map<String, dynamic>.from(item as Map))
        .toList();
    final allowedModulesList = raw['allowedModules'] is List
        ? List<String>.from(raw['allowedModules'])
        : permissionsList
            .where((permission) => permission['canRead'] == true && permission['module'] != null)
            .map((permission) => permission['module'].toString())
            .toList();

    return {
      ...raw,
      'user': raw['user'] ?? raw,
      'name': raw['name'] ?? raw['user']?['name'],
      'role': raw['role'] ?? raw['user']?['role'],
      'jobTitle': raw['jobTitle'] ?? raw['user']?['jobTitle'],
      'permissions': permissionsList,
      'allowedModules': allowedModulesList,
      'mobilePermissions': raw['mobilePermissions'] is List
          ? List<String>.from(raw['mobilePermissions'])
          : <String>[],
    };
  }

  Future<void> _persistCurrentUser(Map<String, dynamic> user) async {
    await storage.write(key: _userKey, value: jsonEncode(user));
    await storage.write(key: _roleKey, value: user['role']?.toString());
    await storage.write(key: _jobTitleKey, value: user['jobTitle']?.toString());
    await storage.write(
      key: _permissionsKey,
      value: jsonEncode(user['permissions'] ?? const []),
    );
    await storage.write(
      key: _allowedModulesKey,
      value: jsonEncode(user['allowedModules'] ?? const []),
    );
  }

  String _extractErrorMessage(Object error) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map) {
        final backendError = data['error'] ?? data['message'];
        if (backendError != null) {
          return backendError.toString();
        }
      }

      if (data is String && data.trim().isNotEmpty) {
        return data;
      }

      return error.message ?? error.response?.statusMessage ?? error.toString();
    }

    final message = error.toString();
    if (message.startsWith('Exception: ')) {
      return message.substring(11);
    }
    return message;
  }
}
