import 'package:flutter/material.dart';

import '../../screens/accounting_tree_screen.dart';
import '../../screens/add_case_screen.dart';
import '../../screens/add_patient_screen.dart';
import '../../screens/add_prisoner_screen.dart';
import '../../screens/add_treatment_screen.dart';
import '../../screens/add_user_screen.dart';
import '../../screens/attachments_screen.dart';
import '../../screens/audit_logs_screen.dart';
import '../../screens/cases_list_screen.dart';
import '../../screens/chat_screen.dart';
import '../../screens/cost_centers_screen.dart';
import '../../screens/finance_list_screen.dart';
import '../../screens/food_baskets_list_screen.dart';
import '../../screens/hospital_services_list_screen.dart';
import '../../screens/notifications_screen.dart';
import '../../screens/patients_list_screen.dart';
import '../../screens/pending_approvals_screen.dart';
import '../../screens/pharmacy_list_screen.dart';
import '../../screens/prisoners_list_screen.dart';
import '../../screens/reports_screen.dart';
import '../../screens/settings_screen.dart';
import '../../screens/smart_assistant_screen.dart';
import '../../screens/supplies_list_screen.dart';
import '../../screens/users_list_screen.dart';
import '../../screens/workflow_screen.dart';
import '../../utils/permissions.dart';

class MobileModuleDefinition {
  final String key;
  final String label;
  final String shortLabel;
  final String permissionModule;
  final String groupId;
  final String groupTitle;
  final IconData icon;
  final Color color;
  final bool preferBottomNav;
  final WidgetBuilder? builder;

  const MobileModuleDefinition({
    required this.key,
    required this.label,
    required this.shortLabel,
    required this.permissionModule,
    required this.groupId,
    required this.groupTitle,
    required this.icon,
    required this.color,
    this.preferBottomNav = false,
    this.builder,
  });

  bool canAccess(Map<String, dynamic>? user) {
    if (key == 'dashboard') {
      return true;
    }
    return Permissions.canAccessSection(user, permissionModule);
  }
}

class MobileModuleGroup {
  final String id;
  final String title;
  final List<MobileModuleDefinition> modules;

  const MobileModuleGroup({
    required this.id,
    required this.title,
    required this.modules,
  });
}

class MobileQuickActionDefinition {
  final String label;
  final String permissionModule;
  final IconData icon;
  final Color color;
  final WidgetBuilder builder;

  const MobileQuickActionDefinition({
    required this.label,
    required this.permissionModule,
    required this.icon,
    required this.color,
    required this.builder,
  });
}

final List<MobileModuleDefinition> mobileModuleDefinitions = [
  const MobileModuleDefinition(
    key: 'dashboard',
    label: 'لوحة التحكم',
    shortLabel: 'الرئيسية',
    permissionModule: 'dashboard',
    groupId: 'home',
    groupTitle: 'الرئيسية',
    icon: Icons.space_dashboard_rounded,
    color: Color(0xFF10B981),
    preferBottomNav: true,
  ),
  const MobileModuleDefinition(
    key: 'users',
    label: 'المستخدمون والإدارة',
    shortLabel: 'المستخدمون',
    permissionModule: 'users',
    groupId: 'admin',
    groupTitle: 'الإدارة',
    icon: Icons.group_outlined,
    color: Color(0xFF38BDF8),
    builder: _usersBuilder,
  ),
  const MobileModuleDefinition(
    key: 'audit',
    label: 'سجل النشاط',
    shortLabel: 'النشاط',
    permissionModule: 'activity',
    groupId: 'admin',
    groupTitle: 'الإدارة',
    icon: Icons.history_rounded,
    color: Color(0xFFF59E0B),
    builder: _auditBuilder,
  ),
  const MobileModuleDefinition(
    key: 'workflow',
    label: 'سير العمل',
    shortLabel: 'سير العمل',
    permissionModule: 'workflow',
    groupId: 'admin',
    groupTitle: 'الإدارة',
    icon: Icons.approval_outlined,
    color: Color(0xFFEF4444),
    builder: _workflowBuilder,
  ),
  const MobileModuleDefinition(
    key: 'settings',
    label: 'الإعدادات',
    shortLabel: 'الإعدادات',
    permissionModule: 'settings',
    groupId: 'admin',
    groupTitle: 'الإدارة',
    icon: Icons.settings_outlined,
    color: Color(0xFF94A3B8),
    builder: _settingsBuilder,
  ),
  const MobileModuleDefinition(
    key: 'prisoners',
    label: 'السجناء',
    shortLabel: 'السجناء',
    permissionModule: 'prisoners',
    groupId: 'prisoners',
    groupTitle: 'وحدة السجناء',
    icon: Icons.shield_outlined,
    color: Color(0xFF06B6D4),
    preferBottomNav: true,
    builder: _prisonersBuilder,
  ),
  const MobileModuleDefinition(
    key: 'patients',
    label: 'المرضى',
    shortLabel: 'المرضى',
    permissionModule: 'patients',
    groupId: 'patients',
    groupTitle: 'الخدمات الطبية',
    icon: Icons.personal_injury_outlined,
    color: Color(0xFF2DD4BF),
    preferBottomNav: true,
    builder: _patientsBuilder,
  ),
  const MobileModuleDefinition(
    key: 'cases',
    label: 'الحالات الطبية',
    shortLabel: 'الحالات',
    permissionModule: 'cases',
    groupId: 'patients',
    groupTitle: 'الخدمات الطبية',
    icon: Icons.folder_shared_outlined,
    color: Color(0xFFF59E0B),
    builder: _casesBuilder,
  ),
  const MobileModuleDefinition(
    key: 'hospitalServices',
    label: 'الخدمات الطبية',
    shortLabel: 'الخدمات',
    permissionModule: 'hospitalServices',
    groupId: 'patients',
    groupTitle: 'الخدمات الطبية',
    icon: Icons.local_hospital_outlined,
    color: Color(0xFFFB7185),
    builder: _hospitalServicesBuilder,
  ),
  const MobileModuleDefinition(
    key: 'pharmacy',
    label: 'الصيدلية',
    shortLabel: 'الصيدلية',
    permissionModule: 'pharmacy',
    groupId: 'patients',
    groupTitle: 'الخدمات الطبية',
    icon: Icons.medication_outlined,
    color: Color(0xFFF472B6),
    builder: _pharmacyBuilder,
  ),
  const MobileModuleDefinition(
    key: 'supplies',
    label: 'المستلزمات الطبية',
    shortLabel: 'المستلزمات',
    permissionModule: 'supplies',
    groupId: 'patients',
    groupTitle: 'الخدمات الطبية',
    icon: Icons.inventory_2_outlined,
    color: Color(0xFF818CF8),
    builder: _suppliesBuilder,
  ),
  const MobileModuleDefinition(
    key: 'finance',
    label: 'المالية',
    shortLabel: 'المالية',
    permissionModule: 'finance',
    groupId: 'finance',
    groupTitle: 'المالية والتقارير',
    icon: Icons.account_balance_wallet_outlined,
    color: Color(0xFFFBBF24),
    preferBottomNav: true,
    builder: _financeBuilder,
  ),
  const MobileModuleDefinition(
    key: 'reports',
    label: 'التقارير',
    shortLabel: 'التقارير',
    permissionModule: 'reports',
    groupId: 'finance',
    groupTitle: 'المالية والتقارير',
    icon: Icons.analytics_outlined,
    color: Color(0xFF34D399),
    preferBottomNav: true,
    builder: _reportsBuilder,
  ),
  const MobileModuleDefinition(
    key: 'attachments',
    label: 'المرفقات',
    shortLabel: 'المرفقات',
    permissionModule: 'attachments',
    groupId: 'finance',
    groupTitle: 'المالية والتقارير',
    icon: Icons.attach_file_rounded,
    color: Color(0xFF60A5FA),
    builder: _attachmentsBuilder,
  ),
  const MobileModuleDefinition(
    key: 'costCenters',
    label: 'مراكز التكلفة',
    shortLabel: 'مراكز التكلفة',
    permissionModule: 'finance',
    groupId: 'finance',
    groupTitle: 'المالية والتقارير',
    icon: Icons.account_tree_outlined,
    color: Color(0xFF60A5FA),
    builder: _costCentersBuilder,
  ),
  const MobileModuleDefinition(
    key: 'accountingTree',
    label: 'شجرة الحسابات',
    shortLabel: 'الحسابات',
    permissionModule: 'finance',
    groupId: 'finance',
    groupTitle: 'المالية والتقارير',
    icon: Icons.schema_outlined,
    color: Color(0xFF22C55E),
    builder: _accountingTreeBuilder,
  ),
  const MobileModuleDefinition(
    key: 'approvals',
    label: 'الموافقات المعلقة',
    shortLabel: 'الموافقات',
    permissionModule: 'activity',
    groupId: 'finance',
    groupTitle: 'المالية والتقارير',
    icon: Icons.pending_actions_outlined,
    color: Color(0xFFEF4444),
    builder: _approvalsBuilder,
  ),
  const MobileModuleDefinition(
    key: 'foodBaskets',
    label: 'السلال الغذائية',
    shortLabel: 'السلال',
    permissionModule: 'foodBaskets',
    groupId: 'support',
    groupTitle: 'برامج الدعم',
    icon: Icons.volunteer_activism_outlined,
    color: Color(0xFFA78BFA),
    builder: _foodBasketsBuilder,
  ),
  const MobileModuleDefinition(
    key: 'chat',
    label: 'المحادثات',
    shortLabel: 'المحادثات',
    permissionModule: 'chat',
    groupId: 'support',
    groupTitle: 'برامج الدعم',
    icon: Icons.chat_bubble_outline_rounded,
    color: Color(0xFF14B8A6),
    builder: _chatBuilder,
  ),
  const MobileModuleDefinition(
    key: 'assistant',
    label: 'المساعد الذكي',
    shortLabel: 'المساعد',
    permissionModule: 'ai',
    groupId: 'support',
    groupTitle: 'برامج الدعم',
    icon: Icons.auto_awesome_outlined,
    color: Color(0xFF14B8A6),
    builder: _assistantBuilder,
  ),
  const MobileModuleDefinition(
    key: 'notifications',
    label: 'الإشعارات',
    shortLabel: 'الإشعارات',
    permissionModule: 'notifications',
    groupId: 'support',
    groupTitle: 'برامج الدعم',
    icon: Icons.notifications_outlined,
    color: Color(0xFFFB7185),
    builder: _notificationsBuilder,
  ),
];

List<MobileModuleDefinition> accessibleModules(Map<String, dynamic>? user) {
  return mobileModuleDefinitions
      .where((module) => module.canAccess(user))
      .toList();
}

List<MobileModuleDefinition> buildBottomNavModules(Map<String, dynamic>? user) {
  final modules = accessibleModules(user);
  final selected = <MobileModuleDefinition>[];

  final dashboard = modules.where((module) => module.key == 'dashboard');
  selected.addAll(dashboard);

  for (final module in modules
      .where((module) => module.preferBottomNav && module.key != 'dashboard')) {
    if (selected.any((item) => item.key == module.key)) {
      continue;
    }
    if (selected.length >= 4) {
      break;
    }
    selected.add(module);
  }

  for (final module in modules) {
    if (selected.any((item) => item.key == module.key)) {
      continue;
    }
    if (selected.length >= 4) {
      break;
    }
    selected.add(module);
  }

  return selected;
}

List<MobileModuleGroup> buildDrawerGroups(Map<String, dynamic>? user) {
  final grouped = <String, List<MobileModuleDefinition>>{};
  final titles = <String, String>{};

  for (final module in accessibleModules(user)) {
    grouped
        .putIfAbsent(module.groupId, () => <MobileModuleDefinition>[])
        .add(module);
    titles[module.groupId] = module.groupTitle;
  }

  return grouped.entries
      .map(
        (entry) => MobileModuleGroup(
          id: entry.key,
          title: titles[entry.key] ?? '',
          modules: entry.value,
        ),
      )
      .toList();
}

List<MobileQuickActionDefinition> buildQuickActions(
    Map<String, dynamic>? user) {
  final actions = <MobileQuickActionDefinition>[];

  if (Permissions.can(user, 'prisoners', 'create')) {
    actions.add(
      const MobileQuickActionDefinition(
        label: 'إضافة سجين',
        permissionModule: 'prisoners',
        icon: Icons.person_add_alt_1_outlined,
        color: Color(0xFF06B6D4),
        builder: _addPrisonerBuilder,
      ),
    );
  }

  if (Permissions.can(user, 'patients', 'create')) {
    actions.add(
      const MobileQuickActionDefinition(
        label: 'إضافة مريض',
        permissionModule: 'patients',
        icon: Icons.personal_injury_outlined,
        color: Color(0xFF2DD4BF),
        builder: _addPatientBuilder,
      ),
    );
  }

  if (Permissions.can(user, 'cases', 'create')) {
    actions.add(
      const MobileQuickActionDefinition(
        label: 'إضافة حالة',
        permissionModule: 'cases',
        icon: Icons.note_add_outlined,
        color: Color(0xFFF59E0B),
        builder: _addCaseBuilder,
      ),
    );
  }

  if (Permissions.can(user, 'pharmacy', 'create')) {
    actions.add(
      const MobileQuickActionDefinition(
        label: 'صرف علاج',
        permissionModule: 'pharmacy',
        icon: Icons.medication_outlined,
        color: Color(0xFFF472B6),
        builder: _addTreatmentBuilder,
      ),
    );
  }

  if (Permissions.can(user, 'users', 'create')) {
    actions.add(
      const MobileQuickActionDefinition(
        label: 'إضافة مستخدم',
        permissionModule: 'users',
        icon: Icons.group_outlined,
        color: Color(0xFF38BDF8),
        builder: _addUserBuilder,
      ),
    );
  }

  return actions;
}

Widget _usersBuilder(BuildContext context) => const UsersListScreen();
Widget _addUserBuilder(BuildContext context) => const AddUserScreen();
Widget _auditBuilder(BuildContext context) => const AuditLogsScreen();
Widget _workflowBuilder(BuildContext context) => const WorkflowScreen();
Widget _settingsBuilder(BuildContext context) => const SettingsScreen();
Widget _prisonersBuilder(BuildContext context) => const PrisonersListScreen();
Widget _addPrisonerBuilder(BuildContext context) => const AddPrisonerScreen();
Widget _patientsBuilder(BuildContext context) => const PatientsListScreen();
Widget _addPatientBuilder(BuildContext context) => const AddPatientScreen();
Widget _casesBuilder(BuildContext context) => const CasesListScreen();
Widget _addCaseBuilder(BuildContext context) => const AddCaseScreen();
Widget _hospitalServicesBuilder(BuildContext context) =>
    const HospitalServicesListScreen();
Widget _pharmacyBuilder(BuildContext context) => const PharmacyListScreen();
Widget _addTreatmentBuilder(BuildContext context) => const AddTreatmentScreen();
Widget _suppliesBuilder(BuildContext context) => const SuppliesListScreen();
Widget _financeBuilder(BuildContext context) => const FinanceListScreen();
Widget _reportsBuilder(BuildContext context) => const ReportsScreen();
Widget _attachmentsBuilder(BuildContext context) => const AttachmentsScreen();
Widget _costCentersBuilder(BuildContext context) => const CostCentersScreen();
Widget _accountingTreeBuilder(BuildContext context) =>
    const AccountingTreeScreen();
Widget _approvalsBuilder(BuildContext context) =>
    const PendingApprovalsScreen();
Widget _foodBasketsBuilder(BuildContext context) =>
    const FoodBasketsListScreen();
Widget _chatBuilder(BuildContext context) => const ChatScreen();
Widget _assistantBuilder(BuildContext context) => const SmartAssistantScreen();
Widget _notificationsBuilder(BuildContext context) =>
    const NotificationsScreen();
