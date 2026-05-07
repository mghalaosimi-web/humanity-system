import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'add_patient_screen.dart';
import 'patient_details_screen.dart';

class PatientsListScreen extends StatefulWidget {
  const PatientsListScreen({super.key});

  @override
  State<PatientsListScreen> createState() => _PatientsListScreenState();
}

class _PatientsListScreenState extends State<PatientsListScreen> {
  final TextEditingController _searchController = TextEditingController();

  List<dynamic> _patients = [];
  List<dynamic> _filtered = [];
  bool _isLoading = true;
  String? _error;

  bool get _canCreate => Permissions.can(ApiService().currentUser, 'cases', 'create');

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_applyFilter);
    _fetchPatients();
  }

  Future<void> _fetchPatients() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final patients = await ApiService().getPatients(query: _searchController.text.trim());
      setState(() {
        _patients = patients;
        _filtered = List<dynamic>.from(patients);
        _isLoading = false;
      });
      _applyFilter();
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل المرضى.';
        _isLoading = false;
      });
    }
  }

  void _applyFilter() {
    final query = _searchController.text.trim().toLowerCase();
    setState(() {
      _filtered = _patients.where((item) {
        final map = Map<String, dynamic>.from(item as Map);
        return asText(map['fullName'], fallback: '').toLowerCase().contains(query) ||
            asText(map['phone'], fallback: '').toLowerCase().contains(query) ||
            asText(map['city'], fallback: '').toLowerCase().contains(query);
      }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المرضى'),
      body: Column(
        children: [
          if (!_isLoading)
            Padding(
              padding: const EdgeInsets.all(16),
              child: TextField(
                controller: _searchController,
                style: const TextStyle(color: Colors.white),
                onSubmitted: (_) => _fetchPatients(),
                decoration: InputDecoration(
                  hintText: 'ابحث بالاسم أو الهاتف أو المدينة...',
                  hintStyle: const TextStyle(color: Colors.white38),
                  prefixIcon: const Icon(Icons.search, color: Color(0xFF10B981)),
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.refresh, color: Colors.white54),
                    onPressed: _fetchPatients,
                  ),
                  filled: true,
                  fillColor: const Color(0xFF111C2E),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
            ),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? Center(child: Text(_error!, style: const TextStyle(color: Colors.white70)))
                    : _filtered.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا يوجد مرضى مطابقون.',
                            icon: Icons.personal_injury_outlined,
                            actionLabel: _canCreate ? 'إضافة مريض' : null,
                            onAction: _canCreate
                                ? () async {
                                    final created = await Navigator.of(context).push(
                                      MaterialPageRoute(builder: (_) => const AddPatientScreen()),
                                    );
                                    if (created == true) {
                                      _fetchPatients();
                                    }
                                  }
                                : null,
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchPatients,
                            child: ListView.builder(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                              itemCount: _filtered.length,
                              itemBuilder: (context, index) {
                                final patient = Map<String, dynamic>.from(_filtered[index] as Map);
                                return PremiumListCard(
                                  title: asText(patient['fullName'], fallback: 'بدون اسم'),
                                  subtitle:
                                      '${asText(patient['phone'])} • ${asText(patient['city'])}',
                                  icon: Icons.personal_injury_outlined,
                                  iconColor: const Color(0xFF10B981),
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => PatientDetailsScreen(patientId: asInt(patient['id'])),
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}
