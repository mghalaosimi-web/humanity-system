import 'package:flutter/material.dart';
import '../services/api_service.dart';

class AddTreatmentScreen extends StatefulWidget {
  const AddTreatmentScreen({super.key});

  @override
  State<AddTreatmentScreen> createState() => _AddTreatmentScreenState();
}

class _AddTreatmentScreenState extends State<AddTreatmentScreen> {
  final _formKey = GlobalKey<FormState>();
  final _patientController = TextEditingController();
  final _diseaseController = TextEditingController();
  final _medicineController = TextEditingController();
  final _quantityController = TextEditingController(text: '1');
  final _providerController = TextEditingController();
  final _priceController = TextEditingController(text: '0');
  final _notesController = TextEditingController();

  bool _isLoading = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    final payload = {
      'patient': _patientController.text.trim(),
      'disease': _diseaseController.text.trim(),
      'medicine': _medicineController.text.trim(),
      'quantity': int.tryParse(_quantityController.text) ?? 1,
      'sourceType': 'outside',
      'providerName': _providerController.text.trim(),
      'price': double.tryParse(_priceController.text) ?? 0,
      'notes': _notesController.text.trim(),
    };

    try {
      final response = await ApiService().dio.post('/pharmacy', data: payload);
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
        title: const Text('إضافة علاج'),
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
                      controller: _patientController,
                      decoration: const InputDecoration(labelText: 'اسم المريض'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _diseaseController,
                      decoration: const InputDecoration(labelText: 'التشخيص / المرض'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _medicineController,
                      decoration: const InputDecoration(labelText: 'اسم الدواء'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _quantityController,
                      decoration: const InputDecoration(labelText: 'الكمية'),
                      keyboardType: TextInputType.number,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _providerController,
                      decoration: const InputDecoration(labelText: 'مزود الخدمة (الصيدلية)'),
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
                        style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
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
    _patientController.dispose();
    _diseaseController.dispose();
    _medicineController.dispose();
    _quantityController.dispose();
    _providerController.dispose();
    _priceController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
