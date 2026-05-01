import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_button.dart';
import '../components/premium_snackbar.dart';

class AddHospitalServiceScreen extends StatefulWidget {
  const AddHospitalServiceScreen({super.key});

  @override
  State<AddHospitalServiceScreen> createState() => _AddHospitalServiceScreenState();
}

class _AddHospitalServiceScreenState extends State<AddHospitalServiceScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _departmentController = TextEditingController();
  final _priceController = TextEditingController();

  bool _isLoading = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    final payload = {
      'name': _nameController.text.trim(),
      'department': _departmentController.text.trim(),
      'basePrice': double.tryParse(_priceController.text.trim()) ?? 0.0,
      'isActive': true,
    };

    try {
      final response = await ApiService().dio.post('/hospital-services', data: payload);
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
      appBar: const PremiumAppHeader(title: 'إضافة خدمة طبية', showMenu: false),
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
                const Text('بيانات الخدمة الطبية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _nameController,
                  label: 'اسم الخدمة *',
                  icon: Icons.medical_services_outlined,
                  helperText: 'مثال: فحص دم شامل',
                ),
                PremiumFormField(
                  controller: _departmentController,
                  label: 'القسم *',
                  icon: Icons.category_outlined,
                  helperText: 'القسم الطبي المسؤول',
                ),
                PremiumFormField(
                  controller: _priceController,
                  label: 'السعر *',
                  icon: Icons.attach_money_outlined,
                  keyboardType: TextInputType.number,
                  helperText: 'السعر الأساسي للخدمة',
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ الخدمة',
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
    _departmentController.dispose();
    _priceController.dispose();
    super.dispose();
  }
}
