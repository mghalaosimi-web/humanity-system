import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../components/premium_app_header.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'screen_helpers.dart';

class PrisonerDetailsScreen extends StatefulWidget {
  final int prisonerId;
  final Map<String, dynamic>? initialData;

  const PrisonerDetailsScreen({
    super.key,
    required this.prisonerId,
    this.initialData,
  });

  @override
  State<PrisonerDetailsScreen> createState() => _PrisonerDetailsScreenState();
}

class _PrisonerDetailsScreenState extends State<PrisonerDetailsScreen> {
  Map<String, dynamic>? _prisoner;
  List<dynamic> _cases = [];
  List<dynamic> _transactions = [];
  List<dynamic> _contributions = [];
  List<dynamic> _logs = [];
  List<dynamic> _attachments = [];
  bool _isLoading = true;
  bool _isUploading = false;
  String? _error;

  bool get _canRead => Permissions.canAccessSection(ApiService().currentUser, 'prisoners');
  bool get _canCreate => Permissions.can(ApiService().currentUser, 'prisoners', 'create');

  @override
  void initState() {
    super.initState();
    _prisoner = widget.initialData;
    _fetchData();
  }

  Future<void> _fetchData() async {
    if (!_canRead) {
      setState(() {
        _isLoading = false;
        _error = Permissions.deniedMessage('تفاصيل السجين');
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final results = await Future.wait([
        ApiService().getPrisonerById(widget.prisonerId),
        ApiService().getPrisonerCases(widget.prisonerId),
        ApiService().getPrisonerTransactions(widget.prisonerId),
        ApiService().getPrisonerContributions(widget.prisonerId),
        ApiService().getPrisonerLogs(widget.prisonerId),
        ApiService().getAttachments('prisoner', widget.prisonerId),
      ]);

      setState(() {
        _prisoner = results[0] as Map<String, dynamic>;
        _cases = results[1] as List<dynamic>;
        _transactions = results[2] as List<dynamic>;
        _contributions = results[3] as List<dynamic>;
        _logs = results[4] as List<dynamic>;
        _attachments = results[5] as List<dynamic>;
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل تفاصيل السجين.';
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
        entityType: 'prisoner',
        entityId: widget.prisonerId,
        title: 'مرفق سجين',
        fileName: picked.name,
        mimeType: 'image/jpeg',
        fileKind: 'image',
        sizeBytes: bytes.length,
        contentBase64: base64Encode(bytes),
      );
      await _fetchData();
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم رفع المرفق بنجاح')),
      );
    } catch (_) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر رفع المرفق')),
      );
    } finally {
      if (mounted) {
        setState(() => _isUploading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل السجين'),
      body: AsyncBody(
        isLoading: _isLoading,
        error: _error,
        onRetry: _fetchData,
        child: _prisoner == null
            ? const AccessDeniedView(target: 'تفاصيل السجين')
            : SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    buildSectionCard(
                      title: asText(_prisoner!['name'], fallback: 'بدون اسم'),
                      children: [
                        buildInfoRow('السجن', _prisoner!['prisonName']),
                        buildInfoRow('المستشفى', _prisoner!['hospital']),
                        buildInfoRow('التشخيص', _prisoner!['diagnosis']),
                        buildInfoRow(
                          'الحالة',
                          _prisoner!['referredToSanaa'] == true ? 'محول إلى صنعاء' : 'محلي',
                        ),
                        buildInfoRow('تاريخ التسجيل', formatDate(_prisoner!['createdAt'])),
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
                      title: 'قضايا السجين',
                      children: _cases.isEmpty
                          ? [const Text('لا توجد قضايا مرتبطة.', style: TextStyle(color: Colors.white54))]
                          : _cases
                              .map(
                                (item) => Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Text(
                                    '${asText(item['caseNumber'])} • ${asText(item['caseType'])} • ${asText(item['status'])}',
                                    style: const TextStyle(color: Colors.white70),
                                  ),
                                ),
                              )
                              .toList(),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'المعاملات المالية',
                      children: _transactions.isEmpty
                          ? [const Text('لا توجد معاملات مالية.', style: TextStyle(color: Colors.white54))]
                          : _transactions
                              .map(
                                (item) => Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Text(
                                    '${asText(item['description'])} • ${asDouble(item['amount']).toStringAsFixed(0)}',
                                    style: const TextStyle(color: Colors.white70),
                                  ),
                                ),
                              )
                              .toList(),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'الداعمون',
                      children: _contributions.isEmpty
                          ? [const Text('لا توجد مساهمات بعد.', style: TextStyle(color: Colors.white54))]
                          : _contributions
                              .map(
                                (item) => Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Text(
                                    '${asText(item['supporterName'] ?? item['supporter']?['name'])} • ${asDouble(item['amount']).toStringAsFixed(0)}',
                                    style: const TextStyle(color: Colors.white70),
                                  ),
                                ),
                              )
                              .toList(),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'السجل',
                      children: _logs.isEmpty
                          ? [const Text('لا توجد سجلات متابعة.', style: TextStyle(color: Colors.white54))]
                          : _logs
                              .map(
                                (item) => Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Text(
                                    '${formatDate(item['date'])} • ${asText(item['action'] ?? item['title'])}',
                                    style: const TextStyle(color: Colors.white70),
                                  ),
                                ),
                              )
                              .toList(),
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'المرفقات',
                      children: _attachments.isEmpty
                          ? [const Text('لا توجد مرفقات.', style: TextStyle(color: Colors.white54))]
                          : _attachments
                              .map(
                                (item) => Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Text(
                                    asText(item['title']),
                                    style: const TextStyle(color: Colors.white70),
                                  ),
                                ),
                              )
                              .toList(),
                    ),
                  ],
                ),
              ),
      ),
    );
  }
}
