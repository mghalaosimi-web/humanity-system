import 'package:shared_preferences/shared_preferences.dart';
import 'dart:convert';

class PreferenceService {
  static const String _keyRecentActions = 'recent_actions';

  static Future<void> recordAction(String title, String route) async {
    final prefs = await SharedPreferences.getInstance();
    final String? raw = prefs.getString(_keyRecentActions);
    List<dynamic> actions = raw != null ? json.decode(raw) : [];

    // Remove if already exists to move to top
    actions.removeWhere((item) => item['title'] == title);

    // Add to top
    actions.insert(0, {'title': title, 'route': route});

    // Keep only last 4
    if (actions.length > 4) {
      actions = actions.sublist(0, 4);
    }

    await prefs.setString(_keyRecentActions, json.encode(actions));
  }

  static Future<List<Map<String, String>>> getRecentActions() async {
    final prefs = await SharedPreferences.getInstance();
    final String? raw = prefs.getString(_keyRecentActions);
    if (raw == null) return [];
    
    final List<dynamic> decoded = json.decode(raw);
    return decoded.map((item) => {
      'title': item['title'].toString(),
      'route': item['route'].toString(),
    }).toList();
  }
}
