import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';
import 'add_prisoner_screen.dart';
import 'prisoner_details_screen.dart';

class PrisonersListScreen extends StatefulWidget {
  const PrisonersListScreen({super.key});

  @override
  State<PrisonersListScreen> createState() => _PrisonersListScreenState();
}

class _PrisonersListScreenState extends State<PrisonersListScreen> {
  final TextEditingController _searchController = TextEditingController();

  List<dynamic> _items = [];
  List<dynamic> _filteredItems = [];
  bool _isLoading = true;
  String? _error;

  bool get _canCreate => Permissions.can(ApiService().currentUser, 'prisoners', 'create');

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
      final items = await ApiService().getPrisoners();
      setState(() {
        _items = items;
        _filteredItems = List<dynamic>.from(items);
        _isLoading = false;
      });
      _applyFilters();
    } catch (_) {
      setState(() {
        _error = 'تعذر تحميل بيانات السجناء.';
        _isLoading = false;
      });
    }
  }

  void _applyFilters() {
    final query = _searchController.text.trim().toLowerCase();
    setState(() {
      _filteredItems = _items.where((item) {
        final map = Map<String, dynamic>.from(item as Map);
        return asText(map['name'], fallback: '').toLowerCase().contains(query) ||
            asText(map['prisonName'], fallback: '').toLowerCase().contains(query) ||
            asText(map['hospital'], fallback: '').toLowerCase().contains(query);
      }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'السجناء'),
      body: Column(
        children: [
          if (!_isLoading && _error == null && _items.isNotEmpty) _buildSearch(),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? _buildError()
                    : _items.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا توجد بيانات سجناء مسجلة حاليًا.',
                            icon: Icons.people_alt_outlined,
                            actionLabel: _canCreate ? 'إضافة سجين' : null,
                            onAction: _canCreate
                                ? () async {
                                    final created = await Navigator.of(context).push(
                                      MaterialPageRoute(builder: (_) => const AddPrisonerScreen()),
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
                                final prisoner =
                                    Map<String, dynamic>.from(_filteredItems[index] as Map);
                                return PremiumListCard(
                                  title: asText(prisoner['name'], fallback: 'بدون اسم'),
                                  subtitle:
                                      '${asText(prisoner['prisonName'])} • ${asText(prisoner['hospital'])}',
                                  statusText: prisoner['referredToSanaa'] == true ? 'محول' : 'محلي',
                                  statusColor: prisoner['referredToSanaa'] == true
                                      ? Colors.amber
                                      : const Color(0xFF10B981),
                                  icon: Icons.person_outline,
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => PrisonerDetailsScreen(
                                        prisonerId: asInt(prisoner['id']),
                                        initialData: prisoner,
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

  Widget _buildSearch() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: TextField(
        controller: _searchController,
        style: const TextStyle(color: Colors.white),
        decoration: InputDecoration(
          hintText: 'ابحث باسم السجين أو السجن أو المستشفى...',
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
    );
  }

  Widget _buildError() {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.error_outline, color: Colors.redAccent, size: 48),
          const SizedBox(height: 12),
          Text(_error!, style: const TextStyle(color: Colors.white70)),
          const SizedBox(height: 12),
          TextButton(onPressed: _fetchData, child: const Text('إعادة المحاولة')),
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
