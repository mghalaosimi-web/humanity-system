import 'package:flutter/material.dart';
import '../services/api_service.dart';

class AddSupplyScreen extends StatefulWidget {
  const AddSupplyScreen({super.key});

  @override
  State<AddSupplyScreen> createState() => _AddSupplyScreenState();
}

class _AddSupplyScreenState extends State<AddSupplyScreen> {
  final _formKey = GlobalKey<FormState>();
  final _patientNameController = TextEditingController();
  final _patientSourceController = TextEditingController();
  final _supplyTypeController = TextEditingController();
  final _supplyNameController = TextEditingController();
  final _priceController = TextEditingController(text: '0');
  final _notesController = TextEditingController();

  bool _isLoading = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    final payload = {
      'patientName': _patientNameController.text.trim(),
      'patientSource': _patientSourceController.text.trim().isEmpty ? 'مباشر' : _patientSourceController.text.trim(),
      'supplyType': _supplyTypeController.text.trim().isEmpty ? 'جهاز' : _supplyTypeController.text.trim(),
      'supplyName': _supplyNameController.text.trim(),
      'price': double.tryParse(_priceController.text) ?? 0,
      'notes': _notesController.text.trim(),
    };

    try {
      final response = await ApiService().dio.post('/supplies', data: payload);
      if (response.statusCode == 201) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تمت الإضافة بنجاح')),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('حدث خطأ أثناء الإضافة')),
      );
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('إضافة مستلزم طبي'),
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
                      controller: _patientNameController,
                      decoration: const InputDecoration(labelText: 'اسم المريض'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _patientSourceController,
                      decoration: const InputDecoration(labelText: 'مصدر المريض (مثال: مباشر, مستشفى)'),
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _supplyTypeController,
                      decoration: const InputDecoration(labelText: 'النوع (مثال: جهاز, طرف صناعي)'),
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _supplyNameController,
                      decoration: const InputDecoration(labelText: 'اسم المستلزم'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _priceController,
                      decoration: const InputDecoration(labelText: 'السعر'),
                      keyboardType: TextInputType.number,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _notesController,
                      decoration: const InputDecoration(labelText: 'ملاحظات'),
                      maxLines: 2,
                    ),
                    const SizedBox(height: 32),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(backgroundColor: Colors.orange),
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
    _patientNameController.dispose();
    _patientSourceController.dispose();
    _supplyTypeController.dispose();
    _supplyNameController.dispose();
    _priceController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
