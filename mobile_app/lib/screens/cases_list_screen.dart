import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'case_details_screen.dart';
import 'add_case_screen.dart';

class CasesListScreen extends StatefulWidget {
  const CasesListScreen({super.key});

  @override
  State<CasesListScreen> createState() => _CasesListScreenState();
}

class _CasesListScreenState extends State<CasesListScreen> {
  List<dynamic> _items = [];
  List<dynamic> _filteredItems = [];
  bool _isLoading = true;
  String? _error;
  final TextEditingController _searchController = TextEditingController();
  String _selectedStatus = 'الكل';

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final response = await ApiService().dio.get('/cases');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _items = data;
            } else if (data is Map && data.containsKey('data')) {
               _items = data['data'];
            } else {
               _items = [];
            }
            _isLoading = false;
            _applyFilters();
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل بيانات الحالات';
        _isLoading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل بيانات الحالات';
        _isLoading = false;
      });
    }
  }

  void _applyFilters() {
    setState(() {
      String query = _searchController.text.toLowerCase();
      _filteredItems = _items.where((item) {
        final name = item['name']?.toString().toLowerCase() ?? '';
        final hospital = item['hospital']?.toString().toLowerCase() ?? '';
        final status = item['status']?.toString() ?? '';
        
        bool matchesSearch = name.contains(query) || hospital.contains(query);
        bool matchesStatus = _selectedStatus == 'الكل' || status == _selectedStatus;
        
        return matchesSearch && matchesStatus;
      }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الحالات'),
      body: Column(
        children: [
          if (!_isLoading && _error == null && _items.isNotEmpty)
            Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: _searchController,
                    onChanged: (_) => _applyFilters(),
                    style: const TextStyle(color: Colors.white),
                    decoration: InputDecoration(
                      hintText: 'البحث باسم المريض أو المستشفى...',
                      hintStyle: const TextStyle(color: Colors.white38),
                      prefixIcon: const Icon(Icons.search, color: Color(0xFF10B981)),
                      suffixIcon: _searchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear, color: Colors.white54),
                              onPressed: () {
                                _searchController.clear();
                                _applyFilters();
                              },
                            )
                          : null,
                      filled: true,
                      fillColor: const Color(0xFF111C2E),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: ['الكل', 'نشط', 'قيد المراجعة', 'مكتمل'].map((status) {
                        final isSelected = _selectedStatus == status;
                        return Padding(
                          padding: const EdgeInsets.only(left: 8.0),
                          child: ChoiceChip(
                            label: Text(status),
                            selected: isSelected,
                            onSelected: (selected) {
                              if (selected) {
                                setState(() {
                                  _selectedStatus = status;
                                  _applyFilters();
                                });
                              }
                            },
                            backgroundColor: const Color(0xFF111C2E),
                            selectedColor: const Color(0xFF10B981).withOpacity(0.3),
                            labelStyle: TextStyle(
                              color: isSelected ? const Color(0xFF10B981) : Colors.white54,
                              fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                              side: BorderSide(color: isSelected ? const Color(0xFF10B981) : Colors.white10),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8.0),
                    child: Text(
                      'تم العثور على ${_filteredItems.length} حالة',
                      style: const TextStyle(color: Colors.white38, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? PremiumErrorState(subtitle: _error!, onRetry: _fetchData)
                    : _items.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا توجد حالات مسجلة حالياً',
                            icon: Icons.folder_shared,
                            actionLabel: 'إضافة حالة جديدة',
                            onAction: () async {
                              final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => const AddCaseScreen()));
                              if (result == true) _fetchData();
                            },
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchData,
                            child: ListView.builder(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                              itemCount: _filteredItems.length,
                              itemBuilder: (context, index) {
                                final f = _filteredItems[index];
                                return PremiumListCard(
                                  title: f['name'] ?? '',
                                  subtitle: '${f['hospital'] ?? ''} | ${f['branch'] ?? ''}',
                                  statusText: f['status'],
                                  icon: Icons.personal_injury,
                                  onTap: () {
                                    Navigator.push(
                                      context,
                                      MaterialPageRoute(
                                        builder: (_) => CaseDetailsScreen(caseData: f),
                                      ),
                                    );
                                  },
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
