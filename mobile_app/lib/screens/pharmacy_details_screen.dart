import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'screen_helpers.dart';

class PharmacyDetailsScreen extends StatefulWidget {
  final int pharmacyId;
  final Map<String, dynamic>? initialData;

  const PharmacyDetailsScreen({
    super.key,
    required this.pharmacyId,
    this.initialData,
  });

  @override
  State<PharmacyDetailsScreen> createState() => _PharmacyDetailsScreenState();
}

class _PharmacyDetailsScreenState extends State<PharmacyDetailsScreen> {
  Map<String, dynamic>? _item;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _item = widget.initialData;
    _fetchDetails();
  }

  Future<void> _fetchDetails() async {
    if (!Permissions.canAccessSection(ApiService().currentUser, 'pharmacy')) {
      setState(() {
        _error = Permissions.deniedMessage('تفاصيل الصيدلية');
        _isLoading = false;
      });
      return;
    }

    try {
      final item = await ApiService().getPharmacyItemById(widget.pharmacyId);
      setState(() {
        _item = item;
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل تفاصيل الصيدلية.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل الصرف'),
      body: AsyncBody(
        isLoading: _isLoading,
        error: _error,
        onRetry: _fetchDetails,
        child: _item == null
            ? const AccessDeniedView(target: 'تفاصيل الصيدلية')
            : SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: buildSectionCard(
                  title: asText(_item!['medicineName'], fallback: 'دواء غير محدد'),
                  children: [
                    buildInfoRow('المريض', _item!['patientName']),
                    buildInfoRow('الدواء', _item!['medicineName']),
                    buildInfoRow('السعر', asDouble(_item!['price']).toStringAsFixed(0)),
                    buildInfoRow('الكمية', _item!['quantity']),
                    buildInfoRow('الوصفة', _item!['prescription']),
                    buildInfoRow('تاريخ الصرف', formatDate(_item!['createdAt'])),
                  ],
                ),
              ),
      ),
    );
  }
}
