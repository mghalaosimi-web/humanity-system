import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../components/premium_app_header.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'screen_helpers.dart';

class CaseDetailsScreen extends StatefulWidget {
  final int caseId;
  final Map<String, dynamic>? initialData;

  const CaseDetailsScreen({
    super.key,
    required this.caseId,
    this.initialData,
  });

  @override
  State<CaseDetailsScreen> createState() => _CaseDetailsScreenState();
}

class _CaseDetailsScreenState extends State<CaseDetailsScreen> {
  Map<String, dynamic>? _caseData;
  List<dynamic> _attachments = [];
  bool _isLoading = true;
  bool _isUploading = false;
  String? _error;

  bool get _canRead => Permissions.canAccessSection(ApiService().currentUser, 'cases');
  bool get _canCreate => Permissions.can(ApiService().currentUser, 'cases', 'create');

  @override
  void initState() {
    super.initState();
    _caseData = widget.initialData;
    _fetchDetails();
  }

  Future<void> _fetchDetails() async {
    if (!_canRead) {
      setState(() {
        _isLoading = false;
        _error = Permissions.deniedMessage('تفاصيل الحالة');
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final results = await Future.wait([
        ApiService().getCaseById(widget.caseId),
        ApiService().getAttachments('case', widget.caseId),
      ]);
      setState(() {
        _caseData = results[0] as Map<String, dynamic>;
        _attachments = results[1] as List<dynamic>;
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل تفاصيل الحالة.';
        _isLoading = false;
      });
    }
  }

  Future<void> _uploadAttachment() async {
    final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70);
    if (picked == null) {
      return;
    }

    setState(() => _isUploading = true);
    try {
      final bytes = await picked.readAsBytes();
      await ApiService().uploadAttachment(
        entityType: 'case',
        entityId: widget.caseId,
        title: 'مرفق حالة',
        fileName: picked.name,
        mimeType: 'image/jpeg',
        fileKind: 'image',
        sizeBytes: bytes.length,
        contentBase64: base64Encode(bytes),
      );
      await _fetchDetails();
    } finally {
      if (mounted) {
        setState(() => _isUploading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل الحالة'),
      body: AsyncBody(
        isLoading: _isLoading,
        error: _error,
        onRetry: _fetchDetails,
        child: _caseData == null
            ? const AccessDeniedView(target: 'تفاصيل الحالة')
            : SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    buildSectionCard(
                      title: asText(_caseData!['name'], fallback: 'بدون اسم'),
                      children: [
                        buildInfoRow('رقم الحالة', _caseData!['caseNumber']),
                        buildInfoRow('النوع', _caseData!['caseType']),
                        buildInfoRow('الحالة', _caseData!['status']),
                        buildInfoRow('المستشفى', _caseData!['hospital']),
                        buildInfoRow('الفرع', _caseData!['branch']),
                        buildInfoRow('التشخيص', _caseData!['diagnosis']),
                        buildInfoRow('الاعتماد', _caseData!['approvedType']),
                        buildInfoRow('تاريخ الإنشاء', formatDate(_caseData!['createdAt'])),
                      ],
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'إجراءات',
                      children: [
                        buildActionButtons(
                          [
                            if (_canCreate)
                              buildPrimaryAction(
                                label: 'إضافة مرفق',
                                onPressed: _isUploading ? null : _uploadAttachment,
                                icon: Icons.add_a_photo_outlined,
                                isLoading: _isUploading,
                              ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'الاعتمادات',
                      children: _buildFinancialEntries(
                        (_caseData!['approvals'] as List?) ?? const <dynamic>[],
                        (item) =>
                            '${asText(item['approvalType'])} • ${asDouble(item['amount']).toStringAsFixed(0)}',
                      ),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'المصروفات',
                      children: _buildFinancialEntries(
                        (_caseData!['expenses'] as List?) ?? const <dynamic>[],
                        (item) =>
                            '${asText(item['expenseType'])} • ${asDouble(item['amount']).toStringAsFixed(0)}',
                      ),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'التقارير اليومية',
                      children: _buildFinancialEntries(
                        (_caseData!['dailyReports'] as List?) ?? const <dynamic>[],
                        (item) =>
                            '${formatDate(item['visitDate'])} • ${asText(item['patientStatus'])}',
                      ),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'المرفقات',
                      children: _buildFinancialEntries(
                        _attachments,
                        (item) => asText(item['title']),
                      ),
                    ),
                  ],
                ),
              ),
      ),
    );
  }

  List<Widget> _buildFinancialEntries(
    List<dynamic> items,
    String Function(Map<String, dynamic>) formatter,
  ) {
    if (items.isEmpty) {
      return [const Text('لا توجد بيانات.', style: TextStyle(color: Colors.white54))];
    }

    return items
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .map(
          (item) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text(
              formatter(item),
              style: const TextStyle(color: Colors.white70),
            ),
          ),
        )
        .toList();
  }
}
