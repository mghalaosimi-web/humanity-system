import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_button.dart';
import '../components/premium_form_field.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';

class AddTreatmentScreen extends StatefulWidget {
  const AddTreatmentScreen({super.key});

  @override
  State<AddTreatmentScreen> createState() => _AddTreatmentScreenState();
}

class _AddTreatmentScreenState extends State<AddTreatmentScreen> {
  final _formKey = GlobalKey<FormState>();
  final _patientNameController = TextEditingController();
  final _diagnosisController = TextEditingController();
  final _medicineController = TextEditingController();
  final _quantityController = TextEditingController(text: '1');
  final _providerController = TextEditingController();
  final _priceController = TextEditingController();
  final _notesController = TextEditingController();

  String _sourceType = 'outside';
  bool _isSaving = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    setState(() => _isSaving = true);
    try {
      await ApiService().dio.post(
        '/pharmacy',
        data: {
          'patientName': _patientNameController.text.trim(),
          'diagnosis': _diagnosisController.text.trim(),
          'medicineName': _medicineController.text.trim(),
          'quantity': int.tryParse(_quantityController.text.trim()) ?? 1,
          'sourceType': _sourceType,
          'providerName': _providerController.text.trim(),
          'price': double.tryParse(_priceController.text.trim()) ?? 0,
          'notes': _notesController.text.trim(),
        },
      );

      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم حفظ صرف العلاج بنجاح')),
      );
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر حفظ صرف العلاج')),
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
      appBar: const PremiumAppHeader(title: 'صرف علاج'),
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
                PremiumFormField(
                  controller: _patientNameController,
                  label: 'اسم المريض *',
                  icon: Icons.person_outline,
                  validator: (value) => value == null || value.trim().isEmpty ? 'اسم المريض مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _diagnosisController,
                  label: 'التشخيص',
                  icon: Icons.health_and_safety_outlined,
                ),
                PremiumFormField(
                  controller: _medicineController,
                  label: 'اسم الدواء *',
                  icon: Icons.medication_outlined,
                  validator: (value) => value == null || value.trim().isEmpty ? 'اسم الدواء مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _quantityController,
                  label: 'الكمية *',
                  icon: Icons.numbers_outlined,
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
                      value: _sourceType,
                      dropdownColor: const Color(0xFF111C2E),
                      style: const TextStyle(color: Colors.white),
                      isExpanded: true,
                      items: const [
                        DropdownMenuItem(value: 'outside', child: Text('جهة خارجية')),
                        DropdownMenuItem(value: 'inside', child: Text('من داخل المستشفى')),
                      ],
                      onChanged: (value) {
                        if (value != null) {
                          setState(() => _sourceType = value);
                        }
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                PremiumFormField(
                  controller: _providerController,
                  label: 'اسم الجهة / المورد',
                  icon: Icons.local_shipping_outlined,
                ),
                PremiumFormField(
                  controller: _priceController,
                  label: 'السعر *',
                  icon: Icons.attach_money_outlined,
                  keyboardType: TextInputType.number,
                  validator: (value) => value == null || value.trim().isEmpty ? 'السعر مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _notesController,
                  label: 'ملاحظات',
                  icon: Icons.notes_outlined,
                  maxLines: 3,
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ الصرف',
                  onPressed: _submit,
                  isLoading: _isSaving,
                  color: Colors.pinkAccent,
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
    _patientNameController.dispose();
    _diagnosisController.dispose();
    _medicineController.dispose();
    _quantityController.dispose();
    _providerController.dispose();
    _priceController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
