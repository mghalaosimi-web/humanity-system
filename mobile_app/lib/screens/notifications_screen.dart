import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../core/navigation/app_navigation.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<dynamic> _items = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final items = await ApiService().getNotifications();
      if (!mounted) {
        return;
      }
      setState(() {
        _items = items;
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _error = 'تعذر تحميل الإشعارات.';
        _isLoading = false;
      });
    }
  }

  Future<void> _handleTap(Map<String, dynamic> item) async {
    final id = asInt(item['id']);
    if (id > 0) {
      await ApiService().markNotificationRead(id);
    }

    if (!mounted) {
      return;
    }

    final actionUrl = asText(item['actionUrl'], fallback: '');
    if (actionUrl.isNotEmpty) {
      final opened = await openActionUrl(context, actionUrl);
      if (!opened && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('لا يوجد مسار مدعوم لهذا الإشعار داخل التطبيق.')),
        );
      }
    }

    await _fetchData();
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الإشعارات'),
      body: _isLoading
          ? const Center(
              child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? Center(
                  child: Text(_error!,
                      style: const TextStyle(color: Colors.white70)))
              : _items.isEmpty
                  ? const PremiumEmptyState(
                      title: 'لا توجد إشعارات جديدة.',
                      icon: Icons.notifications_none,
                    )
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchData,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _items.length,
                        itemBuilder: (context, index) {
                          final item =
                              Map<String, dynamic>.from(_items[index] as Map);
                          final type = asText(item['type'], fallback: 'info');
                          var iconColor = const Color(0xFF00D4FF);
                          if (type == 'warning') {
                            iconColor = Colors.amber;
                          }
                          if (type == 'danger') {
                            iconColor = Colors.redAccent;
                          }

                          return PremiumListCard(
                            title: asText(item['title'], fallback: 'إشعار'),
                            subtitle: asText(item['message'], fallback: ''),
                            icon: Icons.notifications_outlined,
                            iconColor: iconColor,
                            statusText:
                                item['isRead'] == true ? 'مقروء' : 'جديد',
                            statusColor: item['isRead'] == true
                                ? Colors.white38
                                : const Color(0xFF10B981),
                            onTap: () => _handleTap(item),
                          );
                        },
                      ),
                    ),
    );
  }
}
