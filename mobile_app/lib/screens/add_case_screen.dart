import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../components/premium_app_header.dart';
import '../components/premium_button.dart';
import '../components/premium_form_field.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';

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
  bool _isSaving = false;

  Future<void> _pickImage() async {
    final image = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70);
    if (image != null) {
      setState(() => _selectedImage = File(image.path));
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    setState(() => _isSaving = true);
    try {
      final created = await ApiService().createCase({
        'name': _nameController.text.trim(),
        'caseType': 'مريض',
        'hospital': _hospitalController.text.trim(),
        'branch': _branchController.text.trim(),
        'diagnosis': _diagnosisController.text.trim(),
        'approvedType': 'اعتماد محدود بسقف',
        'isPrisoner': false,
      });

      final caseId = created['id'];
      if (_selectedImage != null && caseId != null) {
        final bytes = await _selectedImage!.readAsBytes();
        await ApiService().uploadAttachment(
          entityType: 'case',
          entityId: caseId as int,
          title: 'صورة الحالة',
          fileName: 'case_$caseId.jpg',
          mimeType: 'image/jpeg',
          fileKind: 'image',
          sizeBytes: bytes.length,
          contentBase64: base64Encode(bytes),
        );
      }

      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم حفظ الحالة بنجاح')),
      );
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر حفظ الحالة')),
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
      appBar: const PremiumAppHeader(title: 'إضافة حالة'),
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
                Center(
                  child: GestureDetector(
                    onTap: _pickImage,
                    child: CircleAvatar(
                      radius: 52,
                      backgroundColor: const Color(0xFF07111F),
                      backgroundImage: _selectedImage != null ? FileImage(_selectedImage!) : null,
                      child: _selectedImage == null
                          ? const Icon(Icons.add_a_photo_outlined, color: Colors.white54)
                          : null,
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                PremiumFormField(
                  controller: _nameController,
                  label: 'الاسم الكامل *',
                  icon: Icons.person_outline,
                  validator: (value) => value == null || value.trim().isEmpty ? 'الاسم مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _hospitalController,
                  label: 'المستشفى *',
                  icon: Icons.local_hospital_outlined,
                  validator: (value) => value == null || value.trim().isEmpty ? 'المستشفى مطلوبة' : null,
                ),
                PremiumFormField(
                  controller: _branchController,
                  label: 'الفرع / المنطقة *',
                  icon: Icons.location_on_outlined,
                  validator: (value) => value == null || value.trim().isEmpty ? 'الفرع مطلوب' : null,
                ),
                PremiumFormField(
                  controller: _diagnosisController,
                  label: 'التشخيص الطبي *',
                  icon: Icons.medical_information_outlined,
                  maxLines: 3,
                  validator: (value) => value == null || value.trim().isEmpty ? 'التشخيص مطلوب' : null,
                ),
                const SizedBox(height: 16),
                PremiumButton(
                  label: 'حفظ الحالة',
                  onPressed: _submit,
                  isLoading: _isSaving,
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
