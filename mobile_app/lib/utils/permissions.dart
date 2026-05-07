class Permissions {
  static const Map<String, List<String>> _aliases = {
    'users': ['users', 'employees'],
    'employees': ['employees', 'users'],
  };

  static bool canAccessSection(Map<String, dynamic>? user, String section) {
    if (user == null) {
      return false;
    }

    if (section == 'dashboard' || section == 'notifications') {
      return true;
    }

    final allowedModules = (user['allowedModules'] as List?)
            ?.map((item) => item.toString())
            .toSet() ??
        <String>{};
    if (allowedModules.isNotEmpty) {
      return _sectionKeys(section).any(allowedModules.contains);
    }

    return can(user, section, 'read');
  }

  static bool can(Map<String, dynamic>? user, String module, String action) {
    if (user == null) {
      return false;
    }

    final mobilePermissions = (user['mobilePermissions'] as List?)
            ?.map((item) => item.toString())
            .toSet() ??
        <String>{};
    for (final moduleKey in _sectionKeys(module)) {
      if (mobilePermissions.contains('$moduleKey.$action')) {
        return true;
      }
    }

    final permissions = (user['permissions'] as List?)
            ?.whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList() ??
        const <Map<String, dynamic>>[];

    for (final permission in permissions) {
      if (!_sectionKeys(module).contains(permission['module']?.toString())) {
        continue;
      }

      switch (action) {
        case 'read':
        case 'view':
          return permission['canRead'] == true;
        case 'create':
          return permission['canCreate'] == true;
        case 'update':
        case 'edit':
          return permission['canUpdate'] == true;
        case 'delete':
          return permission['canDelete'] == true;
        case 'approve':
          return permission['canApprove'] == true;
        case 'export':
          return permission['canExport'] == true;
      }
    }

    return false;
  }

  static String deniedMessage([String target = 'هذه الصفحة']) {
    return 'ليس لديك صلاحية للوصول إلى $target';
  }

  static List<String> _sectionKeys(String section) {
    return _aliases[section] ?? [section];
  }
}
