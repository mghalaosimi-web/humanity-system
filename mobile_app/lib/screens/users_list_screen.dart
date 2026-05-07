import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'add_user_screen.dart';
import 'user_details_screen.dart';

class UsersListScreen extends StatefulWidget {
  const UsersListScreen({super.key});

  @override
  State<UsersListScreen> createState() => _UsersListScreenState();
}

class _UsersListScreenState extends State<UsersListScreen> {
  final TextEditingController _searchController = TextEditingController();

  List<dynamic> _users = [];
  List<dynamic> _filteredUsers = [];
  bool _isLoading = true;
  String? _error;

  bool get _canCreateUser => Permissions.can(ApiService().currentUser, 'users', 'create');

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_applyFilter);
    _fetchUsers();
  }

  Future<void> _fetchUsers() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final users = await ApiService().getUsers();
      setState(() {
        _users = users;
        _filteredUsers = List<dynamic>.from(users);
        _isLoading = false;
      });
      _applyFilter();
    } catch (error) {
      setState(() {
        _error = 'تعذر تحميل المستخدمين.';
        _isLoading = false;
      });
    }
  }

  void _applyFilter() {
    final query = _searchController.text.trim().toLowerCase();
    setState(() {
      if (query.isEmpty) {
        _filteredUsers = List<dynamic>.from(_users);
        return;
      }

      _filteredUsers = _users.where((item) {
        final map = Map<String, dynamic>.from(item as Map);
        final name = asText(map['name'], fallback: '').toLowerCase();
        final username = asText(map['username'], fallback: '').toLowerCase();
        final department = asText(map['department'], fallback: '').toLowerCase();
        return name.contains(query) || username.contains(query) || department.contains(query);
      }).toList();
    });
  }

  Future<void> _openDetails(Map<String, dynamic> user) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => UserDetailsScreen(userId: asInt(user['id']), initialData: user),
      ),
    );
    _fetchUsers();
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المستخدمون'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? _buildError()
              : Column(
                  children: [
                    if (_users.isNotEmpty) _buildSearch(),
                    Expanded(
                      child: _users.isEmpty
                          ? PremiumEmptyState(
                              title: 'لا يوجد مستخدمون مسجلون.',
                              icon: Icons.group_outlined,
                              actionLabel: _canCreateUser ? 'إضافة مستخدم' : null,
                              onAction: _canCreateUser
                                  ? () async {
                                      final created = await Navigator.of(context).push(
                                        MaterialPageRoute(builder: (_) => AddUserScreen()),
                                      );
                                      if (created == true) {
                                        _fetchUsers();
                                      }
                                    }
                                  : null,
                            )
                          : RefreshIndicator(
                              color: const Color(0xFF10B981),
                              backgroundColor: const Color(0xFF111C2E),
                              onRefresh: _fetchUsers,
                              child: ListView.builder(
                                padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                                itemCount: _filteredUsers.length,
                                itemBuilder: (context, index) {
                                  final user = Map<String, dynamic>.from(_filteredUsers[index] as Map);
                                  final status = asText(user['accountStatus'], fallback: 'غير محدد');
                                  final active = !status.contains('موقوف') && !status.contains('معطل');
                                  return PremiumListCard(
                                    title: asText(user['name'], fallback: 'بدون اسم'),
                                    subtitle:
                                        '${asText(user['username'])} • ${asText(user['role'])} • ${asText(user['department'])}',
                                    statusText: status,
                                    statusColor: active ? const Color(0xFF10B981) : Colors.redAccent,
                                    icon: Icons.person_outline,
                                    iconColor: const Color(0xFF10B981),
                                    onTap: () => _openDetails(user),
                                  );
                                },
                              ),
                            ),
                    ),
                  ],
                ),
    );
  }

  Widget _buildSearch() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          TextField(
            controller: _searchController,
            style: const TextStyle(color: Colors.white),
            decoration: InputDecoration(
              hintText: 'ابحث بالاسم أو اسم المستخدم أو القسم...',
              hintStyle: const TextStyle(color: Colors.white54),
              prefixIcon: const Icon(Icons.search, color: Color(0xFF10B981)),
              suffixIcon: _searchController.text.isNotEmpty
                  ? IconButton(
                      icon: const Icon(Icons.clear, color: Colors.white54),
                      onPressed: () => _searchController.clear(),
                    )
                  : null,
              filled: true,
              fillColor: const Color(0xFF111C2E),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide.none,
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'عدد النتائج: ${_filteredUsers.length}',
            style: const TextStyle(color: Colors.white38, fontSize: 12),
          ),
        ],
      ),
    );
  }

  Widget _buildError() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: Colors.redAccent, size: 48),
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: Colors.white70)),
            const SizedBox(height: 12),
            TextButton(onPressed: _fetchUsers, child: const Text('إعادة المحاولة')),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}
