import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';

class UsersListScreen extends StatefulWidget {
  const UsersListScreen({super.key});

  @override
  State<UsersListScreen> createState() => _UsersListScreenState();
}

class _UsersListScreenState extends State<UsersListScreen> {
  List<dynamic> _users = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchUsers();
  }

  Future<void> _fetchUsers() async {
    setState(() => _isLoading = true);
    try {
      final response = await ApiService().dio.get('/users');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _users = data;
            } else if (data is Map && data.containsKey('data')) {
               _users = data['data'];
            } else {
               _users = [];
            }
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل المستخدمين');
    } catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل المستخدمين');
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المستخدمين'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchUsers)
              : _users.isEmpty
                  ? const PremiumEmptyState(title: 'لا يوجد مستخدمين', icon: Icons.group_outlined)
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchUsers,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _users.length,
                        itemBuilder: (context, index) {
                          final u = _users[index];
                          final isActive = u['accountStatus'] == 'نشط';
                          return PremiumListCard(
                            title: u['name'] ?? 'بدون اسم',
                            subtitle: '${u['role'] ?? 'موظف'} | ${u['username'] ?? ''}',
                            statusText: isActive ? 'نشط' : 'معلق',
                            statusColor: isActive ? const Color(0xFF10B981) : Colors.amber,
                            icon: Icons.person,
                            iconColor: const Color(0xFF00D4FF),
                          );
                        },
                      ),
                    ),
    );
  }
}
