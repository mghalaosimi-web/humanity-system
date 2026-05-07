import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../components/premium_app_header.dart';
import '../components/premium_button.dart';
import '../components/premium_form_field.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';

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
  bool _isSaving = false;

  Future<void> _pickImage() async {
    final image = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 75);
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
      final created = await ApiService().createPrisoner({
        'name': _nameController.text.trim(),
        'prisonName': _prisonNameController.text.trim(),
        'hospital': _hospitalController.text.trim(),
        'diagnosis': _diagnosisController.text.trim(),
        'referredToSanaa': false,
      });

      final prisonerId = asInt(created['id']);
      if (_selectedImage != null && prisonerId > 0) {
        final bytes = await _selectedImage!.readAsBytes();
        await ApiService().uploadAttachment(
          entityType: 'prisoner',
          entityId: prisonerId,
          title: 'صورة السجين',
          fileName: 'prisoner_$prisonerId.jpg',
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
        const SnackBar(content: Text('تم حفظ السجين بنجاح')),
      );
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر حفظ السجين')),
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
      appBar: const PremiumAppHeader(title: 'إضافة سجين'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              GestureDetector(
                onTap: _pickImage,
                child: CircleAvatar(
                  radius: 52,
                  backgroundColor: const Color(0xFF111C2E),
                  backgroundImage: _selectedImage != null ? FileImage(_selectedImage!) : null,
                  child: _selectedImage == null
                      ? const Icon(Icons.add_a_photo_outlined, color: Colors.white54)
                      : null,
                ),
              ),
              const SizedBox(height: 24),
              PremiumFormField(
                controller: _nameController,
                label: 'اسم السجين *',
                icon: Icons.person_outline,
                validator: (value) => (value == null || value.trim().isEmpty) ? 'الاسم مطلوب' : null,
              ),
              PremiumFormField(
                controller: _prisonNameController,
                label: 'اسم السجن *',
                icon: Icons.account_balance_outlined,
                validator: (value) => (value == null || value.trim().isEmpty) ? 'اسم السجن مطلوب' : null,
              ),
              PremiumFormField(
                controller: _hospitalController,
                label: 'المستشفى *',
                icon: Icons.local_hospital_outlined,
                validator: (value) => (value == null || value.trim().isEmpty) ? 'المستشفى مطلوب' : null,
              ),
              PremiumFormField(
                controller: _diagnosisController,
                label: 'التشخيص الطبي *',
                icon: Icons.medical_information_outlined,
                maxLines: 3,
                validator: (value) => (value == null || value.trim().isEmpty) ? 'التشخيص مطلوب' : null,
              ),
              const SizedBox(height: 16),
              PremiumButton(
                label: 'حفظ السجين',
                onPressed: _submit,
                isLoading: _isSaving,
                color: const Color(0xFF00D4FF),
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
    _prisonNameController.dispose();
    _hospitalController.dispose();
    _diagnosisController.dispose();
    super.dispose();
  }
}
