import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_button.dart';
import '../components/premium_snackbar.dart';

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
  bool _isLoadingUsers = true;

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
        if (mounted) {
          setState(() {
            if (data is List) {
              _users = data;
            } else if (data is Map && data.containsKey('data')) {
              _users = data['data'];
            } else if (data is Map && data.containsKey('users')) {
              _users = data['users'];
            }
            if (_users.isNotEmpty) {
              _selectedEmployeeId = (_users[0]['id'] as num?)?.toInt();
            }
            _isLoadingUsers = false;
          });
        }
      }
    } catch (e) {
      print('Error fetching users for allowance: $e');
      if (mounted) {
        setState(() => _isLoadingUsers = false);
      }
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
      appBar: const PremiumAppHeader(title: 'إضافة مصروف/سلفة', showMenu: false),
      body: _isLoadingUsers
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : SingleChildScrollView(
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
                      const Text('بيانات المصروف المالي', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 24),
                      
                      const Text('الموظف *', style: TextStyle(color: Colors.white54)),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        decoration: BoxDecoration(
                          color: const Color(0xFF07111F),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<int>(
                            value: _selectedEmployeeId,
                            isExpanded: true,
                            dropdownColor: const Color(0xFF111C2E),
                            style: const TextStyle(color: Colors.white),
                            icon: const Icon(Icons.arrow_drop_down, color: Color(0xFF10B981)),
                            items: _users.map((u) {
                              return DropdownMenuItem<int>(
                                value: (u['id'] as num?)?.toInt() ?? 0,
                                child: Text(u['name']?.toString() ?? 'بدون اسم'),
                              );
                            }).toList(),
                            onChanged: (val) {
                              setState(() {
                                _selectedEmployeeId = val;
                              });
                            },
                          ),
                        ),
                      ),
                      const SizedBox(height: 24),

                      PremiumFormField(
                        controller: _amountController,
                        label: 'المبلغ *',
                        icon: Icons.attach_money,
                        keyboardType: TextInputType.number,
                      ),
                      PremiumFormField(
                        controller: _allowanceTypeController,
                        label: 'نوع المصروف',
                        icon: Icons.category_outlined,
                        helperText: 'مثال: سلفة, مكافأة (الافتراضي: سلفة)',
                      ),
                      PremiumFormField(
                        controller: _reasonController,
                        label: 'السبب *',
                        icon: Icons.edit_note,
                      ),
                      PremiumFormField(
                        controller: _notesController,
                        label: 'ملاحظات إضافية',
                        icon: Icons.notes,
                        maxLines: 2,
                      ),
                      const SizedBox(height: 16),
                      PremiumButton(
                        label: 'حفظ الاعتماد',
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
    _amountController.dispose();
    _reasonController.dispose();
    _allowanceTypeController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
