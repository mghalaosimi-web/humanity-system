import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../components/premium_app_header.dart';
import '../components/premium_button.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';

class AttachmentsScreen extends StatefulWidget {
  const AttachmentsScreen({super.key});

  @override
  State<AttachmentsScreen> createState() => _AttachmentsScreenState();
}

class _AttachmentsScreenState extends State<AttachmentsScreen> {
  static const _moduleOptions = <String, String>{
    '': 'كل الوحدات',
    'patients': 'المرضى',
    'cases': 'الحالات',
    'prisoners': 'السجناء',
    'finance': 'المالية',
    'pharmacy': 'الصيدلية',
    'employees': 'المستخدمون',
    'chat': 'المحادثات',
  };

  static const _categoryOptions = <String, String>{
    '': 'كل الأنواع',
    'patient_photo': 'صورة شخصية',
    'medical_report': 'تقرير طبي',
    'prescription': 'وصفة طبية',
    'xray': 'أشعة',
    'invoice': 'فاتورة',
    'transfer_document': 'مستند تحويل',
    'approval_document': 'مستند اعتماد',
    'identity': 'هوية',
    'other': 'أخرى',
  };

  final TextEditingController _entityIdController = TextEditingController();
  List<dynamic> _items = [];
  Map<String, dynamic> _meta = <String, dynamic>{};
  bool _isLoading = true;
  bool _isDownloading = false;
  String? _error;
  String _moduleFilter = '';
  String _categoryFilter = '';
  int _page = 1;

  bool get _canRead =>
      Permissions.canAccessSection(ApiService().currentUser, 'attachments');
  bool get _canUpload =>
      Permissions.can(ApiService().currentUser, 'attachments', 'create');
  bool get _canUpdate =>
      Permissions.can(ApiService().currentUser, 'attachments', 'update');
  bool get _canDelete =>
      Permissions.can(ApiService().currentUser, 'attachments', 'delete');

  @override
  void initState() {
    super.initState();
    _fetchAttachments();
  }

  Future<void> _fetchAttachments() async {
    if (!_canRead) {
      setState(() {
        _error = Permissions.deniedMessage('المرفقات');
        _isLoading = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final entityId = int.tryParse(_entityIdController.text.trim());
      final response = await ApiService().getAttachmentsOverview(
        module: _moduleFilter,
        entityId: entityId,
        category: _categoryFilter,
        page: _page,
        limit: 24,
      );

      if (!mounted) {
        return;
      }

      setState(() {
        _items = response['data'] as List<dynamic>? ?? <dynamic>[];
        _meta =
            response['meta'] as Map<String, dynamic>? ?? <String, dynamic>{};
        _isLoading = false;
      });
    } catch (error) {
      if (!mounted) {
        return;
      }

      setState(() {
        _error = 'تعذر تحميل المرفقات.';
        _isLoading = false;
      });
    }
  }

  Future<void> _openAttachment(Map<String, dynamic> item) async {
    final fileUrl = asText(item['fileUrl'] ?? item['contentUrl'], fallback: '');
    if (fileUrl.isEmpty) {
      _showMessage('لا يوجد رابط صالح لهذا المرفق.');
      return;
    }

    final uri = Uri.parse(ApiService().resolveAbsoluteUrl(fileUrl));
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && mounted) {
      _showMessage('تعذر فتح المرفق.');
    }
  }

  Future<void> _downloadAttachment(Map<String, dynamic> item) async {
    final fileUrl = asText(item['fileUrl'] ?? item['contentUrl'], fallback: '');
    if (fileUrl.isEmpty) {
      _showMessage('لا يوجد ملف صالح للتنزيل.');
      return;
    }

    setState(() => _isDownloading = true);
    try {
      final directory = await getApplicationDocumentsDirectory();
      final downloadsDir = Directory('${directory.path}/downloads');
      if (!downloadsDir.existsSync()) {
        await downloadsDir.create(recursive: true);
      }

      final originalName = asText(item['originalName'] ?? item['fileName'],
          fallback: 'attachment');
      final filePath = '${downloadsDir.path}/$originalName';
      await ApiService()
          .dio
          .download(ApiService().resolveAbsoluteUrl(fileUrl), filePath);

      if (!mounted) {
        return;
      }
      _showMessage('تم تنزيل المرفق إلى: $filePath');
    } catch (_) {
      if (mounted) {
        _showMessage('تعذر تنزيل المرفق.');
      }
    } finally {
      if (mounted) {
        setState(() => _isDownloading = false);
      }
    }
  }

  Future<void> _setPrimary(Map<String, dynamic> item) async {
    try {
      await ApiService().setAttachmentPrimary(asInt(item['id']));
      await _fetchAttachments();
      if (mounted) {
        _showMessage('تم تعيين المرفق كملف أساسي.');
      }
    } catch (_) {
      if (mounted) {
        _showMessage('تعذر تحديث المرفق.');
      }
    }
  }

  Future<void> _deleteAttachment(Map<String, dynamic> item) async {
    try {
      await ApiService().deleteAttachment(asInt(item['id']));
      await _fetchAttachments();
      if (mounted) {
        _showMessage('تم حذف المرفق.');
      }
    } catch (_) {
      if (mounted) {
        _showMessage('تعذر حذف المرفق.');
      }
    }
  }

  Future<void> _showUploadSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF111C2E),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 20,
          bottom: MediaQuery.of(context).viewInsets.bottom + 20,
        ),
        child: _AttachmentUploadForm(
          initialModule: _moduleFilter.isEmpty ? 'cases' : _moduleFilter,
          initialEntityId: _entityIdController.text.trim(),
          onUploadSuccess: () async {
            Navigator.of(context).pop();
            await _fetchAttachments();
          },
        ),
      ),
    );
  }

  Future<void> _confirmDelete(Map<String, dynamic> item) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF111C2E),
        title: const Text('حذف المرفق', style: TextStyle(color: Colors.white)),
        content: Text(
          'هل تريد حذف ${asText(item['originalName'] ?? item['fileName'], fallback: 'هذا المرفق')}؟',
          style: const TextStyle(color: Colors.white70),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('حذف'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      await _deleteAttachment(item);
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final totalPages = asInt(_meta['totalPages']);

    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المرفقات'),
      floatingActionButton: _canUpload
          ? FloatingActionButton(
              backgroundColor: const Color(0xFF10B981),
              onPressed: _showUploadSheet,
              child: const Icon(Icons.upload_file_rounded, color: Colors.white),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        value: _moduleFilter,
                        dropdownColor: const Color(0xFF111C2E),
                        style: const TextStyle(color: Colors.white),
                        decoration: _fieldDecoration('الوحدة'),
                        items: _moduleOptions.entries
                            .map(
                              (entry) => DropdownMenuItem<String>(
                                value: entry.key,
                                child: Text(entry.value),
                              ),
                            )
                            .toList(),
                        onChanged: (value) {
                          setState(() {
                            _moduleFilter = value ?? '';
                            _page = 1;
                          });
                          _fetchAttachments();
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        value: _categoryFilter,
                        dropdownColor: const Color(0xFF111C2E),
                        style: const TextStyle(color: Colors.white),
                        decoration: _fieldDecoration('التصنيف'),
                        items: _categoryOptions.entries
                            .map(
                              (entry) => DropdownMenuItem<String>(
                                value: entry.key,
                                child: Text(entry.value),
                              ),
                            )
                            .toList(),
                        onChanged: (value) {
                          setState(() {
                            _categoryFilter = value ?? '';
                            _page = 1;
                          });
                          _fetchAttachments();
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _entityIdController,
                  keyboardType: TextInputType.number,
                  style: const TextStyle(color: Colors.white),
                  decoration: _fieldDecoration('رقم الكيان').copyWith(
                    hintText: 'مثال: 15',
                    suffixIcon: IconButton(
                      icon: const Icon(Icons.search, color: Color(0xFF10B981)),
                      onPressed: () {
                        setState(() => _page = 1);
                        _fetchAttachments();
                      },
                    ),
                  ),
                  onSubmitted: (_) {
                    setState(() => _page = 1);
                    _fetchAttachments();
                  },
                ),
              ],
            ),
          ),
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? PremiumErrorState(
                        subtitle: _error!, onRetry: _fetchAttachments)
                    : _items.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا توجد مرفقات مطابقة.',
                            icon: Icons.attach_file_rounded,
                            actionLabel: _canUpload ? 'رفع مرفق' : null,
                            onAction: _canUpload ? _showUploadSheet : null,
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchAttachments,
                            child: ListView(
                              padding:
                                  const EdgeInsets.fromLTRB(16, 0, 16, 100),
                              children: [
                                if (_isDownloading)
                                  const Padding(
                                    padding: EdgeInsets.only(bottom: 12),
                                    child: LinearProgressIndicator(
                                      color: Color(0xFF10B981),
                                      backgroundColor: Color(0xFF111C2E),
                                    ),
                                  ),
                                ..._items.map((item) {
                                  final map =
                                      Map<String, dynamic>.from(item as Map);
                                  return _AttachmentCard(
                                    item: map,
                                    categoryLabel: _categoryOptions[asText(
                                            map['category'],
                                            fallback: '')] ??
                                        'أخرى',
                                    onOpen: () => _openAttachment(map),
                                    onDownload: () => _downloadAttachment(map),
                                    onSetPrimary:
                                        _canUpdate && map['isPrimary'] != true
                                            ? () => _setPrimary(map)
                                            : null,
                                    onDelete: _canDelete
                                        ? () => _confirmDelete(map)
                                        : null,
                                  );
                                }),
                                if (totalPages > 1)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 12),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: OutlinedButton(
                                            onPressed: _page > 1
                                                ? () {
                                                    setState(() => _page -= 1);
                                                    _fetchAttachments();
                                                  }
                                                : null,
                                            child: const Text('السابق'),
                                          ),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 12),
                                          child: Text(
                                            'صفحة $_page من $totalPages',
                                            style: const TextStyle(
                                                color: Colors.white70),
                                          ),
                                        ),
                                        Expanded(
                                          child: OutlinedButton(
                                            onPressed: _page < totalPages
                                                ? () {
                                                    setState(() => _page += 1);
                                                    _fetchAttachments();
                                                  }
                                                : null,
                                            child: const Text('التالي'),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                              ],
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  InputDecoration _fieldDecoration(String label) {
    return InputDecoration(
      labelText: label,
      labelStyle: const TextStyle(color: Colors.white54),
      filled: true,
      fillColor: const Color(0xFF111C2E),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: BorderSide.none,
      ),
    );
  }

  @override
  void dispose() {
    _entityIdController.dispose();
    super.dispose();
  }
}

class _AttachmentCard extends StatelessWidget {
  final Map<String, dynamic> item;
  final String categoryLabel;
  final VoidCallback onOpen;
  final VoidCallback onDownload;
  final VoidCallback? onSetPrimary;
  final VoidCallback? onDelete;

  const _AttachmentCard({
    required this.item,
    required this.categoryLabel,
    required this.onOpen,
    required this.onDownload,
    this.onSetPrimary,
    this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF111C2E),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: const Color(0xFF10B981).withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Icon(Icons.attach_file_rounded,
                    color: Color(0xFF10B981)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      asText(item['originalName'] ?? item['fileName'],
                          fallback: 'مرفق'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${asText(item['module'], fallback: 'عام')} • $categoryLabel',
                      style:
                          const TextStyle(color: Colors.white54, fontSize: 12),
                    ),
                  ],
                ),
              ),
              if (item['isPrimary'] == true)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFF10B981).withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Text(
                    'أساسي',
                    style: TextStyle(
                      color: Color(0xFF10B981),
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'الحجم: ${(asDouble(item['sizeBytes']) / 1024 / 1024).toStringAsFixed(2)} MB',
            style: const TextStyle(color: Colors.white70, fontSize: 13),
          ),
          const SizedBox(height: 4),
          Text(
            'التاريخ: ${formatDate(item['createdAt'])}',
            style: const TextStyle(color: Colors.white54, fontSize: 12),
          ),
          if (asText(item['uploadedByName'], fallback: '').isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              'بواسطة: ${asText(item['uploadedByName'])}',
              style: const TextStyle(color: Colors.white54, fontSize: 12),
            ),
          ],
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _actionButton('فتح', Icons.open_in_new_rounded, onOpen),
              _actionButton('تنزيل', Icons.download_rounded, onDownload),
              if (onSetPrimary != null)
                _actionButton(
                    'تعيين أساسي', Icons.star_outline_rounded, onSetPrimary!),
              if (onDelete != null)
                _actionButton('حذف', Icons.delete_outline_rounded, onDelete!,
                    color: Colors.redAccent),
            ],
          ),
        ],
      ),
    );
  }

  Widget _actionButton(String label, IconData icon, VoidCallback onPressed,
      {Color? color}) {
    return OutlinedButton.icon(
      onPressed: onPressed,
      icon: Icon(icon, size: 18, color: color ?? Colors.white70),
      label: Text(label, style: TextStyle(color: color ?? Colors.white70)),
      style: OutlinedButton.styleFrom(
        side: BorderSide(
            color: (color ?? Colors.white24).withValues(alpha: 0.35)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }
}

class _AttachmentUploadForm extends StatefulWidget {
  final String initialModule;
  final String initialEntityId;
  final Future<void> Function() onUploadSuccess;

  const _AttachmentUploadForm({
    required this.initialModule,
    required this.initialEntityId,
    required this.onUploadSuccess,
  });

  @override
  State<_AttachmentUploadForm> createState() => _AttachmentUploadFormState();
}

class _AttachmentUploadFormState extends State<_AttachmentUploadForm> {
  static const _uploadModules = <String, String>{
    'cases': 'الحالات',
    'patients': 'المرضى',
    'prisoners': 'السجناء',
    'finance': 'المالية',
    'pharmacy': 'الصيدلية',
    'employees': 'المستخدمون',
    'chat': 'المحادثات',
  };

  static const _entityTypes = <String, String>{
    'cases': 'case',
    'patients': 'patient',
    'prisoners': 'prisoner',
    'finance': 'finance',
    'pharmacy': 'pharmacy',
    'employees': 'employee',
    'chat': 'chat',
  };

  static const _uploadCategories = <String, String>{
    'other': 'أخرى',
    'medical_report': 'تقرير طبي',
    'invoice': 'فاتورة',
    'identity': 'هوية',
    'prescription': 'وصفة',
    'xray': 'أشعة',
  };

  final TextEditingController _entityIdController = TextEditingController();
  final TextEditingController _notesController = TextEditingController();
  String _module = 'cases';
  String _category = 'other';
  bool _isPrimary = false;
  bool _isUploading = false;
  PlatformFile? _selectedFile;

  @override
  void initState() {
    super.initState();
    _module = _uploadModules.containsKey(widget.initialModule)
        ? widget.initialModule
        : 'cases';
    _entityIdController.text = widget.initialEntityId;
  }

  Future<void> _pickFile() async {
    final result = await FilePicker.platform.pickFiles(
      allowMultiple: false,
      withData: true,
      type: FileType.custom,
      allowedExtensions: const [
        'jpg',
        'jpeg',
        'png',
        'webp',
        'pdf',
        'doc',
        'docx'
      ],
    );

    if (result != null && result.files.isNotEmpty) {
      setState(() => _selectedFile = result.files.single);
    }
  }

  Future<void> _submit() async {
    final entityId = int.tryParse(_entityIdController.text.trim());
    if (_selectedFile == null || entityId == null || entityId <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('اختر ملفًا وأدخل رقم كيان صحيحًا.')),
      );
      return;
    }

    setState(() => _isUploading = true);
    try {
      final file = _selectedFile!;
      final bytes = file.bytes ?? await File(file.path!).readAsBytes();
      await ApiService().uploadAttachmentBytes(
        entityType: _entityTypes[_module] ?? 'case',
        entityId: entityId,
        fileName: file.name,
        mimeType: file.extension == 'pdf'
            ? 'application/pdf'
            : 'application/octet-stream',
        bytes: bytes,
        module: _module,
        category: _category,
        notes: _notesController.text.trim(),
        isPrimary: _isPrimary,
      );
      await widget.onUploadSuccess();
    } catch (_) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر رفع المرفق.')),
      );
    } finally {
      if (mounted) {
        setState(() => _isUploading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'رفع مرفق جديد',
            style: TextStyle(
                color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 16),
          DropdownButtonFormField<String>(
            value: _module,
            dropdownColor: const Color(0xFF111C2E),
            style: const TextStyle(color: Colors.white),
            decoration: _sheetDecoration('الوحدة'),
            items: _uploadModules.entries
                .map(
                  (entry) => DropdownMenuItem<String>(
                    value: entry.key,
                    child: Text(entry.value),
                  ),
                )
                .toList(),
            onChanged: (value) => setState(() => _module = value ?? 'cases'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _entityIdController,
            keyboardType: TextInputType.number,
            style: const TextStyle(color: Colors.white),
            decoration: _sheetDecoration('رقم الكيان'),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _category,
            dropdownColor: const Color(0xFF111C2E),
            style: const TextStyle(color: Colors.white),
            decoration: _sheetDecoration('التصنيف'),
            items: _uploadCategories.entries
                .map(
                  (entry) => DropdownMenuItem<String>(
                    value: entry.key,
                    child: Text(entry.value),
                  ),
                )
                .toList(),
            onChanged: (value) => setState(() => _category = value ?? 'other'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _notesController,
            minLines: 2,
            maxLines: 4,
            style: const TextStyle(color: Colors.white),
            decoration: _sheetDecoration('ملاحظات'),
          ),
          const SizedBox(height: 12),
          SwitchListTile(
            value: _isPrimary,
            onChanged: (value) => setState(() => _isPrimary = value),
            activeColor: const Color(0xFF10B981),
            title: const Text('تعيين كمرفق أساسي',
                style: TextStyle(color: Colors.white)),
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: _pickFile,
            icon: const Icon(Icons.attach_file_rounded),
            label: Text(_selectedFile?.name ?? 'اختيار ملف'),
          ),
          const SizedBox(height: 20),
          PremiumButton(
            label: 'رفع المرفق',
            onPressed: _submit,
            isLoading: _isUploading,
            icon: Icons.cloud_upload_outlined,
          ),
        ],
      ),
    );
  }

  InputDecoration _sheetDecoration(String label) {
    return InputDecoration(
      labelText: label,
      labelStyle: const TextStyle(color: Colors.white54),
      filled: true,
      fillColor: const Color(0xFF0F172A),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: BorderSide.none,
      ),
    );
  }

  @override
  void dispose() {
    _entityIdController.dispose();
    _notesController.dispose();
    super.dispose();
  }
}
