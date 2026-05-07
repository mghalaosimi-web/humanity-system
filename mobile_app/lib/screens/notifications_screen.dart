import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';
import 'case_details_screen.dart';
import 'patient_details_screen.dart';
import 'pharmacy_list_screen.dart';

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
      setState(() {
        _items = items;
        _isLoading = false;
      });
    } catch (_) {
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
    if (actionUrl == '/patients/pharmacy' || actionUrl == '/pharmacy') {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => const PharmacyListScreen()),
      );
    } else if (actionUrl.startsWith('/cases/')) {
      final caseId = int.tryParse(actionUrl.split('/').last);
      if (caseId != null) {
        await Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => CaseDetailsScreen(caseId: caseId)),
        );
      }
    } else if (actionUrl.startsWith('/patients/')) {
      final patientId = int.tryParse(actionUrl.split('/').last);
      if (patientId != null) {
        await Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => PatientDetailsScreen(patientId: patientId)),
        );
      }
    }

    _fetchData();
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الإشعارات'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? Center(child: Text(_error!, style: const TextStyle(color: Colors.white70)))
              : _items.isEmpty
                  ? const PremiumEmptyState(title: 'لا توجد إشعارات جديدة.', icon: Icons.notifications_none)
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchData,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _items.length,
                        itemBuilder: (context, index) {
                          final item = Map<String, dynamic>.from(_items[index] as Map);
                          final type = asText(item['type'], fallback: 'info');
                          Color iconColor = const Color(0xFF00D4FF);
                          if (type == 'warning') iconColor = Colors.amber;
                          if (type == 'danger') iconColor = Colors.redAccent;

                          return PremiumListCard(
                            title: asText(item['title'], fallback: 'إشعار'),
                            subtitle: asText(item['message'], fallback: ''),
                            icon: Icons.notifications_outlined,
                            iconColor: iconColor,
                            statusText: item['isRead'] == true ? 'مقروء' : 'جديد',
                            statusColor: item['isRead'] == true ? Colors.white38 : const Color(0xFF10B981),
                            onTap: () => _handleTap(item),
                          );
                        },
                      ),
                    ),
    );
  }
}
