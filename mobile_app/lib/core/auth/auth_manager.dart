import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../api/api_client.dart';

class AuthManager {
  static final AuthManager instance = AuthManager._init();
  final storage = const FlutterSecureStorage();
  
  Map<String, dynamic>? currentUser;

  AuthManager._init();

  Future<bool> login(String username, String password) async {
    try {
      final response = await ApiClient.instance.post('/api/auth/login', data: {
        'username': username,
        'password': password,
      });

      if (response != null && response is Map && (response['token'] != null || response['id'] != null)) {
        // If our response interceptor didn't save the cookie, fallback to saving the token
        final savedToken = await storage.read(key: 'auth_token');
        if (savedToken == null && response['token'] != null) {
          await storage.write(key: 'auth_token', value: response['token']);
        }
        await fetchCurrentUser();
        return true;
      }
      return false;
    } catch (e) {
      print('Login error: $e');
      rethrow;
    }
  }

  Future<void> fetchCurrentUser() async {
    try {
      final response = await ApiClient.instance.get('/api/me', forceRefresh: true);
      currentUser = response; // The response IS the user session
      await storage.write(key: 'user_role', value: currentUser?['role']);
    } catch (e) {
      print('Fetch User Error: $e');
    }
  }

  Future<void> logout() async {
    await storage.deleteAll();
    currentUser = null;
  }

  bool get isLoggedIn => currentUser != null;
  String get userRole => currentUser?['role'] ?? 'UNKNOWN';

  List<String> get allowedModules {
    if (currentUser == null || currentUser!['allowedModules'] == null) return [];
    return List<String>.from(currentUser!['allowedModules']);
  }

  List<String> get permissions {
    if (currentUser == null || currentUser!['mobilePermissions'] == null) return [];
    return List<String>.from(currentUser!['mobilePermissions']);
  }

  bool hasPermission(String permission) {
    if (userRole == 'مالك النظام' || userRole == 'مدير النظام') return true; // Keep superadmin override if desired, or remove
    return permissions.contains(permission);
  }

  bool canAccessModule(String module) {
    if (userRole == 'مالك النظام' || userRole == 'مدير النظام') return true;
    return allowedModules.contains(module);
  }
}
