import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'screen_helpers.dart';

class PatientDetailsScreen extends StatefulWidget {
  final int patientId;

  const PatientDetailsScreen({super.key, required this.patientId});

  @override
  State<PatientDetailsScreen> createState() => _PatientDetailsScreenState();
}

class _PatientDetailsScreenState extends State<PatientDetailsScreen> {
  Map<String, dynamic>? _patient;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchDetails();
  }

  Future<void> _fetchDetails() async {
    if (!Permissions.canAccessSection(ApiService().currentUser, 'cases')) {
      setState(() {
        _error = Permissions.deniedMessage('تفاصيل المريض');
        _isLoading = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final patient = await ApiService().getPatientById(widget.patientId);
      setState(() {
        _patient = patient;
        _isLoading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل تفاصيل المريض.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل المريض'),
      body: AsyncBody(
        isLoading: _isLoading,
        error: _error,
        onRetry: _fetchDetails,
        child: _patient == null
            ? const AccessDeniedView(target: 'تفاصيل المريض')
            : SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    buildSectionCard(
                      title: asText(_patient!['fullName']),
                      children: [
                        buildInfoRow('الهاتف', _patient!['phone']),
                        buildInfoRow('العمر', _patient!['age']),
                        buildInfoRow('الجنس', _patient!['gender']),
                        buildInfoRow('المدينة', _patient!['city']),
                        buildInfoRow('اسم المرافق', _patient!['companionName']),
                        buildInfoRow('هاتف المرافق', _patient!['companionPhone']),
                        buildInfoRow('ملاحظات', _patient!['notes']),
                        buildInfoRow('تاريخ التسجيل', formatDate(_patient!['createdAt'])),
                      ],
                    ),
                    const SizedBox(height: 16),
                    buildSectionCard(
                      title: 'الحالات المرتبطة',
                      children: _buildCases(),
                    ),
                  ],
                ),
              ),
      ),
    );
  }

  List<Widget> _buildCases() {
    final cases = (_patient!['cases'] as List?) ?? const <dynamic>[];
    if (cases.isEmpty) {
      return [const Text('لا توجد حالات مرتبطة.', style: TextStyle(color: Colors.white54))];
    }

    return cases
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .map(
          (item) => Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Text(
              '${asText(item['caseType'])} • ${asText(item['status'])} • ${asText(item['hospital'])}',
              style: const TextStyle(color: Colors.white70),
            ),
          ),
        )
        .toList();
  }
}
