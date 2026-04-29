import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../services/api_service.dart';

class AddPrisonerScreen extends StatefulWidget {
  const AddPrisonerScreen({super.key});

  @override
  State<AddPrisonerScreen> createState() => _AddPrisonerScreenState();
}

class _AddPrisonerScreenState extends State<AddPrisonerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _prisonerNumberController = TextEditingController();
  final _prisonNameController = TextEditingController();
  final _prisonCityController = TextEditingController();

  File? _selectedImage;
  bool _isLoading = false;

  Future<void> _pickImage() async {
    final picker = ImagePicker();
    final pickedFile = await picker.pickImage(source: ImageSource.gallery);
    if (pickedFile != null) {
      setState(() {
        _selectedImage = File(pickedFile.path);
      });
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    // Currently the backend accepts URLs for images, so we skip uploading the raw image file here.
    // A dedicated mobile image upload endpoint (e.g., S3/Cloudinary) is needed on the backend.
    
    final payload = {
      'name': _nameController.text.trim(),
      'prisonerNumber': _prisonerNumberController.text.trim(),
      'prisonName': _prisonNameController.text.trim(),
      'prisonCity': _prisonCityController.text.trim(),
      'authority': 'جهة أمنية',
      'treatmentReason': 'حالة مرضية',
      'hospital': 'مستشفى السجن',
      'diagnosis': 'قيد التشخيص',
      'approvedAmount': 0,
    };

    try {
      final response = await ApiService().dio.post('/prisoners', data: payload);
      if (response.statusCode == 201) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تمت الإضافة بنجاح')),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      print('Error adding prisoner: $e');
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
        title: const Text('إضافة سجين جديد'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  children: [
                    GestureDetector(
                      onTap: _pickImage,
                      child: CircleAvatar(
                        radius: 50,
                        backgroundColor: const Color(0xFF1E293B),
                        backgroundImage: _selectedImage != null
                            ? FileImage(_selectedImage!)
                            : null,
                        child: _selectedImage == null
                            ? const Icon(Icons.camera_alt, size: 40, color: Colors.grey)
                            : null,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text('اختر صورة', style: TextStyle(color: Colors.grey)),
                    const SizedBox(height: 24),
                    TextFormField(
                      controller: _nameController,
                      decoration: const InputDecoration(labelText: 'اسم السجين'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _prisonerNumberController,
                      decoration: const InputDecoration(labelText: 'رقم السجين'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _prisonNameController,
                      decoration: const InputDecoration(labelText: 'اسم السجن'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _prisonCityController,
                      decoration: const InputDecoration(labelText: 'المدينة'),
                      validator: (val) => val!.isEmpty ? 'مطلوب' : null,
                    ),
                    const SizedBox(height: 32),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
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
    _prisonerNumberController.dispose();
    _prisonNameController.dispose();
    _prisonCityController.dispose();
    super.dispose();
  }
}
