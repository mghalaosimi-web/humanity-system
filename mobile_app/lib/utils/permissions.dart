class Permissions {
  static const String ownerRole = "مالك النظام";
  static const String managerRole = "مدير النظام";

  static final Map<String, Map<String, bool>> rolePermissionMatrix = {
    "مالك النظام": {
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
    "مدير النظام": {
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
    "نائب المدير": {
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
    "محاسب": {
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
    "صيدلي": {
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
    "إداري": {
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
    if (section == 'dashboard') return true;
    
    final role = user['role'] as String?;
    if (role == null) return false;
    
    if (role == ownerRole) return true;

    // Default permission
    final defaults = rolePermissionMatrix[role] ?? rolePermissionMatrix['إداري']!;
    bool canRead = defaults[section] ?? false;

    // Overrides
    final permissions = user['permissions'] as List?;
    if (permissions != null) {
      for (var p in permissions) {
        if (p is Map && p['module'] == section) {
          canRead = p['canRead'] == true;
        }
      }
    }

    return canRead;
  }
}
