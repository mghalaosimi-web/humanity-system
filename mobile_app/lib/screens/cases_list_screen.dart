import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'add_case_screen.dart';
import 'case_details_screen.dart';

class CasesListScreen extends StatefulWidget {
  const CasesListScreen({super.key});

  @override
  State<CasesListScreen> createState() => _CasesListScreenState();
}

class _CasesListScreenState extends State<CasesListScreen> {
  final TextEditingController _searchController = TextEditingController();

  List<dynamic> _items = [];
  List<dynamic> _filteredItems = [];
  bool _isLoading = true;
  String? _error;
  String _selectedStatus = 'الكل';

  bool get _canCreate => Permissions.can(ApiService().currentUser, 'cases', 'create');

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_applyFilters);
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final items = await ApiService().getCases();
      setState(() {
        _items = items;
        _filteredItems = List<dynamic>.from(items);
        _isLoading = false;
      });
      _applyFilters();
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل الحالات.';
        _isLoading = false;
      });
    }
  }

  void _applyFilters() {
    final query = _searchController.text.trim().toLowerCase();
    setState(() {
      _filteredItems = _items.where((item) {
        final map = Map<String, dynamic>.from(item as Map);
        final status = asText(map['status'], fallback: 'غير محدد');
        final matchesStatus = _selectedStatus == 'الكل' || status == _selectedStatus;
        final matchesSearch = asText(map['name'], fallback: '').toLowerCase().contains(query) ||
            asText(map['hospital'], fallback: '').toLowerCase().contains(query) ||
            asText(map['branch'], fallback: '').toLowerCase().contains(query);
        return matchesStatus && matchesSearch;
      }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final statuses = <String>{
      'الكل',
      ..._items.map((item) => asText((item as Map)['status'], fallback: 'غير محدد')),
    }.toList();

    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الحالات'),
      body: Column(
        children: [
          if (!_isLoading && _error == null && _items.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.all(16),
              child: TextField(
                controller: _searchController,
                style: const TextStyle(color: Colors.white),
                decoration: InputDecoration(
                  hintText: 'ابحث بالمريض أو المستشفى أو الفرع...',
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
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                children: statuses
                    .map(
                      (status) => Padding(
                        padding: const EdgeInsets.only(left: 8),
                        child: ChoiceChip(
                          label: Text(status),
                          selected: _selectedStatus == status,
                          onSelected: (_) {
                            setState(() => _selectedStatus = status);
                            _applyFilters();
                          },
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
            const SizedBox(height: 12),
          ],
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? Center(child: Text(_error!, style: const TextStyle(color: Colors.white70)))
                    : _items.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا توجد حالات مسجلة حاليًا.',
                            icon: Icons.folder_open_outlined,
                            actionLabel: _canCreate ? 'إضافة حالة' : null,
                            onAction: _canCreate
                                ? () async {
                                    final created = await Navigator.of(context).push(
                                      MaterialPageRoute(builder: (_) => AddCaseScreen()),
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
                                  title: asText(item['name'], fallback: 'بدون اسم'),
                                  subtitle:
                                      '${asText(item['hospital'])} • ${asText(item['branch'])}',
                                  statusText: asText(item['status'], fallback: 'غير محدد'),
                                  icon: Icons.personal_injury_outlined,
                                  iconColor: const Color(0xFFF59E0B),
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => CaseDetailsScreen(
                                        caseId: asInt(item['id']),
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
