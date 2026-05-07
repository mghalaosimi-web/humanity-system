import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_button.dart';
import '../components/premium_form_field.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';

class AddUserScreen extends StatefulWidget {
  const AddUserScreen({super.key});

  @override
  State<AddUserScreen> createState() => _AddUserScreenState();
}

class _AddUserScreenState extends State<AddUserScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  final _phoneController = TextEditingController();
  final _branchController = TextEditingController();
  final _departmentController = TextEditingController();

  final List<String> _roles = const [
    'مالك النظام',
    'مدير النظام',
    'نائب المدير',
    'محاسب',
    'صيدلي',
    'إداري',
  ];

  String _selectedRole = 'إداري';
  bool _isSaving = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    setState(() => _isSaving = true);
    try {
      await ApiService().createUser({
        'name': _nameController.text.trim(),
        'username': _usernameController.text.trim(),
        'password': _passwordController.text,
        'phone': _phoneController.text.trim(),
        'branch': _branchController.text.trim(),
        'department': _departmentController.text.trim(),
        'role': _selectedRole,
        'accountStatus': 'نشط',
      });

      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تمت إضافة المستخدم بنجاح')),
      );
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر إضافة المستخدم')),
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
      appBar: const PremiumAppHeader(title: 'إضافة مستخدم'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: const Color(0xFF111C2E),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
          ),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'بيانات المستخدم',
                  style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _nameController,
                  label: 'الاسم الكامل *',
                  icon: Icons.person_outline,
                  validator: (value) => value == null || value.trim().isEmpty ? 'الاسم مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _usernameController,
                  label: 'اسم المستخدم *',
                  icon: Icons.account_circle_outlined,
                  validator: (value) =>
                      value == null || value.trim().isEmpty ? 'اسم المستخدم مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _passwordController,
                  label: 'كلمة المرور *',
                  icon: Icons.lock_outline,
                  isPassword: true,
                  validator: (value) =>
                      value == null || value.trim().length < 6 ? '6 أحرف على الأقل' : null,
                ),
                PremiumFormField(
                  controller: _phoneController,
                  label: 'رقم الجوال *',
                  icon: Icons.phone_outlined,
                  keyboardType: TextInputType.phone,
                  validator: (value) =>
                      value == null || value.trim().isEmpty ? 'رقم الجوال مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _branchController,
                  label: 'الفرع / المحافظة *',
                  icon: Icons.location_city_outlined,
                  validator: (value) => value == null || value.trim().isEmpty ? 'الفرع مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _departmentController,
                  label: 'القسم *',
                  icon: Icons.business_outlined,
                  validator: (value) => value == null || value.trim().isEmpty ? 'القسم مطلوب' : null,
                ),
                const SizedBox(height: 8),
                const Text('الدور', style: TextStyle(color: Colors.white54)),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF07111F),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _selectedRole,
                      isExpanded: true,
                      dropdownColor: const Color(0xFF111C2E),
                      style: const TextStyle(color: Colors.white),
                      items: _roles
                          .map((role) => DropdownMenuItem<String>(value: role, child: Text(role)))
                          .toList(),
                      onChanged: (value) {
                        if (value != null) {
                          setState(() => _selectedRole = value);
                        }
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                PremiumButton(
                  label: 'حفظ المستخدم',
                  onPressed: _submit,
                  isLoading: _isSaving,
                  color: const Color(0xFF10B981),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _nameController.dispose();
    _usernameController.dispose();
    _passwordController.dispose();
    _phoneController.dispose();
    _branchController.dispose();
    _departmentController.dispose();
    super.dispose();
  }
}
