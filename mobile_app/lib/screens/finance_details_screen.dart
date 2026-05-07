import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_scaffold.dart';
import '../utils/text_utils.dart';
import 'patient_details_screen.dart';
import 'screen_helpers.dart';

class FinanceDetailsScreen extends StatelessWidget {
  final Map<String, dynamic> summary;
  final Map<String, dynamic> item;

  const FinanceDetailsScreen({
    super.key,
    required this.summary,
    required this.item,
  });

  @override
  Widget build(BuildContext context) {
    final patient = item['patientCase']?['patient'];
    final patientId = asInt(patient?['id']);

    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'تفاصيل العملية المالية'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            buildSectionCard(
              title: item['kind'] == 'approval' ? 'اعتماد مالي' : 'عملية صرف',
              children: [
                buildInfoRow('المريض', patient?['fullName']),
                buildInfoRow('النوع', item['type'] ?? item['approvalType'] ?? item['category'] ?? item['expenseType']),
                buildInfoRow('الرقم', item['approvalNumber'] ?? item['id']),
                buildInfoRow(
                  'المبلغ',
                  item['kind'] == 'approval'
                      ? asDouble(item['amount']).toStringAsFixed(0)
                      : asDouble(item['total'] ?? item['amount']).toStringAsFixed(0),
                ),
                buildInfoRow('التاريخ', formatDate(item['createdAt'])),
                buildInfoRow('الوصف', item['description'] ?? item['reason'] ?? item['notes']),
              ],
            ),
            const SizedBox(height: 16),
            buildSectionCard(
              title: 'ملخص مالي',
              children: [
                buildInfoRow('إجمالي الاعتمادات', asDouble(summary['totalApproved']).toStringAsFixed(0)),
                buildInfoRow('إجمالي المصروفات', asDouble(summary['totalSpent']).toStringAsFixed(0)),
                buildInfoRow('المتبقي', asDouble(summary['remaining']).toStringAsFixed(0)),
              ],
            ),
            const SizedBox(height: 16),
            buildSectionCard(
              title: 'إجراءات',
              children: [
                buildActionButtons(
                  [
                    if (patientId > 0)
                      buildPrimaryAction(
                        label: 'فتح ملف المريض',
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => PatientDetailsScreen(patientId: patientId),
                          ),
                        ),
                        icon: Icons.open_in_new,
                      ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
