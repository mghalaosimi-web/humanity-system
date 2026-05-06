class Permissions {
  static const String ownerRole = "ظ…ط§ظ„ظƒ ط§ظ„ظ†ط¸ط§ظ…";
  static const String managerRole = "ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…";

  static final Map<String, Map<String, bool>> rolePermissionMatrix = {
    "ظ…ط§ظ„ظƒ ط§ظ„ظ†ط¸ط§ظ…": {
      "dashboard": true,
      "cases": true,
      "prisoners": true,
      "employees": true,
      "finance": true,
      "pharmacy": true,
      "supplies": true,
      "foodBaskets": true,
      "reports": true,
      "activity": true,
      "ai": true,
      "hospitalServices": true,
      "settings": true,
    },
    "ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…": {
      "dashboard": true,
      "cases": true,
      "prisoners": true,
      "employees": true,
      "finance": true,
      "pharmacy": true,
      "supplies": true,
      "foodBaskets": true,
      "reports": true,
      "activity": true,
      "ai": true,
      "hospitalServices": true,
      "settings": true,
    },
    "ظ†ط§ط¦ط¨ ط§ظ„ظ…ط¯ظٹط±": {
      "dashboard": true,
      "cases": true,
      "prisoners": true,
      "employees": false,
      "finance": true,
      "pharmacy": false,
      "supplies": true,
      "foodBaskets": true,
      "reports": true,
      "activity": true,
      "ai": true,
      "hospitalServices": false,
      "settings": false,
    },
    "ظ…ط­ط§ط³ط¨": {
      "dashboard": true,
      "cases": false,
      "prisoners": false,
      "employees": false,
      "finance": true,
      "pharmacy": false,
      "supplies": false,
      "foodBaskets": true,
      "reports": true,
      "activity": true,
      "ai": false,
      "hospitalServices": false,
      "settings": false,
    },
    "طµظٹط¯ظ„ظٹ": {
      "dashboard": true,
      "cases": true,
      "prisoners": false,
      "employees": false,
      "finance": false,
      "pharmacy": true,
      "supplies": false,
      "foodBaskets": false,
      "reports": false,
      "activity": false,
      "ai": false,
      "hospitalServices": false,
      "settings": false,
    },
    "ط¥ط¯ط§ط±ظٹ": {
      "dashboard": true,
      "cases": true,
      "prisoners": true,
      "employees": false,
      "finance": false,
      "pharmacy": false,
      "supplies": false,
      "foodBaskets": true,
      "reports": false,
      "activity": false,
      "ai": false,
      "hospitalServices": false,
      "settings": false,
    },
  };

  static bool canAccessSection(Map<String, dynamic>? user, String section) {
    if (user == null) return false;
    if (section == 'dashboard' || section == 'notifications') return true;

    final allowedModules = user['allowedModules'] as List?;
    if (allowedModules != null && allowedModules.isNotEmpty) {
      return allowedModules.map((module) => module.toString()).contains(section);
    }

    final permissions = user['permissions'] as List?;
    if (permissions != null && permissions.isNotEmpty) {
      for (final permission in permissions) {
        if (permission is Map && permission['module'] == section) {
          return permission['canRead'] == true;
        }
      }
      return false;
    }

    final role = user['role'] as String?;
    if (role == null) return false;

    final defaults = rolePermissionMatrix[role] ?? rolePermissionMatrix['ط¥ط¯ط§ط±ظٹ']!;
    return defaults[section] ?? false;
  }
}
