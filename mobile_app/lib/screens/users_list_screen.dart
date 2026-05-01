import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'add_user_screen.dart';

class UsersListScreen extends StatefulWidget {
  const UsersListScreen({super.key});

  @override
  State<UsersListScreen> createState() => _UsersListScreenState();
}

class _UsersListScreenState extends State<UsersListScreen> {
  List<dynamic> _users = [];
  List<dynamic> _filteredUsers = [];
  final TextEditingController _searchController = TextEditingController();
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_filter);
    _fetchUsers();
  }

  void _filter() {
    final query = _searchController.text.toLowerCase();
    setState(() {
      if (query.isEmpty) {
        _filteredUsers = List.from(_users);
      } else {
        _filteredUsers = _users.where((c) {
          final name = (c['name'] ?? '').toString().toLowerCase();
          final username = (c['username'] ?? '').toString().toLowerCase();
          return name.contains(query) || username.contains(query);
        }).toList();
      }
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchUsers() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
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
            _filteredUsers = List.from(_users);
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل المستخدمين';
        _isLoading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل المستخدمين';
        _isLoading = false;
      });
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
              : Column(
                  children: [
                    if (_users.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.all(16.0),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            TextField(
                              controller: _searchController,
                              style: const TextStyle(color: Colors.white),
                              decoration: InputDecoration(
                                hintText: 'البحث عن مستخدم...',
                                hintStyle: const TextStyle(color: Colors.white54),
                                prefixIcon: const Icon(Icons.search, color: Color(0xFF10B981)),
                                suffixIcon: _searchController.text.isNotEmpty
                                    ? IconButton(
                                        icon: const Icon(Icons.clear, color: Colors.white54),
                                        onPressed: () {
                                          _searchController.clear();
                                        },
                                      )
                                    : null,
                                filled: true,
                                fillColor: const Color(0xFF111C2E),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
                                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 8.0),
                              child: Text(
                                'تم العثور على ${_filteredUsers.length} مستخدم',
                                style: const TextStyle(color: Colors.white38, fontSize: 12),
                              ),
                            ),
                          ],
                        ),
                      ),
                    Expanded(
                      child: _users.isEmpty
                          ? PremiumEmptyState(
                              title: 'لا يوجد مستخدمين مسجلين',
                              icon: Icons.group_outlined,
                              actionLabel: 'إضافة مستخدم جديد',
                              onAction: () async {
                                final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => const AddUserScreen()));
                                if (result == true) _fetchUsers();
                              },
                            )
                          : RefreshIndicator(
                              color: const Color(0xFF10B981),
                              backgroundColor: const Color(0xFF111C2E),
                              onRefresh: _fetchUsers,
                              child: ListView.builder(
                                padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                                itemCount: _filteredUsers.length,
                                itemBuilder: (context, index) {
                                  final u = _filteredUsers[index];
                                  final role = u['role'] ?? 'موظف';
                                  final status = u['accountStatus'] ?? 'نشط';
                                  
                                  return PremiumListCard(
                                    title: u['name'] ?? 'بدون اسم',
                                    subtitle: 'الدور: $role | اسم المستخدم: ${u['username']}',
                                    statusText: status,
                                    statusColor: status == 'نشط' ? const Color(0xFF10B981) : Colors.redAccent,
                                    icon: Icons.person,
                                    iconColor: const Color(0xFF10B981),
                                  );
                                },
                              ),
                            ),
                    ),
                  ],
                ),
    );
  }
}
