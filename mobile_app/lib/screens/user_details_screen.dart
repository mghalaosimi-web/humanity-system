import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'screen_helpers.dart';

class UserDetailsScreen extends StatefulWidget {
  final int userId;
  final Map<String, dynamic>? initialData;

  const UserDetailsScreen({
    super.key,
    required this.userId,
    this.initialData,
  });

  @override
  State<UserDetailsScreen> createState() => _UserDetailsScreenState();
}

class _UserDetailsScreenState extends State<UserDetailsScreen> {
  Map<String, dynamic>? _user;
  bool _isLoading = true;
  bool _isSaving = false;
  String? _error;

  bool get _canUpdate => Permissions.can(ApiService().currentUser, 'users', 'update');

  @override
  void initState() {
    super.initState();
    _user = widget.initialData;
    _fetchDetails();
  }

  Future<void> _fetchDetails() async {
    if (!Permissions.canAccessSection(ApiService().currentUser, 'users')) {
      setState(() {
        _isLoading = false;
        _error = Permissions.deniedMessage('تفاصيل المستخدم');
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final data = await ApiService().getUserById(widget.userId);
      setState(() {
        _user = data;
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل تفاصيل المستخدم.';
        _isLoading = false;
      });
    }
  }

  Future<void> _toggleAccountStatus() async {
    if (_user == null || !_canUpdate) {
      return;
    }

    final current = asText(_user!['accountStatus'], fallback: 'نشط');
    final next = current.contains('نشط') ? 'موقوف' : 'نشط';

    setState(() => _isSaving = true);
    try {
      final updated = await ApiService().updateUser(
        widget.userId,
        {
          ..._user!,
          'accountStatus': next,
        },
      );
      setState(() => _user = updated);
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('تم تحديث حالة المستخدم إلى $next')),
      );
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر تحديث حالة المستخدم')),
      );
    } finally {
      if (mounted) {
        setState(() => _isSaving = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل المستخدم'),
      body: AsyncBody(
        isLoading: _isLoading,
        error: _error,
        onRetry: _fetchDetails,
        child: _user == null
            ? const AccessDeniedView(target: 'تفاصيل المستخدم')
            : SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    buildSectionCard(
                      title: asText(_user!['name'], fallback: 'بدون اسم'),
                      children: [
                        buildInfoRow('اسم المستخدم', _user!['username']),
                        buildInfoRow('الدور', _user!['role']),
                        buildInfoRow('الحالة', _user!['accountStatus']),
                        buildInfoRow('القسم', _user!['department']),
                        buildInfoRow('الفرع', _user!['branch']),
                        buildInfoRow('المسمى الوظيفي', _user!['jobTitle']),
                        buildInfoRow('رقم الهاتف', _user!['phone']),
                        buildInfoRow('البريد', _user!['email']),
                        buildInfoRow('تاريخ الإنشاء', formatDate(_user!['createdAt'])),
                        buildInfoRow('آخر دخول', formatDate(_user!['lastLoginAt'])),
                      ],
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'الصلاحيات',
                      children: [
                        ...(((_user!['permissions'] as List?) ?? const <dynamic>[])
                            .whereType<Map>()
                            .map((item) => Map<String, dynamic>.from(item))
                            .map(
                              (permission) => Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: Text(
                                  '${asText(permission['module'])}: '
                                  'قراءة ${permission['canRead'] == true ? 'نعم' : 'لا'}، '
                                  'إنشاء ${permission['canCreate'] == true ? 'نعم' : 'لا'}، '
                                  'تعديل ${permission['canUpdate'] == true ? 'نعم' : 'لا'}، '
                                  'حذف ${permission['canDelete'] == true ? 'نعم' : 'لا'}',
                                  style: const TextStyle(color: Colors.white70, height: 1.5),
                                ),
                              ),
                            )),
                        if (((_user!['permissions'] as List?) ?? const <dynamic>[]).isEmpty)
                          const Text(
                            'لا توجد صلاحيات مفصلة لهذا المستخدم.',
                            style: TextStyle(color: Colors.white54),
                          ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'إجراءات',
                      children: [
                        buildActionButtons(
                          [
                            if (_canUpdate)
                              buildPrimaryAction(
                                label: asText(_user!['accountStatus']).contains('نشط')
                                    ? 'تعطيل الحساب'
                                    : 'تفعيل الحساب',
                                onPressed: _isSaving ? null : _toggleAccountStatus,
                                icon: Icons.manage_accounts_outlined,
                                color: Colors.orange,
                                isLoading: _isSaving,
                              ),
                          ],
                        ),
                      ],
                    ),
                  ],
                ),
              ),
      ),
    );
  }
}
