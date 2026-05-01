import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_button.dart';
import '../components/premium_snackbar.dart';

class AddFoodBasketScreen extends StatefulWidget {
  const AddFoodBasketScreen({super.key});

  @override
  State<AddFoodBasketScreen> createState() => _AddFoodBasketScreenState();
}

class _AddFoodBasketScreenState extends State<AddFoodBasketScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _quantityController = TextEditingController();
  final _totalPriceController = TextEditingController();

  bool _isLoading = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    final payload = {
      'name': _nameController.text.trim(),
      'quantity': int.tryParse(_quantityController.text.trim()) ?? 1,
      'totalPrice': double.tryParse(_totalPriceController.text.trim()) ?? 0.0,
    };

    try {
      final response = await ApiService().dio.post('/food-baskets', data: payload);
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
      appBar: const PremiumAppHeader(title: 'إضافة سلة غذائية', showMenu: false),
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
                const Text('بيانات السلة الغذائية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _nameController,
                  label: 'اسم المستلم أو الجهة',
                  icon: Icons.person_outline,
                ),
                PremiumFormField(
                  controller: _quantityController,
                  label: 'الكمية',
                  icon: Icons.shopping_basket_outlined,
                  keyboardType: TextInputType.number,
                ),
                PremiumFormField(
                  controller: _totalPriceController,
                  label: 'إجمالي التكلفة',
                  icon: Icons.attach_money_outlined,
                  keyboardType: TextInputType.number,
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ السلة',
                  onPressed: _submit,
                  isLoading: _isLoading,
                  color: Colors.amber,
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
    _quantityController.dispose();
    _totalPriceController.dispose();
    super.dispose();
  }
}
