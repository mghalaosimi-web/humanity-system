import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_button.dart';
import '../components/premium_snackbar.dart';

class AddSupplyScreen extends StatefulWidget {
  const AddSupplyScreen({super.key});

  @override
  State<AddSupplyScreen> createState() => _AddSupplyScreenState();
}

class _AddSupplyScreenState extends State<AddSupplyScreen> {
  final _formKey = GlobalKey<FormState>();
  final _patientNameController = TextEditingController();
  final _supplyNameController = TextEditingController();
  final _priceController = TextEditingController();

  bool _isLoading = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    final payload = {
      'patientName': _patientNameController.text.trim(),
      'supplyName': _supplyNameController.text.trim(),
      'price': double.tryParse(_priceController.text.trim()) ?? 0.0,
    };

    try {
      final response = await ApiService().dio.post('/supplies', data: payload);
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
      appBar: const PremiumAppHeader(title: 'إضافة مستلزم', showMenu: false),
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
                const Text('بيانات صرف المستلزم', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _patientNameController,
                  label: 'اسم المريض *',
                  icon: Icons.person_outline,
                  helperText: 'اسم المستلم',
                ),
                PremiumFormField(
                  controller: _supplyNameController,
                  label: 'اسم المستلزم *',
                  icon: Icons.inventory_2_outlined,
                  helperText: 'مثال: كرسي متحرك',
                ),
                PremiumFormField(
                  controller: _priceController,
                  label: 'السعر / التكلفة *',
                  icon: Icons.attach_money_outlined,
                  keyboardType: TextInputType.number,
                  helperText: 'إجمالي التكلفة',
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ البيانات',
                  onPressed: _submit,
                  isLoading: _isLoading,
                  color: Colors.orangeAccent,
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
    _supplyNameController.dispose();
    _priceController.dispose();
    super.dispose();
  }
}
