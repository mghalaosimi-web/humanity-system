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

class AddPrisonerScreen extends StatefulWidget {
  const AddPrisonerScreen({super.key});

  @override
  State<AddPrisonerScreen> createState() => _AddPrisonerScreenState();
}

class _AddPrisonerScreenState extends State<AddPrisonerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _prisonNameController = TextEditingController();
  final _hospitalController = TextEditingController();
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
      'prisonName': _prisonNameController.text.trim(),
      'hospital': _hospitalController.text.trim(),
      'diagnosis': _diagnosisController.text.trim(),
      'referredToSanaa': false,
    };

    try {
      final response = await ApiService().dio.post('/prisoners', data: payload);
      if (response.statusCode == 201) {
        final newPrisoner = response.data;
        final prisonerId = newPrisoner['id'];

        // Upload attachment if image is selected
        if (_selectedImage != null && prisonerId != null) {
          try {
            final bytes = await _selectedImage!.readAsBytes();
            await ApiService().uploadAttachment(
              entityType: 'prisoner',
              entityId: prisonerId,
              title: 'صورة السجين عند الإضافة',
              fileName: 'prisoner_initial_${DateTime.now().millisecondsSinceEpoch}.jpg',
              mimeType: 'image/jpeg',
              fileKind: 'image',
              sizeBytes: bytes.length,
              contentBase64: base64Encode(bytes),
            );
          } catch (e) {
            if (mounted) PremiumSnackbar.showWarning(context, 'تم حفظ السجين، لكن تعذر رفع المرفق');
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
      appBar: const PremiumAppHeader(title: 'إضافة سجين', showMenu: false),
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
                const Text('بيانات السجين الأساسية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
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
                  label: 'اسم السجين *',
                  icon: Icons.person_outline,
                  helperText: 'الاسم الرباعي',
                ),
                PremiumFormField(
                  controller: _prisonNameController,
                  label: 'اسم السجن *',
                  icon: Icons.account_balance_outlined,
                  helperText: 'السجن الذي يقبع فيه',
                ),
                PremiumFormField(
                  controller: _hospitalController,
                  label: 'المستشفى *',
                  icon: Icons.local_hospital_outlined,
                  helperText: 'المستشفى المعالج',
                ),
                PremiumFormField(
                  controller: _diagnosisController,
                  label: 'التشخيص الطبي *',
                  icon: Icons.medical_information_outlined,
                  maxLines: 3,
                  helperText: 'التشخيص الحالي',
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ السجين',
                  onPressed: _submit,
                  isLoading: _isLoading,
                  color: const Color(0xFF00D4FF),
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
    _prisonNameController.dispose();
    _hospitalController.dispose();
    _diagnosisController.dispose();
    super.dispose();
  }
}
