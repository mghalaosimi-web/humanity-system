import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_button.dart';
import '../components/premium_snackbar.dart';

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

  String _selectedRole = 'إداري';
  final List<String> _roles = [
    'مالك النظام',
    'مدير النظام',
    'نائب المدير',
    'محاسب',
    'صيدلي',
    'إداري',
  ];

  bool _isLoading = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    final payload = {
      'name': _nameController.text.trim(),
      'username': _usernameController.text.trim(),
      'password': _passwordController.text,
      'phone': _phoneController.text.trim(),
      'branch': _branchController.text.trim(),
      'department': _departmentController.text.trim(),
      'role': _selectedRole,
      'accountStatus': 'نشط',
    };

    try {
      final response = await ApiService().dio.post('/users', data: payload);
      if (response.statusCode == 201 || response.statusCode == 200) {
        if (!mounted) return;
        PremiumSnackbar.showSuccess(context, 'تمت الإضافة بنجاح');
        Navigator.of(context).pop(true);
      }
    } on DioException catch (e) {
      if (!mounted) return;
      String errorMsg = 'حدث خطأ أثناء الإضافة';
      if (e.response?.data is Map && e.response?.data['error'] != null) {
        errorMsg = e.response?.data['error'];
      }
      PremiumSnackbar.showError(context, errorMsg);
    } catch (e) {
      if (!mounted) return;
      PremiumSnackbar.showError(context, 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'إضافة مستخدم', showMenu: false),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: const Color(0xFF111C2E),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: Colors.white.withOpacity(0.05)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(0.3),
                blurRadius: 20,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('بيانات المستخدم', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _nameController,
                  label: 'الاسم الكامل *',
                  icon: Icons.person_outline,
                  helperText: 'الاسم الرباعي للموظف',
                ),
                PremiumFormField(
                  controller: _usernameController,
                  label: 'اسم المستخدم *',
                  icon: Icons.account_circle_outlined,
                  helperText: 'يستخدم لتسجيل الدخول (بالإنجليزي)',
                ),
                PremiumFormField(
                  controller: _passwordController,
                  label: 'كلمة المرور *',
                  icon: Icons.lock_outline,
                  isPassword: true,
                  helperText: 'أكثر من 6 أحرف',
                ),
                PremiumFormField(
                  controller: _phoneController,
                  label: 'رقم الجوال *',
                  icon: Icons.phone_outlined,
                  keyboardType: TextInputType.phone,
                ),
                PremiumFormField(
                  controller: _branchController,
                  label: 'الفرع / المحافظة *',
                  icon: Icons.location_city_outlined,
                ),
                PremiumFormField(
                  controller: _departmentController,
                  label: 'القسم *',
                  icon: Icons.business_outlined,
                ),
                const SizedBox(height: 8),
                const Text('الدور / الصلاحية', style: TextStyle(color: Colors.white54)),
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
                      icon: const Icon(Icons.arrow_drop_down, color: Color(0xFF10B981)),
                      onChanged: (String? newValue) {
                        if (newValue != null) {
                          setState(() {
                            _selectedRole = newValue;
                          });
                        }
                      },
                      items: _roles.map<DropdownMenuItem<String>>((String value) {
                        return DropdownMenuItem<String>(
                          value: value,
                          child: Text(value),
                        );
                      }).toList(),
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                PremiumButton(
                  label: 'إضافة المستخدم',
                  onPressed: _submit,
                  isLoading: _isLoading,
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
