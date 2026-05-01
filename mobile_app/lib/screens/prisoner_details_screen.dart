import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_snackbar.dart';
import '../services/api_service.dart';

class PrisonerDetailsScreen extends StatefulWidget {
  final Map<String, dynamic> prisonerData;

  const PrisonerDetailsScreen({super.key, required this.prisonerData});

  @override
  State<PrisonerDetailsScreen> createState() => _PrisonerDetailsScreenState();
}

class _PrisonerDetailsScreenState extends State<PrisonerDetailsScreen> {
  List<dynamic> _attachments = [];
  bool _isLoadingAttachments = true;
  bool _isUploading = false;

  @override
  void initState() {
    super.initState();
    _fetchAttachments();
  }

  Future<void> _fetchAttachments() async {
    setState(() => _isLoadingAttachments = true);
    final prisonerId = widget.prisonerData['id'];
    if (prisonerId == null) {
      if (mounted) {
        setState(() {
          _attachments = [];
          _isLoadingAttachments = false;
        });
      }
      return;
    }
    final attachments = await ApiService().getAttachments('prisoner', prisonerId);
    if (mounted) {
      setState(() {
        _attachments = attachments;
        _isLoadingAttachments = false;
      });
    }
  }

  Future<void> _pickAndUpload() async {
    final picker = ImagePicker();
    final image = await picker.pickImage(source: ImageSource.gallery, imageQuality: 70);
    
    if (image == null) return;

    setState(() => _isUploading = true);

    try {
      final bytes = await image.readAsBytes();
      final base64String = base64Encode(bytes);
      final fileName = image.name;
      final size = bytes.length;

      final prisonerId = widget.prisonerData['id'];
      if (prisonerId == null) throw 'Prisoner ID is missing';

      await ApiService().uploadAttachment(
        entityType: 'prisoner',
        entityId: prisonerId,
        title: 'مرفق جديد',
        fileName: fileName,
        mimeType: 'image/jpeg',
        fileKind: 'image',
        sizeBytes: size,
        contentBase64: base64String,
      );

      if (mounted) {
        PremiumSnackbar.showSuccess(context, 'تم رفع المرفق بنجاح');
        _fetchAttachments();
      }
    } catch (e) {
      if (mounted) PremiumSnackbar.showError(context, 'تعذر رفع المرفق');
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  Future<void> _deleteAttachment(int id) async {
    try {
      await ApiService().deleteAttachment(id);
      if (mounted) {
        PremiumSnackbar.showSuccess(context, 'تم حذف المرفق');
        _fetchAttachments();
      }
    } catch (e) {
      if (mounted) PremiumSnackbar.showError(context, 'تعذر حذف المرفق');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isReferred = widget.prisonerData['referredToSanaa'] == true;
    final statusColor = isReferred ? Colors.amber : const Color(0xFF00D4FF);
    final statusText = isReferred ? 'محول لصنعاء' : 'محلي';

    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل السجين', showMenu: false),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            // Header Card
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: const Color(0xFF111C2E),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: Colors.white.withOpacity(0.05)),
                boxShadow: [
                  BoxShadow(color: Colors.black.withOpacity(0.2), blurRadius: 10, offset: const Offset(0, 4)),
                ],
              ),
              child: Column(
                children: [
                  const CircleAvatar(
                    radius: 40,
                    backgroundColor: Color(0xFF1E293B),
                    child: Icon(Icons.person, size: 40, color: Color(0xFF00D4FF)),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    widget.prisonerData['name'] ?? 'بدون اسم',
                    style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: statusColor.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: statusColor.withOpacity(0.3)),
                    ),
                    child: Text(
                      statusText,
                      style: TextStyle(color: statusColor, fontSize: 14, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            
            // Details Card
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: const Color(0xFF111C2E),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: Colors.white.withOpacity(0.05)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('البيانات الأساسية', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 16),
                  _buildDetailRow(Icons.account_balance, 'السجن', widget.prisonerData['prisonName'] ?? '-'),
                  _buildDetailRow(Icons.local_hospital, 'المستشفى', widget.prisonerData['hospital'] ?? '-'),
                  _buildDetailRow(Icons.medical_information, 'التشخيص', widget.prisonerData['diagnosis'] ?? '-'),
                  if (widget.prisonerData['createdAt'] != null)
                    _buildDetailRow(Icons.calendar_today, 'تاريخ التسجيل', widget.prisonerData['createdAt'].toString().substring(0, 10)),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Attachments Section
            Container(
              padding: const EdgeInsets.all(24),
              width: double.infinity,
              decoration: BoxDecoration(
                color: const Color(0xFF111C2E),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: Colors.white.withOpacity(0.05)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('المرفقات والتوثيق', style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                      if (!_isUploading)
                        IconButton(
                          icon: const Icon(Icons.add_a_photo, color: Color(0xFF10B981)),
                          onPressed: _pickAndUpload,
                        )
                      else
                        const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF10B981))),
                    ],
                  ),
                  const SizedBox(height: 16),
                  if (_isLoadingAttachments)
                    const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
                  else if (_attachments.isEmpty)
                    const Center(
                      child: Padding(
                        padding: EdgeInsets.symmetric(vertical: 20),
                        child: Text('لا توجد مرفقات حالياً', style: TextStyle(color: Colors.white38)),
                      ),
                    )
                  else
                    GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                        childAspectRatio: 0.8,
                      ),
                      itemCount: _attachments.length,
                      itemBuilder: (context, index) {
                        final att = _attachments[index];
                        final rawKind = att['fileKind']?.toString() ?? '';
                        final rawMime = att['mimeType']?.toString() ?? '';
                        final isImage = rawKind == 'image' || rawMime.startsWith('image/');
                        final contentUrl = att['contentUrl']?.toString();
                        
                        return Container(
                          decoration: BoxDecoration(
                            color: const Color(0xFF07111F),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: Colors.white.withOpacity(0.05)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: ClipRRect(
                                  borderRadius: const BorderRadius.vertical(top: Radius.circular(16)),
                                  child: isImage && contentUrl != null && contentUrl.isNotEmpty
                                      ? Builder(builder: (ctx) {
                                          try {
                                            final rawBase64 = contentUrl.contains(',')
                                                ? contentUrl.split(',').last
                                                : contentUrl;
                                            return Image.memory(
                                              base64Decode(rawBase64),
                                              fit: BoxFit.cover,
                                              width: double.infinity,
                                              errorBuilder: (_, __, ___) => const Center(
                                                child: Icon(Icons.broken_image, color: Colors.white24, size: 32),
                                              ),
                                            );
                                          } catch (_) {
                                            return const Center(
                                              child: Icon(Icons.broken_image, color: Colors.white24, size: 32),
                                            );
                                          }
                                        })
                                      : Center(
                                          child: Column(
                                            mainAxisAlignment: MainAxisAlignment.center,
                                            children: [
                                              Icon(
                                                contentUrl == null || contentUrl.isEmpty
                                                    ? Icons.error_outline
                                                    : Icons.insert_drive_file,
                                                color: Colors.white24,
                                                size: 32,
                                              ),
                                              if (contentUrl == null || contentUrl.isEmpty)
                                                const Padding(
                                                  padding: EdgeInsets.only(top: 4),
                                                  child: Text('لا يمكن عرض هذا المرفق', style: TextStyle(color: Colors.white24, fontSize: 9), textAlign: TextAlign.center),
                                                ),
                                            ],
                                          ),
                                        ),
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.all(8.0),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        att['title']?.toString() ?? 'مرفق',
                                        style: const TextStyle(color: Colors.white, fontSize: 12),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                    IconButton(
                                      icon: const Icon(Icons.delete_outline, color: Colors.redAccent, size: 18),
                                      onPressed: () => _deleteAttachment(att['id']),
                                      padding: EdgeInsets.zero,
                                      constraints: const BoxConstraints(),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                ],
              ),
            ),
            const SizedBox(height: 100),
          ],
        ),
      ),
    );
  }

  Widget _buildDetailRow(IconData icon, String label, String value, {Color color = const Color(0xFF00D4FF)}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16.0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 12),
          SizedBox(
            width: 100,
            child: Text(label, style: const TextStyle(color: Colors.white54, fontSize: 14)),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
    );
  }
}
