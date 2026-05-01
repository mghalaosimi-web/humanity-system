import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';

class AddAllowanceScreen extends StatefulWidget {
  const AddAllowanceScreen({super.key});

  @override
  State<AddAllowanceScreen> createState() => _AddAllowanceScreenState();
}

class _AddAllowanceScreenState extends State<AddAllowanceScreen> {
  final _formKey = GlobalKey<FormState>();
  final _amountController = TextEditingController();
  final _reasonController = TextEditingController();
  final _allowanceTypeController = TextEditingController();
  final _notesController = TextEditingController();

  List<dynamic> _users = [];
  int? _selectedEmployeeId;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _fetchUsers();
  }

  Future<void> _fetchUsers() async {
    try {
      final response = await ApiService().dio.get('/users');
      if (response.statusCode == 200) {
        final data = response.data;
        setState(() {
          if (data is List) {
            _users = data;
          } else if (data is Map && data.containsKey('users')) {
            _users = data['users'];
          }
          if (_users.isNotEmpty) {
            _selectedEmployeeId = _users[0]['id'];
          }
        });
      }
    } catch (e) {
      print('Error fetching users for allowance: $e');
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate() || _selectedEmployeeId == null) return;
    setState(() => _isLoading = true);

    final payload = {
      'employeeId': _selectedEmployeeId,
      'amount': double.tryParse(_amountController.text) ?? 0,
      'reason': _reasonController.text.trim(),
      'allowanceType': _allowanceTypeController.text.trim().isEmpty ? 'سلفة' : _allowanceTypeController.text.trim(),
      'notes': _notesController.text.trim(),
    };

    try {
      final response = await ApiService().dio.post('/employee-allowances', data: payload);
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
        title: const Text('إضافة مصروف/سلفة'),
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
                    DropdownButtonFormField<int>(
                      value: _selectedEmployeeId,
                      decoration: const InputDecoration(labelText: 'الموظف'),
                      items: _users.map((u) {
                        return DropdownMenuItem<int>(
                          value: u['id'] as int,
                          child: Text(u['name'] ?? 'بدون اسم'),
                        );
                      }).toList(),
                      onChanged: (val) {
                        setState(() {
                          _selectedEmployeeId = val;
                        });
                      },
                      validator: (val) => val == null ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _amountController,
                      decoration: const InputDecoration(labelText: 'المبلغ'),
                      keyboardType: TextInputType.number,
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _allowanceTypeController,
                      decoration: const InputDecoration(labelText: 'نوع المصروف (مثال: سلفة, مكافأة)'),
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _reasonController,
                      decoration: const InputDecoration(labelText: 'السبب'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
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
                        style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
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
    _amountController.dispose();
    _reasonController.dispose();
    _allowanceTypeController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
