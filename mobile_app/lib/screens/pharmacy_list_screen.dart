import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'add_treatment_screen.dart';
import 'pharmacy_details_screen.dart';

class PharmacyListScreen extends StatefulWidget {
  const PharmacyListScreen({super.key});

  @override
  State<PharmacyListScreen> createState() => _PharmacyListScreenState();
}

class _PharmacyListScreenState extends State<PharmacyListScreen> {
  final TextEditingController _searchController = TextEditingController();

  List<dynamic> _items = [];
  List<dynamic> _filteredItems = [];
  bool _isLoading = true;
  String? _error;

  bool get _canCreate => Permissions.can(ApiService().currentUser, 'pharmacy', 'create');

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_applyFilter);
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final items = await ApiService().getPharmacyItems();
      setState(() {
        _items = items;
        _filteredItems = List<dynamic>.from(items);
        _isLoading = false;
      });
      _applyFilter();
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل بيانات الصيدلية.';
        _isLoading = false;
      });
    }
  }

  void _applyFilter() {
    final query = _searchController.text.trim().toLowerCase();
    setState(() {
      _filteredItems = _items.where((item) {
        final map = Map<String, dynamic>.from(item as Map);
        return asText(map['patientName'], fallback: '').toLowerCase().contains(query) ||
            asText(map['medicineName'], fallback: '').toLowerCase().contains(query);
      }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الصيدلية'),
      body: Column(
        children: [
          if (!_isLoading && _error == null && _items.isNotEmpty)
            Padding(
              padding: const EdgeInsets.all(16),
              child: TextField(
                controller: _searchController,
                style: const TextStyle(color: Colors.white),
                decoration: InputDecoration(
                  hintText: 'ابحث باسم المريض أو الدواء...',
                  hintStyle: const TextStyle(color: Colors.white38),
                  prefixIcon: const Icon(Icons.search, color: Color(0xFF10B981)),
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
                    : _items.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا توجد سجلات صيدلية حاليًا.',
                            icon: Icons.medication_outlined,
                            actionLabel: _canCreate ? 'صرف علاج' : null,
                            onAction: _canCreate
                                ? () async {
                                    final created = await Navigator.of(context).push(
                                      MaterialPageRoute(builder: (_) => AddTreatmentScreen()),
                                    );
                                    if (created == true) {
                                      _fetchData();
                                    }
                                  }
                                : null,
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchData,
                            child: ListView.builder(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                              itemCount: _filteredItems.length,
                              itemBuilder: (context, index) {
                                final item = Map<String, dynamic>.from(_filteredItems[index] as Map);
                                return PremiumListCard(
                                  title: asText(item['medicineName'], fallback: 'دواء غير محدد'),
                                  subtitle:
                                      '${asText(item['patientName'])} • ${asDouble(item['price']).toStringAsFixed(0)}',
                                  icon: Icons.medication_outlined,
                                  iconColor: Colors.pinkAccent,
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => PharmacyDetailsScreen(
                                        pharmacyId: asInt(item['id']),
                                        initialData: item,
                                      ),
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
