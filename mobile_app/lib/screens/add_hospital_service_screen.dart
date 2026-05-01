import 'package:flutter/material.dart';
import '../services/api_service.dart';

class AddHospitalServiceScreen extends StatefulWidget {
  const AddHospitalServiceScreen({super.key});

  @override
  State<AddHospitalServiceScreen> createState() => _AddHospitalServiceScreenState();
}

class _AddHospitalServiceScreenState extends State<AddHospitalServiceScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _departmentController = TextEditingController();
  final _basePriceController = TextEditingController(text: '0');
  final _discountPercentController = TextEditingController(text: '0');

  bool _isLoading = false;
  bool _allowDiscount = true;
  bool _isActive = true;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    final payload = {
      'name': _nameController.text.trim(),
      'department': _departmentController.text.trim(),
      'basePrice': double.tryParse(_basePriceController.text) ?? 0,
      'allowDiscount': _allowDiscount,
      'discountPercent': double.tryParse(_discountPercentController.text) ?? 0,
      'isActive': _isActive,
    };

    try {
      final response = await ApiService().dio.post('/hospital-services', data: payload);
      if (response.statusCode == 201) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('تمت الإضافة بنجاح')));
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('حدث خطأ أثناء الإضافة')));
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('إضافة خدمة طبية'),
        backgroundColor: const Color(0xFF1E293B),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  children: [
                    TextFormField(
                      controller: _nameController,
                      decoration: const InputDecoration(labelText: 'اسم الخدمة'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _departmentController,
                      decoration: const InputDecoration(labelText: 'القسم'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _basePriceController,
                      decoration: const InputDecoration(labelText: 'السعر الأساسي'),
                      keyboardType: TextInputType.number,
                    ),
                    const SizedBox(height: 16),
                    SwitchListTile(
                      title: const Text('السماح بالخصم؟', style: TextStyle(color: Colors.white)),
                      value: _allowDiscount,
                      onChanged: (val) => setState(() => _allowDiscount = val),
                    ),
                    if (_allowDiscount) ...[
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _discountPercentController,
                        decoration: const InputDecoration(labelText: 'نسبة الخصم (%)'),
                        keyboardType: TextInputType.number,
                      ),
                    ],
                    const SizedBox(height: 16),
                    SwitchListTile(
                      title: const Text('مفعل؟', style: TextStyle(color: Colors.white)),
                      value: _isActive,
                      onChanged: (val) => setState(() => _isActive = val),
                    ),
                    const SizedBox(height: 32),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(backgroundColor: Colors.teal),
                        onPressed: _submit,
                        child: const Text('حفظ'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
    );
  }

  @override
  void dispose() {
    _nameController.dispose();
    _departmentController.dispose();
    _basePriceController.dispose();
    _discountPercentController.dispose();
    super.dispose();
  }
}
