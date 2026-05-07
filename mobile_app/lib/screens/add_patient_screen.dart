import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_button.dart';
import '../components/premium_form_field.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';

class AddPatientScreen extends StatefulWidget {
  const AddPatientScreen({super.key});

  @override
  State<AddPatientScreen> createState() => _AddPatientScreenState();
}

class _AddPatientScreenState extends State<AddPatientScreen> {
  final _formKey = GlobalKey<FormState>();
  final _fullNameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _ageController = TextEditingController();
  final _cityController = TextEditingController();
  final _companionNameController = TextEditingController();
  final _companionPhoneController = TextEditingController();
  final _notesController = TextEditingController();

  String _gender = 'ذكر';
  bool _isSaving = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    setState(() => _isSaving = true);
    try {
      await ApiService().createPatient({
        'fullName': _fullNameController.text.trim(),
        'phone': _phoneController.text.trim(),
        'age': _ageController.text.trim(),
        'gender': _gender,
        'city': _cityController.text.trim(),
        'companionName': _companionNameController.text.trim(),
        'companionPhone': _companionPhoneController.text.trim(),
        'notes': _notesController.text.trim(),
      });

      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم حفظ المريض بنجاح')),
      );
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر حفظ بيانات المريض')),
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
      appBar: const PremiumAppHeader(title: 'إضافة مريض'),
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
                  'بيانات المريض الأساسية',
                  style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _fullNameController,
                  label: 'الاسم الكامل *',
                  icon: Icons.person_outline,
                  validator: (value) =>
                      value == null || value.trim().isEmpty ? 'اسم المريض مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _phoneController,
                  label: 'رقم الهاتف',
                  icon: Icons.phone_outlined,
                  keyboardType: TextInputType.phone,
                ),
                PremiumFormField(
                  controller: _ageController,
                  label: 'العمر',
                  icon: Icons.cake_outlined,
                  keyboardType: TextInputType.number,
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF07111F),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _gender,
                      isExpanded: true,
                      dropdownColor: const Color(0xFF111C2E),
                      style: const TextStyle(color: Colors.white),
                      items: const [
                        DropdownMenuItem(value: 'ذكر', child: Text('ذكر')),
                        DropdownMenuItem(value: 'أنثى', child: Text('أنثى')),
                      ],
                      onChanged: (value) {
                        if (value != null) {
                          setState(() => _gender = value);
                        }
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                PremiumFormField(
                  controller: _cityController,
                  label: 'المدينة / المحافظة',
                  icon: Icons.location_on_outlined,
                ),
                const SizedBox(height: 8),
                const Text(
                  'بيانات المرافق',
                  style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 16),
                PremiumFormField(
                  controller: _companionNameController,
                  label: 'اسم المرافق',
                  icon: Icons.people_outline,
                ),
                PremiumFormField(
                  controller: _companionPhoneController,
                  label: 'هاتف المرافق',
                  icon: Icons.phone_forwarded_outlined,
                  keyboardType: TextInputType.phone,
                ),
                PremiumFormField(
                  controller: _notesController,
                  label: 'ملاحظات',
                  icon: Icons.notes_outlined,
                  maxLines: 3,
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ المريض',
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
    _fullNameController.dispose();
    _phoneController.dispose();
    _ageController.dispose();
    _cityController.dispose();
    _companionNameController.dispose();
    _companionPhoneController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
