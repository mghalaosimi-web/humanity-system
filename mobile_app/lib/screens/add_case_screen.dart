import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:image_picker/image_picker.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_button.dart';
import '../components/premium_snackbar.dart';

class AddCaseScreen extends StatefulWidget {
  const AddCaseScreen({super.key});

  @override
  State<AddCaseScreen> createState() => _AddCaseScreenState();
}

class _AddCaseScreenState extends State<AddCaseScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _hospitalController = TextEditingController();
  final _branchController = TextEditingController();
  final _diagnosisController = TextEditingController();

  File? _selectedImage;
  bool _isLoading = false;

  Future<void> _pickImage() async {
    final picker = ImagePicker();
    final image = await picker.pickImage(source: ImageSource.gallery, imageQuality: 70);
    if (image != null) {
      setState(() => _selectedImage = File(image.path));
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    final payload = {
      'name': _nameController.text.trim(),
      'caseType': 'مريض',
      'hospital': _hospitalController.text.trim(),
      'branch': _branchController.text.trim(),
      'diagnosis': _diagnosisController.text.trim(),
      'approvedType': 'اعتماد محدود بسقف',
      'isPrisoner': false,
    };

    try {
      final response = await ApiService().dio.post('/cases', data: payload);
      if (response.statusCode == 201) {
        final newCase = response.data;
        final caseId = newCase['id'];

        // Upload attachment if image is selected
        if (_selectedImage != null && caseId != null) {
          try {
            final bytes = await _selectedImage!.readAsBytes();
            await ApiService().uploadAttachment(
              entityType: 'case',
              entityId: caseId,
              title: 'صورة الحالة عند الإضافة',
              fileName: 'case_initial_${DateTime.now().millisecondsSinceEpoch}.jpg',
              mimeType: 'image/jpeg',
              fileKind: 'image',
              sizeBytes: bytes.length,
              contentBase64: base64Encode(bytes),
            );
          } catch (e) {
            if (mounted) PremiumSnackbar.showWarning(context, 'تم حفظ الحالة، لكن تعذر رفع المرفق');
          }
        }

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
      appBar: const PremiumAppHeader(title: 'إضافة حالة', showMenu: false),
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
                const Text('بيانات الحالة الأساسية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 24),
                
                // Image Picker
                Center(
                  child: GestureDetector(
                    onTap: _pickImage,
                    child: Container(
                      width: 120,
                      height: 120,
                      decoration: BoxDecoration(
                        color: const Color(0xFF07111F),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: Colors.white10),
                      ),
                      child: _selectedImage != null
                          ? ClipRRect(
                              borderRadius: BorderRadius.circular(20),
                              child: Image.file(_selectedImage!, fit: BoxFit.cover),
                            )
                          : const Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(Icons.add_a_photo, color: Colors.white38, size: 40),
                                SizedBox(height: 8),
                                Text('أضف صورة', style: TextStyle(color: Colors.white38, fontSize: 12)),
                              ],
                            ),
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                PremiumFormField(
                  controller: _nameController,
                  label: 'الاسم الرباعي *',
                  icon: Icons.person_outline,
                  helperText: 'مثال: محمد أحمد علي صالح',
                ),
                PremiumFormField(
                  controller: _hospitalController,
                  label: 'المستشفى *',
                  icon: Icons.local_hospital_outlined,
                  helperText: 'اسم المستشفى الذي يعالج فيه',
                ),
                PremiumFormField(
                  controller: _branchController,
                  label: 'الفرع/المنطقة *',
                  icon: Icons.location_on_outlined,
                  helperText: 'مثال: فرع صنعاء',
                ),
                PremiumFormField(
                  controller: _diagnosisController,
                  label: 'التشخيص الطبي *',
                  icon: Icons.medical_information_outlined,
                  maxLines: 3,
                  helperText: 'وصف حالة المريض بإيجاز',
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ الحالة',
                  onPressed: _submit,
                  isLoading: _isLoading,
                  color: const Color(0xFFF59E0B),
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
    _hospitalController.dispose();
    _branchController.dispose();
    _diagnosisController.dispose();
    super.dispose();
  }
}
