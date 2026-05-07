import 'package:flutter/material.dart';

import '../../screens/attachments_screen.dart';
import '../../screens/audit_logs_screen.dart';
import '../../screens/case_details_screen.dart';
import '../../screens/cases_list_screen.dart';
import '../../screens/chat_screen.dart';
import '../../screens/finance_list_screen.dart';
import '../../screens/hospital_services_list_screen.dart';
import '../../screens/notifications_screen.dart';
import '../../screens/patient_details_screen.dart';
import '../../screens/patients_list_screen.dart';
import '../../screens/pharmacy_list_screen.dart';
import '../../screens/prisoner_details_screen.dart';
import '../../screens/prisoners_list_screen.dart';
import '../../screens/reports_screen.dart';
import '../../screens/settings_screen.dart';
import '../../screens/smart_assistant_screen.dart';
import '../../screens/users_list_screen.dart';
import '../../screens/workflow_screen.dart';

Future<bool> openActionUrl(BuildContext context, String actionUrl) async {
  if (actionUrl.isEmpty) {
    return false;
  }

  if (actionUrl == '/patients/pharmacy' || actionUrl == '/pharmacy') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const PharmacyListScreen()),
    );
    return true;
  }

  if (actionUrl == '/patients') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const PatientsListScreen()),
    );
    return true;
  }

  if (actionUrl == '/cases') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const CasesListScreen()),
    );
    return true;
  }

  if (actionUrl == '/prisoners') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const PrisonersListScreen()),
    );
    return true;
  }

  if (actionUrl == '/finance' || actionUrl.startsWith('/finance/')) {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const FinanceListScreen()),
    );
    return true;
  }

  if (actionUrl == '/reports') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const ReportsScreen()),
    );
    return true;
  }

  if (actionUrl == '/hospital-services' || actionUrl == '/services') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const HospitalServicesListScreen()),
    );
    return true;
  }

  if (actionUrl == '/attachments') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const AttachmentsScreen()),
    );
    return true;
  }

  if (actionUrl == '/workflow') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const WorkflowScreen()),
    );
    return true;
  }

  if (actionUrl == '/chat') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const ChatScreen()),
    );
    return true;
  }

  if (actionUrl == '/notifications') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const NotificationsScreen()),
    );
    return true;
  }

  if (actionUrl == '/settings') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const SettingsScreen()),
    );
    return true;
  }

  if (actionUrl == '/ai' || actionUrl == '/assistant') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const SmartAssistantScreen()),
    );
    return true;
  }

  if (actionUrl == '/activity' || actionUrl == '/audit-log') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const AuditLogsScreen()),
    );
    return true;
  }

  if (actionUrl == '/employees' || actionUrl == '/users') {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const UsersListScreen()),
    );
    return true;
  }

  if (actionUrl.startsWith('/patients/')) {
    final patientId = int.tryParse(actionUrl.split('/').last);
    if (patientId != null) {
      await Navigator.of(context).push(
        MaterialPageRoute(
            builder: (_) => PatientDetailsScreen(patientId: patientId)),
      );
      return true;
    }
  }

  if (actionUrl.startsWith('/cases/')) {
    final caseId = int.tryParse(actionUrl.split('/').last);
    if (caseId != null) {
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => CaseDetailsScreen(caseId: caseId)),
      );
      return true;
    }
  }

  if (actionUrl.startsWith('/prisoners/')) {
    final prisonerId = int.tryParse(actionUrl.split('/').last);
    if (prisonerId != null) {
      await Navigator.of(context).push(
        MaterialPageRoute(
            builder: (_) => PrisonerDetailsScreen(prisonerId: prisonerId)),
      );
      return true;
    }
  }

  return false;
}
